// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

export const TRUNCATED = new Set(["max_tokens", "length", "incomplete"]);
export const TOOL_STOPS = new Set(["tool_use", "tool_calls"]);
/** Both kinds of stop that leave the user without the answer the turn was for. */
export const SHORT_STOPS = new Set([...TRUNCATED, ...TOOL_STOPS]);
/** Stops where the model deliberately declined; nothing to nudge, and nudging would push back. */
export const REFUSALS = new Set(["refusal", "content_filter"]);

export const MAX_VERIFY_NUDGES = 2;

export const VERIFY_TOOLS = new Set([
    "measure_nodes",
    "bom_report",
    "classify_material",
    "get_node_properties",
]);

export const NUDGE_AFTER_UNVERIFIED_WRITE = `You modified geometry in this turn but have not verified the result yet. Call one of the verification tools (${Array.from(VERIFY_TOOLS).join(", ")}) to verify the actual dimensions, count, and placement before reporting completion to the user.`;

export const WRITE_TOOLS = new Set([
    "run_program",
    "run_parametric",
    "apply_array",
    "delete_node",
    "transform_node",
    "set_node_properties",
]);

interface NodeIdNameItem {
    nodeId?: string;
    id?: string;
    name?: string;
    body?: string;
}

interface WriteToolArgs {
    ops?: NodeIdNameItem[];
    nodeId?: string;
    sourceNodeId?: string;
    id?: string;
    nodeIds?: string[];
    ids?: string[];
}

export interface ToolOutputShape {
    error?: string;
    deleted?: string;
    created?: (NodeIdNameItem | string)[];
    removed?: (NodeIdNameItem | string)[];
    results?: unknown;
    nodes?: (NodeIdNameItem | string)[];
    measurements?: (NodeIdNameItem | string)[];
    items?: { nodeIds?: string[]; nodeId?: string; name?: string }[];
    createdNodeIds?: string[];
}

export interface VerificationTarget {
    id?: string;
    opId?: string;
    name?: string;
}

interface VerifiedEvidence {
    ids: Set<string>;
    names: Set<string>;
}

export function extractWriteTargets(
    toolName: string,
    rawArgs: string,
    parsedContent: ToolOutputShape | undefined,
): VerificationTarget[] {
    const targets: VerificationTarget[] = [];
    let args: WriteToolArgs | undefined;
    try {
        args = JSON.parse(rawArgs) as WriteToolArgs;
    } catch {
        // raw argument
    }

    const hasReportedCreated = Array.isArray(parsedContent?.created) && parsedContent.created.length > 0;
    const hasReportedIds =
        Array.isArray(parsedContent?.createdNodeIds) && parsedContent.createdNodeIds.length > 0;

    // Write verification targets are exclusively the created/active nodes resulting from the operation.
    // Consumed/removed nodes are evicted from verification targets, never added.
    if (hasReportedCreated || hasReportedIds) {
        if (Array.isArray(parsedContent?.created)) {
            for (const item of parsedContent.created) {
                if (typeof item === "string" && item.trim()) {
                    targets.push({ id: item.trim() });
                } else if (item && typeof item === "object") {
                    const id = (item.nodeId ?? item.id)?.trim();
                    const opId = item.id && item.id !== item.nodeId ? item.id.trim() : undefined;
                    const name = item.name?.trim();
                    if (id || opId || name) targets.push({ id, opId, name });
                }
            }
        }
        if (Array.isArray(parsedContent?.createdNodeIds)) {
            for (const id of parsedContent.createdNodeIds) {
                if (typeof id === "string" && id.trim()) targets.push({ id: id.trim() });
            }
        }
        return targets;
    }

    if (args) {
        if (Array.isArray(args.ops)) {
            for (const op of args.ops) {
                if (op && typeof op === "object") {
                    const id = (op.id ?? op.nodeId)?.trim();
                    const name = (op.name ?? op.body)?.trim();
                    if (id || name) targets.push({ id, name });
                }
            }
        }
        if (typeof args.nodeId === "string" && args.nodeId.trim()) targets.push({ id: args.nodeId.trim() });
        if (typeof args.sourceNodeId === "string" && args.sourceNodeId.trim()) {
            targets.push({ id: args.sourceNodeId.trim() });
        }
        if (typeof args.id === "string" && args.id.trim()) targets.push({ id: args.id.trim() });
        if (Array.isArray(args.nodeIds)) {
            for (const id of args.nodeIds)
                if (typeof id === "string" && id.trim()) targets.push({ id: id.trim() });
        }
        if (Array.isArray(args.ids)) {
            for (const id of args.ids)
                if (typeof id === "string" && id.trim()) targets.push({ id: id.trim() });
        }
    }

    return targets;
}

