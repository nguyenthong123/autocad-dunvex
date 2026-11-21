import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, describe, it } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { WebSocket } from "ws";
import { loadConfig, resolveApiKey, secureEqual } from "../src/auth.mjs";
import { createMcpService } from "../src/server.mjs";

const READ_KEY = "r".repeat(48);
const WRITE_KEY = "w".repeat(48);
const OWNER_ID = "owner-42";

describe("MCP server", () => {
    let authServer;
    let service;
    let mcpUrl;
    let browserSocket;
    let authUrl;
    const mcpClients = [];

    before(async () => {
        authServer = createServer((req, res) => {
            if (req.headers.authorization !== "Bearer valid-browser-session-jwt") {
                res.writeHead(401).end(JSON.stringify({ code: "UNAUTHORIZED" }));
                return;
            }
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ user: { id: OWNER_ID } }));
        });
        await listen(authServer, 0);
        authUrl = `http://127.0.0.1:${authServer.address().port}/api/auth/me`;

        const config = loadConfig({
            MCP_API_KEY_READ: READ_KEY,
            MCP_API_KEY_WRITE: WRITE_KEY,
            MCP_USER_ID: OWNER_ID,
            MCP_ALLOWED_ORIGINS: "http://localhost:3000",
            MCP_AUTH_URL: authUrl,
            MCP_PORT: "0",
            MCP_HOST: "127.0.0.1",
            MCP_SESSION_TIMEOUT_MS: "1000",
        });
        service = createMcpService(config);
        await service.listen();
        mcpUrl = `http://127.0.0.1:${service.address().port}/mcp`;
    });

    after(async () => {
        for (const client of mcpClients) await client.close().catch(() => {});
        browserSocket?.close();
        if (service) await service.close();
        if (authServer) await closeServer(authServer);
    });

    it("uses fixed-length timing-safe comparison and resolves key scope", () => {
        assert.equal(secureEqual("key-a", "key-a"), true);
        assert.equal(secureEqual("key-a", "key-b"), false);
        assert.equal(resolveApiKey(`Bearer ${READ_KEY}`, { readKey: READ_KEY, writeKey: WRITE_KEY }), "read");
        assert.equal(
            resolveApiKey(`Bearer ${WRITE_KEY}`, { readKey: READ_KEY, writeKey: WRITE_KEY }),
            "write",
        );
        assert.equal(resolveApiKey("Bearer invalid", { readKey: READ_KEY, writeKey: WRITE_KEY }), undefined);
    });

    it("rejects an invalid listen port", () => {
        assert.throws(
            () =>
                loadConfig({
                    MCP_API_KEY_READ: READ_KEY,
                    MCP_API_KEY_WRITE: WRITE_KEY,
                    MCP_USER_ID: OWNER_ID,
                    MCP_ALLOWED_ORIGINS: "https://cad.example",
                    MCP_PORT: "65536",
                }),
            /MCP_PORT/,
        );
    });

    it("returns unauthenticated health and rejects an invalid MCP key with 401", async () => {
        const baseUrl = mcpUrl.slice(0, -4);
        const health = await fetch(`${baseUrl}/health`);
        assert.equal(health.status, 200);
        assert.deepEqual(await health.json(), { status: "ok", version: "1.0.0" });

        const response = await fetch(mcpUrl, {
            method: "POST",
            headers: {
                Authorization: "Bearer not-a-valid-key",
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
        });
        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), {
            code: "UNAUTHORIZED",
            message: "A valid MCP API key is required.",
            details: {},
        });
    });

    it("rejects a browser bridge token not owned by the configured user", async () => {
        const socket = await openBrowserSocket();
        const closed = once(socket, "close");
        socket.send(
            JSON.stringify({
                type: "hello",
                protocol: 1,
                authToken: "invalid-browser-session-jwt",
                tools: [],
            }),
        );
        const [code] = await closed;
        assert.equal(code, 4003);
    });

    it("only exposes read tools to a read key and requires confirmation for delete", async () => {
        await connectBrowser();
        const readClient = await connectMcp(READ_KEY);
        const { tools } = await readClient.listTools();
        assert.ok(tools.some((tool) => tool.name === "get_document_state"));
        assert.ok(tools.some((tool) => tool.name === "export_nodes"));
        assert.ok(!tools.some((tool) => tool.name === "delete_node"));

        const exportResult = await readClient.callTool({
            name: "export_nodes",
            arguments: { format: ".dxf" },
        });
        assert.equal(exportResult.isError, undefined);
        assert.deepEqual(JSON.parse(exportResult.content[0].text).result, {
            ok: true,
            filename: "drawing.dxf",
            base64: "RFhG",
        });

        const writeClient = await connectMcp(WRITE_KEY);
        const writeTools = await writeClient.listTools();
        const deleteTool = writeTools.tools.find((tool) => tool.name === "delete_node");
        assert.ok(deleteTool);
        assert.ok(deleteTool.inputSchema.required.includes("confirm"));

        const result = await writeClient.callTool({ name: "delete_node", arguments: { id: "n1" } });
        assert.equal(result.isError, true);
        assert.deepEqual(JSON.parse(result.content[0].text), {
            code: "CONFIRMATION_REQUIRED",
            message: "Deletion requires confirm:true.",
            details: { parameter: "confirm" },
        });
    });

    it("forwards a confirmed tool call to the authenticated browser and returns its id", async () => {
        await connectBrowser();
        const client = await connectMcp(WRITE_KEY);
        const result = await client.callTool({
            name: "delete_node",
            arguments: { id: "n1", confirm: true },
        });
        assert.equal(result.isError, undefined);
        const payload = JSON.parse(result.content[0].text);
        assert.equal(payload.ok, true);
        assert.deepEqual(payload.result, { deleted: "n1" });
    });

    it("returns a structured error instead of truncating oversized tool output", async () => {
        await connectBrowser();
        const client = await connectMcp(WRITE_KEY);
        const result = await client.callTool({ name: "get_large_output", arguments: {} });

        assert.equal(result.isError, true);
        const payload = JSON.parse(result.content[0].text);
        assert.equal(payload.code, "OUTPUT_TOO_LARGE");
        assert.equal(payload.message, "Tool output exceeds the MCP text response limit.");
        assert.ok(payload.details.bytes > payload.details.limitBytes);
        assert.equal(payload.details.limitBytes, 1024 * 1024);
    });

    it("preserves the failing input index from a batched browser tool", async () => {
        await connectBrowser();
        const client = await connectMcp(WRITE_KEY);
        const result = await client.callTool({
            name: "batch_add_entities",
            arguments: { entities: [{ type: "line" }] },
        });

        assert.equal(result.isError, true);
        assert.deepEqual(JSON.parse(result.content[0].text), {
            code: "CAD_TOOL_ERROR",
            message: "invalid shape at input 2",
            details: { index: 2 },
        });
    });

    async function connectMcp(key) {
        const client = new Client({ name: "mcp-test", version: "1.0.0" }, { capabilities: {} });
        const transport = new StreamableHTTPClientTransport(new URL(mcpUrl), {
            requestInit: { headers: { Authorization: `Bearer ${key}` } },
        });
        await client.connect(transport);
        mcpClients.push(client);
        return client;
    }

    async function connectBrowser() {
        browserSocket?.close();
        browserSocket = await openBrowserSocket();
        browserSocket.send(
            JSON.stringify({
                type: "hello",
                protocol: 1,
                authToken: "valid-browser-session-jwt",
                tools: [
                    {
                        name: "get_document_state",
                        description: "Read the active drawing state.",
                        parameters: { type: "object", properties: {} },
                    },
                    {
                        name: "delete_node",
                        description: "Delete a node by ID.",
                        parameters: {
                            type: "object",
                            properties: { id: { type: "string" } },
                            required: ["id"],
                        },
                    },
                    {
                        name: "export_nodes",
                        description: "Export the active drawing.",
                        parameters: {
                            type: "object",
                            properties: { format: { type: "string" } },
                            required: ["format"],
                        },
                    },
                    {
                        name: "batch_add_entities",
                        description: "Create a group of entities atomically.",
                        parameters: {
                            type: "object",
                            properties: { entities: { type: "array", items: { type: "object" } } },
                            required: ["entities"],
                        },
                    },
                    {
                        name: "get_large_output",
                        description: "Test response size handling.",
                        parameters: { type: "object", properties: {} },
                    },
                ],
            }),
        );
        const [raw] = await once(browserSocket, "message");
        assert.deepEqual(JSON.parse(raw.toString()), { type: "ready", protocol: 1 });
        browserSocket.on("message", (rawMessage) => {
            const message = JSON.parse(rawMessage.toString());
            if (message.type !== "call") return;
            if (message.name === "get_large_output") {
                browserSocket.send(
                    JSON.stringify({
                        type: "result",
                        id: message.id,
                        ok: true,
                        content: JSON.stringify("x".repeat(1_048_600)),
                    }),
                );
                return;
            }
            if (message.name === "export_nodes") {
                assert.deepEqual(message.args, { format: ".dxf", returnBase64: true });
                browserSocket.send(
                    JSON.stringify({
                        type: "result",
                        id: message.id,
                        ok: true,
                        content: JSON.stringify({ ok: true, filename: "drawing.dxf", base64: "RFhG" }),
                    }),
                );
                return;
            }
            if (message.name === "batch_add_entities") {
                browserSocket.send(
                    JSON.stringify({
                        type: "result",
                        id: message.id,
                        ok: true,
                        content: JSON.stringify({ error: "invalid shape at input 2", index: 2 }),
                    }),
                );
                return;
            }
            assert.deepEqual(message.args, { id: "n1" });
            browserSocket.send(
                JSON.stringify({
                    type: "result",
                    id: message.id,
                    ok: true,
                    content: JSON.stringify({ deleted: message.args.id }),
                }),
            );
        });
    }

    async function openBrowserSocket() {
        const socket = new WebSocket(`ws://127.0.0.1:${service.address().port}/mcp/ws`, {
            origin: "http://localhost:3000",
        });
        await once(socket, "open");
        return socket;
    }
});

function listen(server, port) {
    return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, "127.0.0.1", resolve);
    });
}

function closeServer(server) {
    return new Promise((resolve) => server.close(resolve));
}

function once(emitter, event) {
    return new Promise((resolve, reject) => {
        emitter.once(event, (...args) => resolve(args));
        emitter.once("error", reject);
    });
}
