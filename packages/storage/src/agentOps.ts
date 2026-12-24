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
