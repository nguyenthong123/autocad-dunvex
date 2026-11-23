// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { createMockApplication, createMockDocument } from "@chili3d/core/test-utils";
import { rs } from "@rstest/core";
import { buildDocumentTools } from "../src/tools/documentTools";

function newDocumentTool() {
    const tool = buildDocumentTools().find((candidate) => candidate.name === "new_document");
    if (!tool) throw new Error("new_document is not registered");
    return tool;
}

function stubApp(activeView: unknown, newDocument: unknown): void {
    const app = createMockApplication();
    (app as unknown as { activeView: unknown }).activeView = activeView;
    (app as unknown as { newDocument: unknown }).newDocument = newDocument;
    rs.stubGlobal("app", app);
}

describe("new_document", () => {
    afterEach(() => {
        rs.unstubAllGlobals();
    });

    test("creates an Untitled document when none is open", async () => {
        const create = rs.fn(async (name: string) => ({ id: "doc-1", name }));
        stubApp(undefined, create);

        const result = JSON.parse((await newDocumentTool().handler({})) as string);

        expect(result).toEqual({ documentId: "doc-1", name: "Untitled", creation: "created" });
        expect(create).toHaveBeenCalledWith("Untitled");
    });

    test("uses the name it was given", async () => {
        const create = rs.fn(async (name: string) => ({ id: "doc-2", name }));
        stubApp(undefined, create);

        const result = JSON.parse((await newDocumentTool().handler({ name: "Part 1" })) as string);

        expect(result.name).toBe("Part 1");
        expect(create).toHaveBeenCalledWith("Part 1");
    });

    test("refuses to replace a document that is already open", async () => {
        const document = createMockDocument({ name: "part" });
        const create = rs.fn(async (name: string) => ({ id: "doc-3", name }));
        stubApp({ document }, create);

        const result = JSON.parse((await newDocumentTool().handler({})) as string);

        expect(result.error).toContain("already open");
        expect(result.documentId).toBe(document.id);
        expect(create).not.toHaveBeenCalled();
    });

    test("replaces a verified pristine document and reports its identity", async () => {
        const document = createMockDocument({ name: "Dự án 1" });
        document.discardIfPristine = rs.fn(() => true);
        const create = rs.fn(async (name: string) => ({ id: "doc-new", name }));
        stubApp({ document }, create);

        const result = JSON.parse((await newDocumentTool().handler({ name: "New drawing" })) as string);

        expect(document.discardIfPristine).toHaveBeenCalledOnce();
        expect(create).toHaveBeenCalledWith("New drawing");
        expect(result).toEqual({
            documentId: "doc-new",
            name: "New drawing",
            creation: "replaced_pristine",
            details: { replacedDocument: { documentId: document.id, name: "Dự án 1" } },
        });
    });

    test("keeps an open document when it cannot be discarded safely", async () => {
        const document = createMockDocument({ name: "work" });
        document.discardIfPristine = rs.fn(() => false);
        const create = rs.fn(async (name: string) => ({ id: "doc-new", name }));
        stubApp({ document }, create);

        const result = JSON.parse((await newDocumentTool().handler({ name: "New drawing" })) as string);

        expect(result.error).toContain("already open");
        expect(result.documentId).toBe(document.id);
        expect(create).not.toHaveBeenCalled();
    });
});
