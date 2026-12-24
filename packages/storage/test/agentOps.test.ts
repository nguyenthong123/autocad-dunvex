// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { applyAgentOpsSequentially, pullAllAgentOps, splitEntityBatches } from "../src/agentOps";

describe("agentOps delta", () => {
    test("splitEntityBatches respects 5000 cap", () => {
        const batches = splitEntityBatches(Array.from({ length: 12001 }, (_, i) => i));
        expect(batches.map((b) => b.length)).toEqual([5000, 5000, 2001]);
    });
    test("pullAllAgentOps follows cursor across batches", async () => {
        const pages = [
            { ops: [{ seq: 1 }, { seq: 2 }], cursor: 2 },
            { ops: [{ seq: 3 }], cursor: 3 },
            { ops: [], cursor: 3 },
        ];
        let call = 0;
        const original = globalThis.fetch;
        globalThis.fetch = (async () => ({ ok: true, json: async () => pages[call++] })) as never;
        try {
            const result = await pullAllAgentOps("doc", 0, { limit: 2 });
            expect(result.ops.map((o) => o.seq)).toEqual([1, 2, 3]);
            expect(result.cursor).toBe(3);
        } finally {
            globalThis.fetch = original;
        }
    });
    test("cursor advances only after each op succeeds", async () => {
        const ops = [1, 2, 3].map((seq) => ({
            seq,
            id: String(seq),
            docId: "d",
            op: { type: "note" },
            createdAt: "",
        }));
        const persisted: number[] = [];
        await expect(
            applyAgentOpsSequentially(
                ops,
                async (op) => {
                    if (op.seq === 2) throw new Error("boom");
                },
                (c) => persisted.push(c),
            ),
        ).rejects.toThrow("boom");
        expect(persisted).toEqual([1]);
    });
});
