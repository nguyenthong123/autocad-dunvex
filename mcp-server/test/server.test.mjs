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
const OTHER_USER_ID = "another-user-17";

describe("MCP server", () => {
    let authServer;
    let service;
    let mcpUrl;
    let authUrl;
    const browserSockets = [];
    const mcpClients = [];
    const bridgeLogs = [];

    before(async () => {
        authServer = createServer((req, res) => {
            if (req.url === "/api/mcp-links/verify") {
                const linkToken = req.headers.authorization?.replace(/^Bearer /, "");
                if (linkToken === "dvx_mcp_owner_link") {
                    res.writeHead(200, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ accountId: "owner-42", username: "owner", scope: "write" }));
                } else {
                    res.writeHead(401).end(JSON.stringify({ error: "invalid mcp token" }));
                }
                return;
            }
            const usersByToken = new Map([
                ["valid-browser-session-jwt", "owner-42"],
                ["other-user-session-jwt", OTHER_USER_ID],
            ]);
            const token = req.headers.authorization?.replace(/^Bearer /, "");
            const userId = usersByToken.get(token);
            if (!userId) {
                res.writeHead(401).end(JSON.stringify({ code: "UNAUTHORIZED" }));
                return;
            }
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ user: { id: userId } }));
        });
        await listen(authServer, 0);
        authUrl = `http://127.0.0.1:${authServer.address().port}/api/auth/me`;

        const config = loadConfig({
            MCP_API_KEY_READ: READ_KEY,
            MCP_API_KEY_WRITE: WRITE_KEY,
            MCP_ALLOWED_ORIGINS: "http://localhost:3000",
            MCP_AUTH_URL: authUrl,
            MCP_LINK_VERIFY_URL: authUrl.replace("/api/auth/me", "/api/mcp-links/verify"),
            MCP_PORT: "0",
            MCP_HOST: "127.0.0.1",
            MCP_SESSION_TIMEOUT_MS: "1000",
        });
        service = createMcpService(config, {
            log: (event, details) => bridgeLogs.push({ event, details }),
        });
        await service.listen();
        mcpUrl = `http://127.0.0.1:${service.address().port}/mcp`;
    });

    after(async () => {
        for (const client of mcpClients) await client.close().catch(() => {});
        await closeBrowserSockets();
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
                    MCP_ALLOWED_ORIGINS: "https://cad.example",
                    MCP_PORT: "65536",
                }),
            /MCP_PORT/,
        );
    });

    it("ignores a stale MCP_USER_ID value", () => {
        const config = loadConfig({
            MCP_API_KEY_READ: READ_KEY,
            MCP_API_KEY_WRITE: WRITE_KEY,
            MCP_USER_ID: "stale-user-id",
            MCP_ALLOWED_ORIGINS: "https://cad.example",
        });
        assert.equal(Object.hasOwn(config, "userId"), false);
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

    it("rejects an invalid browser session token", async () => {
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

    it("reports BROWSER_NOT_CONNECTED instead of UNKNOWN_TOOL when no tab is connected", async () => {
        await closeBrowserSockets();
        for (const key of [WRITE_KEY, READ_KEY]) {
            const client = await connectMcp(key);
            const result = await client.callTool({
                name: "get_document_state",
                arguments: {},
            });
            assert.equal(result.isError, true);
            const payload = JSON.parse(result.content[0].text);
            assert.equal(payload.code, "BROWSER_NOT_CONNECTED");
            assert.match(payload.message, /connects to the agent automatically/);
            assert.equal(payload.details.tool, "get_document_state");
            assert.equal(payload.details.connection.connected, false);
            const check = await client.callTool({ name: "check_connection", arguments: {} });
            assert.equal(JSON.parse(check.content[0].text).result.connected, false);
        }
    });

    it("accepts a valid browser session from any account", async () => {
        await connectBrowser("other-user-session-jwt");
        const client = await connectMcp(WRITE_KEY);
        const { tools } = await client.listTools();
        assert.ok(tools.some((tool) => tool.name === "get_active_tab"));
    });

    it("per-account MCP link only controls its own account tab; revoked link rejected", async () => {
        await closeBrowserSockets();
        await connectBrowser("other-user-session-jwt", "other", true);
        const client = await connectMcp("dvx_mcp_owner_link");
        const blocked = await client.callTool({ name: "get_active_tab", arguments: {} });
        assert.equal(blocked.isError, true);
        assert.equal(JSON.parse(blocked.content[0].text).code, "BROWSER_NOT_CONNECTED");
        await connectBrowser("valid-browser-session-jwt", "owner", true);
        const ok = await client.callTool({ name: "get_active_tab", arguments: {} });
        assert.deepEqual(JSON.parse(ok.content[0].text).result, { tab: "owner" });
        const revoked = await fetch(mcpUrl, {
            method: "POST",
            headers: { Authorization: "Bearer dvx_mcp_revoked", "Content-Type": "application/json" },
            body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
        });
        assert.equal(revoked.status, 401);
    });

    it("check_connection declares document/sync and prefers the drawing tab over a newer home tab", async () => {
        await closeBrowserSockets();
        const drawing = await connectBrowser("valid-browser-session-jwt", "drawing", true, {
            document: { id: "doc-1", name: "Mặt bằng" },
            openDocumentCount: 1,
            sync: {
                agentOpsStatus: "đã cập nhật",
                agentOpsCursor: 7,
                storageStatus: "saved",
                pendingCount: 0,
            },
            tab: { visible: true, focused: true },
            updatedAt: "2026-12-24T10:00:00.000Z",
        });
        await connectBrowser("valid-browser-session-jwt", "home", true, {
            document: null,
            openDocumentCount: 0,
            sync: {},
            tab: { visible: true, focused: true },
            updatedAt: "2026-12-24T10:01:00.000Z",
        });
        const client = await connectMcp("dvx_mcp_owner_link");
        assert.ok((await client.listTools()).tools.some((tool) => tool.name === "check_connection"));
        const check = await client.callTool({ name: "check_connection", arguments: {} });
        const result = JSON.parse(check.content[0].text).result;
        assert.equal(result.connected, true);
        assert.equal(result.accountId, "owner-42");
        assert.equal(result.scope, "write");
        assert.deepEqual(result.document, { id: "doc-1", name: "Mặt bằng" });
        assert.equal(result.sync.agentOpsCursor, 7);
        const routed = await client.callTool({ name: "get_active_tab", arguments: {} });
        assert.deepEqual(JSON.parse(routed.content[0].text).result, { tab: "drawing" });
        drawing.send(
            JSON.stringify({
                type: "presence",
                presence: {
                    document: { id: "doc-2", name: "Phối cảnh" },
                    openDocumentCount: 2,
                    sync: { agentOpsStatus: "đã cập nhật", agentOpsCursor: 9 },
                    tab: { visible: true, focused: true },
                    updatedAt: "2026-12-24T10:02:00.000Z",
                },
            }),
        );
        await new Promise((resolve) => setTimeout(resolve, 30));
        const changed = await client.callTool({ name: "check_connection", arguments: {} });
        assert.deepEqual(JSON.parse(changed.content[0].text).result.document, {
            id: "doc-2",
            name: "Phối cảnh",
        });
    });

    it("routes calls to the newest connected tab and falls back to the newest remaining tab", async () => {
        await closeBrowserSockets();
        const logStart = bridgeLogs.length;
        const first = await connectBrowser("valid-browser-session-jwt", "first", true);
        const second = await connectBrowser("other-user-session-jwt", "second", true);
        const client = await connectMcp(WRITE_KEY);

        assert.deepEqual(
            bridgeLogs
                .slice(logStart)
                .filter((entry) => entry.event === "browser_connected")
                .map((entry) => entry.details.connectedTabs),
            [1, 2],
        );
        assert.ok((await client.listTools()).tools.some((tool) => tool.name === "get_active_tab"));

        const newestResult = await client.callTool({ name: "get_active_tab", arguments: {} });
        assert.deepEqual(JSON.parse(newestResult.content[0].text).result, { tab: "second" });

        const secondClosed = once(second, "close");
        second.close();
        await secondClosed;
        const fallbackResult = await client.callTool({ name: "get_active_tab", arguments: {} });
        assert.deepEqual(JSON.parse(fallbackResult.content[0].text).result, { tab: "first" });
        assert.ok(
            bridgeLogs
                .slice(logStart)
                .some((entry) => entry.event === "browser_disconnected" && entry.details.connectedTabs === 1),
        );
        first.close();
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

        const forbidden = await readClient.callTool({
            name: "delete_node",
            arguments: { id: "n1", confirm: true },
        });
        assert.equal(forbidden.isError, true);
        assert.equal(JSON.parse(forbidden.content[0].text).code, "SCOPE_FORBIDDEN");

        const writeClient = await connectMcp(WRITE_KEY);
        const unknown = await writeClient.callTool({ name: "nope_tool", arguments: {} });
        assert.equal(unknown.isError, true);
        assert.equal(JSON.parse(unknown.content[0].text).code, "UNKNOWN_TOOL");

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

    it("does not relay stack-trace lines from a browser tool error", async () => {
        await connectBrowser();
        const client = await connectMcp(WRITE_KEY);
        const result = await client.callTool({ name: "get_stack_error", arguments: {} });
        assert.equal(result.isError, true);
        const payload = JSON.parse(result.content[0].text);
        assert.equal(payload.code, "BROWSER_TOOL_ERROR");
        assert.equal(payload.message, "boom");
        assert.ok(!result.content[0].text.includes("server.mjs"));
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

    async function connectBrowser(
        token = "valid-browser-session-jwt",
        tab = "default",
        keepExisting = false,
        presence = undefined,
    ) {
        if (!keepExisting) await closeBrowserSockets();
        const socket = await openBrowserSocket();
        browserSockets.push(socket);
        socket.send(
            JSON.stringify({
                type: "hello",
                protocol: 1,
                authToken: token,
                presence,
                tools: [
                    {
                        name: "get_active_tab",
                        description: "Return the identifier for the selected test tab.",
                        parameters: { type: "object", properties: {} },
                    },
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
                    {
                        name: "get_stack_error",
                        description: "Test stack-trace filtering.",
                        parameters: { type: "object", properties: {} },
                    },
                ],
            }),
        );
        const [raw] = await once(socket, "message");
        assert.deepEqual(JSON.parse(raw.toString()), { type: "ready", protocol: 1 });
        socket.on("message", (rawMessage) => {
            const message = JSON.parse(rawMessage.toString());
            if (message.type !== "call") return;
            if (message.name === "get_active_tab") {
                socket.send(
                    JSON.stringify({
                        type: "result",
                        id: message.id,
                        ok: true,
                        content: JSON.stringify({ tab }),
                    }),
                );
                return;
            }
            if (message.name === "get_large_output") {
                socket.send(
                    JSON.stringify({
                        type: "result",
                        id: message.id,
                        ok: true,
                        content: JSON.stringify("x".repeat(1_048_600)),
                    }),
                );
                return;
            }
            if (message.name === "get_stack_error") {
                socket.send(
                    JSON.stringify({
                        type: "result",
                        id: message.id,
                        ok: false,
                        content: "boom\n    at handler (server.mjs:1:2)",
                    }),
                );
                return;
            }
            if (message.name === "export_nodes") {
                assert.deepEqual(message.args, { format: ".dxf", returnBase64: true });
                socket.send(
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
                socket.send(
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
            socket.send(
                JSON.stringify({
                    type: "result",
                    id: message.id,
                    ok: true,
                    content: JSON.stringify({ deleted: message.args.id }),
                }),
            );
        });
        return socket;
    }

    async function openBrowserSocket() {
        const socket = new WebSocket(`ws://127.0.0.1:${service.address().port}/mcp/ws`, {
            origin: "http://localhost:3000",
        });
        await once(socket, "open");
        return socket;
    }

    async function closeBrowserSockets() {
        const sockets = browserSockets.splice(0);
        await Promise.all(
            sockets.map(
                (socket) =>
                    new Promise((resolve) => {
                        if (socket.readyState === WebSocket.CLOSED) return resolve();
                        socket.once("close", resolve);
                        socket.close();
                    }),
            ),
        );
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
