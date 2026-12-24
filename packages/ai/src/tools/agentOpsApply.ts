// TASK-46: apply VPS agent operation delta to the open document.
import { type IDocument, Transaction } from "@chili3d/core";
import { findNode } from "./documentContext";
import { applyAgentEntities } from "./entityTools";

export interface AgentOpPayload {
    type: string;
    entities?: Record<string, unknown>[];
    nodeIds?: string[];
    text?: string;
}

/** TASK-54: node userData key stamping which agent op created the node. */
export const AGENT_OP_ID_USER_DATA_KEY = "dunvexAgentOpId";

export async function applyAgentOp(doc: IDocument, op: AgentOpPayload, opId?: string): Promise<string> {
    if (op.type === "add_entities") {
        const entities = op.entities ?? [];
        if (!entities.length) return "Agent: không có entity mới";
        // TASK-54 crash-after-save-before-ack: the saved document already
        // carries nodes stamped with this op id, so reapplying after the
        // claim lease expires must not create duplicates. Returning
        // normally lets the caller ack and heal the watermark.
        if (
            opId &&
            doc.modelManager.findNodes((node) => node.userData.get(AGENT_OP_ID_USER_DATA_KEY) === opId).length
        ) {
            return "Agent: thao tác đã áp trước đó, bỏ qua trùng";
        }
        const { created } = await applyAgentEntities(doc, entities);
        if (opId && created.length) {
            Transaction.execute(doc, "Agent stamp op id", () => {
                for (const item of created) {
                    const node = findNode(doc, item.nodeId);
                    if (node) node.userData = node.userData.with(AGENT_OP_ID_USER_DATA_KEY, opId);
                }
            });
        }
        doc.visual.update();
        return `Agent: đã thêm ${created.length} chi tiết`;
    }
    if (op.type === "delete_nodes") {
        const ids = op.nodeIds ?? [];
        let deleted = 0;
        Transaction.execute(doc, "Agent delete nodes", () => {
            for (const id of ids) {
                const node = findNode(doc, id);
                if (node?.parent) {
                    node.parent.remove(node);
                    deleted++;
                }
            }
        });
        doc.visual.update();
        return `Agent: đã xoá ${deleted} chi tiết`;
    }
    if (op.type === "update_entities") {
        let updated = 0;
        Transaction.execute(doc, "Agent update entities", () => {
            for (const entity of op.entities ?? []) {
                const id = String(entity["nodeId"] ?? entity["id"] ?? "");
                const node = id ? findNode(doc, id) : undefined;
                if (!node) continue;
                if (typeof entity["name"] === "string") node.name = entity["name"];
                if (typeof entity["visible"] === "boolean") node.visible = entity["visible"];
                if (typeof entity["content"] === "string" && "content" in node) {
                    (node as { content: string }).content = entity["content"];
                }
                updated++;
            }
        });
        doc.visual.update();
        return `Agent: đã cập nhật ${updated} chi tiết`;
    }
    if (op.type === "note") return op.text ? `Agent: ${op.text.slice(0, 120)}` : "Agent: ghi chú mới";
    throw new Error(`op agent chưa hỗ trợ: ${op.type}`);
}
