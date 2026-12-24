// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.
// TASK-45 dot 3: pull agent operation delta by cursor (app side).

export interface AgentOp {
    seq: number;
    id: string;
    docId: string;
    op: { type: string; entities?: unknown[]; nodeIds?: string[]; text?: string };
    createdAt: string;
}

export async function pullAgentOps(
    docId: string,
    cursor: number,
    options: { baseUrl?: string; token?: string; limit?: number } = {},
): Promise<{ ops: AgentOp[]; cursor: number }> {
    const base = (options.baseUrl ?? "").replace(/\/+$/, "");
    const params = new URLSearchParams({
        docId,
        cursor: String(cursor),
        limit: String(options.limit ?? 100),
    });
    const response = await fetch(`${base}/api/agent-ops?${params}`, {
        headers: options.token ? { Authorization: `Bearer ${options.token}` } : {},
    });
    if (!response.ok) throw new Error(`agent-ops pull failed: HTTP ${response.status}`);
    return (await response.json()) as { ops: AgentOp[]; cursor: number };
}

/** TASK-45 dot 7: pull every delta batch until cursor stops moving. */
export async function pullAllAgentOps(
    docId: string,
    cursor: number,
    options: { baseUrl?: string; token?: string; limit?: number } = {},
): Promise<{ ops: AgentOp[]; cursor: number }> {
    const ops: AgentOp[] = [];
    let current = cursor;
    for (;;) {
        const batch = await pullAgentOps(docId, current, options);
        ops.push(...batch.ops);
        if (batch.ops.length === 0 || batch.cursor === current) return { ops, cursor: batch.cursor };
        current = batch.cursor;
    }
}

/** Split entities into server-accepted batches (cap 5000/op). */
export function splitEntityBatches<T>(entities: T[], size = 5000): T[][] {
    const batches: T[][] = [];
    for (let i = 0; i < entities.length; i += size) batches.push(entities.slice(i, i + size));
    return batches;
}

/** Apply ops in seq order; cursor persists only after each op succeeds. */
export async function applyAgentOpsSequentially(
    ops: AgentOp[],
    apply: (op: AgentOp) => Promise<void>,
    persistCursor: (cursor: number) => void,
): Promise<number> {
    let cursor = ops.length ? ops[0].seq - 1 : 0;
    for (const op of [...ops].sort((a, b) => a.seq - b.seq)) {
        await apply(op);
        cursor = op.seq;
        persistCursor(cursor);
    }
    return cursor;
}