export function extractVerifiedEvidence(
    toolName: string,
    rawArgs: string,
    parsedContent: ToolOutputShape | undefined,
): VerifiedEvidence {
    const ids = new Set<string>();
    const names = new Set<string>();
    if (!parsedContent || typeof parsedContent !== "object" || typeof parsedContent.error === "string") {
        return { ids, names };
    }

    if (toolName === "measure_nodes") {
        const nodeList = Array.isArray(parsedContent.nodes)
            ? parsedContent.nodes
            : Array.isArray(parsedContent.measurements)
              ? parsedContent.measurements
              : [];
        for (const node of nodeList) {
            if (typeof node === "string" && node.trim()) {
                ids.add(node.trim());
            } else if (node && typeof node === "object") {
                if (typeof node.id === "string" && node.id.trim()) ids.add(node.id.trim());
                if (typeof node.name === "string" && node.name.trim())
                    names.add(node.name.trim().toLowerCase());
            }
        }
    } else if (toolName === "get_node_properties") {
        const nodeList = Array.isArray(parsedContent.nodes) ? parsedContent.nodes : [];
        for (const node of nodeList) {
            if (typeof node === "string" && node.trim()) {
                ids.add(node.trim());
            } else if (node && typeof node === "object") {
                if (typeof node.id === "string" && node.id.trim()) ids.add(node.id.trim());
                if (typeof node.name === "string" && node.name.trim())
                    names.add(node.name.trim().toLowerCase());
            }
        }
    } else if (toolName === "bom_report") {
        const items = Array.isArray(parsedContent.items) ? parsedContent.items : [];
        for (const item of items) {
            if (Array.isArray(item.nodeIds)) {
                for (const id of item.nodeIds) if (typeof id === "string" && id.trim()) ids.add(id.trim());
            }
            if (typeof item.nodeId === "string" && item.nodeId.trim()) ids.add(item.nodeId.trim());
            if (typeof item.name === "string" && item.name.trim()) names.add(item.name.trim().toLowerCase());
        }
    } else if (toolName === "classify_material") {
        const items = Array.isArray(parsedContent.items) ? parsedContent.items : [];
        for (const item of items) {
            if (typeof item.nodeId === "string" && item.nodeId.trim()) ids.add(item.nodeId.trim());
            if (typeof item.name === "string" && item.name.trim()) names.add(item.name.trim().toLowerCase());
        }
    } else if (toolName === "get_document_state") {
        const nodeList = Array.isArray(parsedContent.nodes) ? parsedContent.nodes : [];
        for (const node of nodeList) {
            if (node && typeof node === "object") {
                if (typeof node.id === "string" && node.id.trim()) ids.add(node.id.trim());
                if (typeof node.name === "string" && node.name.trim())
                    names.add(node.name.trim().toLowerCase());
            }
        }
    } else if (toolName === "run_program") {
        if (parsedContent.results && typeof parsedContent.results === "object") {
            const resObj = parsedContent.results as Record<string, unknown>;
            for (const [key, val] of Object.entries(resObj)) {
                if (val !== undefined && val !== null) {
                    ids.add(key.trim());
                }
            }
        }
    }

    return { ids, names };
}

export function isTargetVerified(target: VerificationTarget, evidence: VerifiedEvidence): boolean {
    // If target has an ID (the real CAD nodeId), IT MUST MATCH BY ID ONLY!
    // Display name cannot be used to verify an object with a real nodeId (avoids name collisions).
    if (target.id && target.id.trim()) {
        const targetId = target.id.trim();
        return evidence.ids.has(targetId) || evidence.ids.has(targetId.toLowerCase());
    }

    // Only if target has NO ID at all, fall back to matching by name
    if (target.name && target.name.trim()) {
        return evidence.names.has(target.name.trim().toLowerCase());
    }

    // Target has neither ID nor name (e.g. unknown write op "*"): cannot match arbitrary evidence
    return false;
}

/** How much of each recovery path this run has already spent. Each has its own ceiling. */
