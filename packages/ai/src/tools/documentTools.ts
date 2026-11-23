// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { Tool } from "../llm/types";
import { getDocument } from "./documentContext";

/**
 * The one document operation no other tool can stand in for. A page opened from scratch has no
 * document at all, and every modeling and query tool needs one — the in-app assistant could ask
 * the user to click New, an external agent has no one to click for it.
 *
 * Only the document implementation can verify and atomically discard a pristine new document.
 * Other open documents are kept untouched.
 */
export function buildDocumentTools(): Tool[] {
    return [
        {
            name: "new_document",
            description:
                "Create and activate an empty document. Replaces an open document only if it is verified pristine, empty, new and never saved; otherwise refuses to protect the user's work. Returns documentId, name and creation type, including the replaced document's id and name when applicable.",
            parameters: {
                type: "object",
                properties: {
                    name: { type: "string", description: "Document name (default: Untitled)" },
                },
            },
            handler: async (args) => {
                const existing = getDocument();
                const replaced = existing ? { documentId: existing.id, name: existing.name } : undefined;
                if (existing && existing.discardIfPristine?.() !== true) {
                    return JSON.stringify({
                        error: "A document is already open. Ask the user to save or close it before creating another; this tool never replaces an open document.",
                        documentId: existing.id,
                        name: existing.name,
                    });
                }
                const name =
                    typeof args["name"] === "string" && args["name"].trim()
                        ? args["name"].trim()
                        : "Untitled";
                const document = await globalThis.app.newDocument(name);
                return JSON.stringify({
                    documentId: document.id,
                    name: document.name,
                    creation: replaced ? "replaced_pristine" : "created",
                    ...(replaced ? { details: { replacedDocument: replaced } } : {}),
                });
            },
        },
    ];
}
