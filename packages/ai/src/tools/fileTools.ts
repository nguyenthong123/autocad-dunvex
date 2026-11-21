// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { download, I18n, type IApplication, type IDocument, type INode, VisualNode } from "@chili3d/core";
import type { Tool } from "../llm/types";
import { findNode, getDocument } from "./documentContext";

const MCP_FILE_SIZE_LIMIT = 700 * 1024;

function resolveNodes(doc: IDocument, ids: unknown): INode[] | string {
    if (ids === undefined) {
        return doc.modelManager.findNodes((n) => n.parent === doc.modelManager.rootNode);
    }
    if (!Array.isArray(ids)) return "ids must be an array of node ids";
    const nodes = ids.map((id) => findNode(doc, String(id)));
    const missing = ids.filter((_, i) => nodes[i] === undefined);
    if (missing.length) return `nodes not found: ${missing.join(", ")}`;
    return nodes.filter((node): node is INode => node !== undefined);
}

function validateFormat(app: IApplication, format: string): string | undefined {
    const formats = app.dataExchange.exportFormats();
    if (formats.includes(format)) return undefined;
    return `unknown format "${format}", expected one of ${formats.join(", ")}`;
}

function resolveFilename(visuals: VisualNode[], format: string, filename: unknown): string {
    const suffix = format.replace(" binary", "");
    let name = (filename as string | undefined)?.trim() || `${visuals[0].name}${suffix}`;
    if (!name.toLowerCase().endsWith(suffix)) name += suffix;
    return name;
}

async function handleExportNodes(args: Record<string, unknown>): Promise<string> {
    const app = globalThis.app;
    const doc = getDocument();
    if (!doc) return JSON.stringify({ error: I18n.translate("ai.error.noDocument") });

    const format = args["format"] as string;
    const formatError = validateFormat(app, format);
    if (formatError) return JSON.stringify({ error: formatError });

    const nodes = resolveNodes(doc, args["ids"]);
    if (typeof nodes === "string") return JSON.stringify({ error: nodes });
    const visuals = nodes.filter((n): n is VisualNode => n instanceof VisualNode);
    if (visuals.length === 0) return JSON.stringify({ error: "no exportable nodes" });

    const data = await app.dataExchange.export(format, visuals);
    if (!data) {
        return JSON.stringify({ error: "export failed: no exportable geometry for this format" });
    }

    const filename = resolveFilename(visuals, format, args["filename"]);
    const blob = new Blob(data);
    if (args["returnBase64"] === true) {
        if (blob.size > MCP_FILE_SIZE_LIMIT) {
            return JSON.stringify({
                error: `file exceeds the ${MCP_FILE_SIZE_LIMIT}-byte base64 response limit`,
                code: "OUTPUT_TOO_LARGE",
                details: { bytes: blob.size, limitBytes: MCP_FILE_SIZE_LIMIT },
            });
        }
        return JSON.stringify({
            ok: true,
            filename,
            mimeType: format === ".pdf" ? "application/pdf" : "application/octet-stream",
            bytes: blob.size,
            base64: encodeBase64(new Uint8Array(await blob.arrayBuffer())),
            nodes: visuals.map((n) => n.id),
        });
    }

    download(data, filename);
    return JSON.stringify({
        ok: true,
        filename,
        bytes: blob.size,
        nodes: visuals.map((n) => n.id),
    });
}

function encodeBase64(bytes: Uint8Array): string {
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    return btoa(binary);
}

export function buildFileTools(): Tool[] {
    return [
        {
            name: "export_nodes",
            description:
                "Export nodes to a CAD file. format is one of the app's export formats (including .dxf and .pdf; .step, .iges, .brep for B-rep geometry; .stl, .stl binary, .ply, .ply binary, .obj for meshes). Nodes merge into a single file. Omit ids to export all top-level nodes. By default the browser downloads the file; set returnBase64:true to return filename, MIME type and base64 data instead (limited to 700 KiB raw file size for relay safety). SVG is not supported by the current exporter.",
            parameters: {
                type: "object",
                properties: {
                    ids: {
                        type: "array",
                        items: { type: "string" },
                        description: "Node ids to export; omit to export all top-level nodes",
                    },
                    format: { type: "string", description: "Export format, e.g. '.step'" },
                    filename: {
                        type: "string",
                        description: "Optional file name; the format extension is appended when missing",
                    },
                    returnBase64: {
                        type: "boolean",
                        description: "Return file bytes as base64 instead of triggering a browser download.",
                    },
                },
                required: ["format"],
            },
            handler: handleExportNodes,
        },
    ];
}
