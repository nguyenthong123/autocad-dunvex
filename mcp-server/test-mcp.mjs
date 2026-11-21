import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const endpoint = process.env.MCP_URL;
const apiKey = process.env.MCP_API_KEY_WRITE;
if (!endpoint || !apiKey) {
    throw new Error("Set MCP_URL and MCP_API_KEY_WRITE before running the live test.");
}

const outputDir = path.resolve(process.env.MCP_OUTPUT_DIR ?? "mcp-test-output");
const client = new Client({ name: "dunvex-mcp-e2e", version: "1.0.0" }, { capabilities: {} });
const transport = new StreamableHTTPClientTransport(new URL(endpoint), {
    requestInit: { headers: { Authorization: `Bearer ${apiKey}` } },
});

try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    const available = new Set(tools.map((tool) => tool.name));
    for (const required of [
        "new_document",
        "batch_add_entities",
        "capture_screenshot",
        "export_nodes",
        "get_document_state",
    ]) {
        if (!available.has(required)) throw new Error(`The active browser does not advertise ${required}.`);
    }

    const document = await call("new_document", { name: "MCP Test" });
    const entities = await call("batch_add_entities", {
        entities: [
            { type: "rectangle", origin: { x: 0, y: 0 }, width: 100, height: 50, name: "100 x 50" },
            { type: "circle", center: { x: 50, y: 25 }, radius: 15, name: "R15" },
            {
                type: "dimension",
                startPoint: { x: 0, y: 0 },
                endPoint: { x: 100, y: 0 },
                textPoint: { x: 50, y: -10 },
                textOverride: "100 mm",
            },
            {
                type: "text",
                content: "MCP TEST 100x50",
                position: { x: 0, y: 65 },
                textHeight: 5,
            },
        ],
    });

    await mkdir(outputDir, { recursive: true });
    const preview = await callRaw("capture_screenshot", {});
    const previewImage = preview.content.find((part) => part.type === "image");
    if (previewImage) {
        const extension = previewImage.mimeType === "image/jpeg" ? "jpg" : "png";
        await writeFile(
            path.join(outputDir, `preview.${extension}`),
            Buffer.from(previewImage.data, "base64"),
        );
    } else {
        console.log("Preview image unavailable; the active browser returned no image content.");
    }

    const dxf = await call("export_nodes", { format: ".dxf", returnBase64: true });
    await writeFile(path.join(outputDir, dxf.filename), Buffer.from(dxf.base64, "base64"));
    const pdf = await call("export_nodes", { format: ".pdf", returnBase64: true });
    await writeFile(path.join(outputDir, pdf.filename), Buffer.from(pdf.base64, "base64"));

    const state = await call("get_document_state", {});
    const validation = available.has("validate_drawing")
        ? await call("validate_drawing", {})
        : { available: false, note: "The current app has no validate_drawing tool.", state };
    console.log(
        JSON.stringify(
            {
                document,
                entities,
                exports: [
                    { filename: dxf.filename, bytes: dxf.bytes },
                    { filename: pdf.filename, bytes: pdf.bytes },
                ],
                validation,
                outputDir,
            },
            null,
            2,
        ),
    );
} finally {
    await client.close().catch(() => {});
}

async function call(name, args) {
    const response = await callRaw(name, args);
    const text = response.content.find((part) => part.type === "text")?.text;
    if (!text) throw new Error(`${name} returned no text result.`);
    const payload = JSON.parse(text);
    if (response.isError || payload.ok !== true) {
        throw new Error(`${name} failed: ${JSON.stringify(payload)}`);
    }
    return payload.result;
}

async function callRaw(name, args) {
    const response = await client.callTool({ name, arguments: args });
    if (response.isError) {
        const detail = response.content.find((part) => part.type === "text")?.text ?? "unknown error";
        throw new Error(`${name} failed: ${detail}`);
    }
    return response;
}
