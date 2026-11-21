// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { DimensionAnnotation, TextAnnotation } from "@chili3d/core";
import { createMockApplication, TestDocument } from "@chili3d/core/test-utils";
import { rs } from "@rstest/core";
import { buildEntityTools } from "../src/tools/entityTools";

function batchTool() {
    const tool = buildEntityTools().find((candidate) => candidate.name === "batch_add_entities");
    if (!tool) throw new Error("batch_add_entities is not registered");
    return tool;
}

function stubDocument(document: TestDocument): void {
    const app = createMockApplication();
    (app as unknown as { activeView: unknown }).activeView = { document };
    rs.stubGlobal("app", app);
}

describe("batch_add_entities", () => {
    afterEach(() => {
        rs.unstubAllGlobals();
    });

    test("adds annotations together and returns each created id", async () => {
        const document = new TestDocument();
        stubDocument(document);

        const result = JSON.parse(
            (await batchTool().handler({
                entities: [
                    { type: "text", content: "MCP TEST", position: { x: 0, y: 0 } },
                    {
                        type: "dimension",
                        startPoint: { x: 0, y: 0 },
                        endPoint: { x: 100, y: 0 },
                        textPoint: { x: 50, y: 10 },
                    },
                ],
            })) as string,
        );

        expect(result.documentId).toBe(document.id);
        expect(result.created).toHaveLength(2);
        expect(result.created[0].index).toBe(0);
        expect(result.created[1].index).toBe(1);
        expect(result.created.every((item: { nodeId: string }) => item.nodeId.length > 0)).toBe(true);
        expect(document.modelManager.findNodes((node) => node instanceof TextAnnotation)).toHaveLength(1);
        expect(document.modelManager.findNodes((node) => node instanceof DimensionAnnotation)).toHaveLength(
            1,
        );
    });

    test("rolls back earlier additions and reports the failing item index", async () => {
        const document = new TestDocument();
        stubDocument(document);
        const addNode = document.modelManager.addNode.bind(document.modelManager);
        document.modelManager.addNode = (node) => {
            if (node instanceof DimensionAnnotation) throw new Error("injected add failure");
            addNode(node);
        };

        const result = JSON.parse(
            (await batchTool().handler({
                entities: [
                    { type: "text", content: "temporary", position: { x: 0, y: 0 } },
                    {
                        type: "dimension",
                        startPoint: { x: 0, y: 0 },
                        endPoint: { x: 10, y: 0 },
                        textPoint: { x: 5, y: 5 },
                    },
                ],
            })) as string,
        );

        expect(result.error).toBe("injected add failure");
        expect(result.index).toBe(1);
        expect(document.modelManager.findNodes((node) => node instanceof TextAnnotation)).toHaveLength(0);
    });
});
