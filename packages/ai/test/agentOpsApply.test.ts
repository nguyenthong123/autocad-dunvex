// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Serializer, TextAnnotation } from "@chili3d/core";
import { TestDocument } from "@chili3d/core/test-utils";
import { AGENT_OP_ID_USER_DATA_KEY, applyAgentOp } from "../src/tools/agentOpsApply";

const OP = {
    type: "add_entities",
    entities: [{ type: "text", content: "TASK54", position: { x: 0, y: 0 } }],
};

function textNodes(doc: TestDocument) {
    return doc.modelManager.findNodes((node) => node instanceof TextAnnotation);
}

describe("TASK-54 applyAgentOp add_entities idempotent by op id", () => {
    test("applying the same op id twice creates nodes only once", async () => {
        const doc = new TestDocument();
        const first = await applyAgentOp(doc, OP, "op-task54-1");
        expect(first).toContain("đã thêm 1");
        expect(textNodes(doc)).toHaveLength(1);
        expect(textNodes(doc)[0].userData.get(AGENT_OP_ID_USER_DATA_KEY)).toBe("op-task54-1");

        // Crash after save, before ack: lease expires, op is pulled again.
        const second = await applyAgentOp(doc, OP, "op-task54-1");
        expect(second).toContain("bỏ qua trùng");
        expect(textNodes(doc)).toHaveLength(1);

        // A different op id still applies normally.
        const third = await applyAgentOp(doc, OP, "op-task54-2");
        expect(third).toContain("đã thêm 1");
        expect(textNodes(doc)).toHaveLength(2);
    });

    test("stamp survives serialize/restore, reapply after restore is skipped", async () => {
        const doc = new TestDocument();
        await applyAgentOp(doc, OP, "op-task54-restore");
        const node = textNodes(doc)[0];

        const restoredDoc = new TestDocument();
        const restored = Serializer.deserializeObject(
            restoredDoc,
            Serializer.serializeObject(node),
        ) as TextAnnotation;
        restoredDoc.modelManager.addNode(restored);
        expect(restored.userData.get(AGENT_OP_ID_USER_DATA_KEY)).toBe("op-task54-restore");
        expect(textNodes(restoredDoc)).toHaveLength(1);

        const again = await applyAgentOp(restoredDoc, OP, "op-task54-restore");
        expect(again).toContain("bỏ qua trùng");
        expect(textNodes(restoredDoc)).toHaveLength(1);
    });
});
