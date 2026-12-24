// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { ackAgentOp, applyAgentOpsSequentially, pullAllAgentOps, splitEntityBatches } from "../src/agentOps";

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
                (c) => {
                    persisted.push(c);
                },
            ),
        ).rejects.toThrow("boom");
        expect(persisted).toEqual([1]);
    });
    test("TASK-53 ack posts docId/seq/clientId and pull carries clientId + appliedSeq", async () => {
        const original = globalThis.fetch;
        const seen: { url: string; init?: RequestInit }[] = [];
        globalThis.fetch = (async (url: string, init?: RequestInit) => {
            seen.push({ url: String(url), init });
            const payload = String(url).includes("/ack")
                ? { ok: true, docId: "doc-53", appliedSeq: 7 }
                : { ops: [], cursor: 7, appliedSeq: 7, claimed: false };
            return { ok: true, json: async () => payload };
        }) as never;
        try {
            const pulled = await pullAllAgentOps("doc-53", 0, { token: "t", clientId: "tab-a" });
            expect(pulled.ops).toEqual([]);
            expect(pulled.appliedSeq).toBe(7);
            expect(seen[0].url).toContain("clientId=tab-a");
            const acked = await ackAgentOp("doc-53", 7, { token: "t", clientId: "tab-a" });
            expect(acked.appliedSeq).toBe(7);
            expect(seen[1].url).toContain("/api/agent-ops/ack");
            expect(JSON.parse(String(seen[1].init?.body))).toEqual({
                docId: "doc-53",
                seq: 7,
                clientId: "tab-a",
            });
        } finally {
            globalThis.fetch = original;
        }
    });
    test("TASK-53 async persist (ack) failure stops before the next op", async () => {
        const ops = [1, 2].map((seq) => ({
            seq,
            id: String(seq),
            docId: "d",
            op: { type: "note" },
            createdAt: "",
        }));
        const applied: number[] = [];
        await expect(
            applyAgentOpsSequentially(
                ops,
                async (op) => {
                    applied.push(op.seq);
                },
                async () => {
                    throw new Error("ack lost");
                },
            ),
        ).rejects.toThrow("ack lost");
        expect(applied).toEqual([1]);
    });
});
