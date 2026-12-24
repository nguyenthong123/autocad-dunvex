// TASK-45 dot 3: agent -> VPS operation log, app pulls delta by cursor.
// Auth: CAD JWT (app) or per-account MCP link token (agent, scope checked).
// Ops are append-only and idempotent by client op id per account, so an
// agent can write while the CAD tab is closed and the app applies the
// delta on next open instead of overwriting the full document.
import { randomUUID } from "node:crypto";

const OP_TYPES = new Set(["add_entities", "update_entities", "delete_nodes", "note"]);
const MAX_ENTITIES_PER_OP = 5000;

/** Verify an MCP link token against Go (goUrl) or the local mcp_links table. */
export async function verifyMcpLink(authDb, goUrl, token, fetchImpl = fetch) {
    if (typeof token !== "string" || !token.startsWith("dvx_mcp_")) return undefined;
    if (goUrl) {
        try {
            const r = await fetchImpl(`${goUrl}/api/v1/cad/mcp-links/verify`, {
                headers: { Authorization: `Bearer ${token}` },
                signal: AbortSignal.timeout(5000),
            });
            if (!r.ok) return undefined;
            const data = await r.json().catch(() => undefined);
            if (!data?.accountId || (data.scope !== "read" && data.scope !== "write")) return undefined;
            return { accountId: String(data.accountId), scope: data.scope };
        } catch {
            return undefined;
        }
    }
    const { createHash } = await import("node:crypto");
    const hash = createHash("sha256").update(token).digest("hex");
    const row = authDb
        .prepare(
            "SELECT account_id, scope FROM mcp_links WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ?",
        )
        .get(hash, new Date().toISOString());
    return row ? { accountId: row.account_id, scope: row.scope } : undefined;
}

export function initAgentOps(authDb) {
    authDb.exec(`
        CREATE TABLE IF NOT EXISTS agent_ops (
            seq INTEGER PRIMARY KEY AUTOINCREMENT,
            id TEXT NOT NULL,
            account_id TEXT NOT NULL,
            doc_id TEXT NOT NULL,
            op_json TEXT NOT NULL,
            created_at TEXT NOT NULL,
            UNIQUE(account_id, id)
        );
        CREATE INDEX IF NOT EXISTS idx_agent_ops_account_doc_seq
            ON agent_ops(account_id, doc_id, seq);
    `);
}

/** ctx: { authDb, goUrl, userId, sendJson, readBody } — returns true if handled. */
export async function handleAgentOps(req, res, pathname, ctx) {
    if (pathname !== "/api/agent-ops") return false;
    const { authDb, goUrl, sendJson } = ctx;
    const bearer = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "").trim();
    let accountId = ctx.userId ?? undefined;
    let scope = accountId ? "write" : undefined;
    if (!accountId && bearer.startsWith("dvx_mcp_")) {
        const verified = await verifyMcpLink(authDb, goUrl, bearer, ctx.fetchImpl);
        if (verified) {
            accountId = verified.accountId;
            scope = verified.scope;
        }
    }
    if (!accountId) {
        sendJson(res, 401, { error: "unauthorized" });
        return true;
    }
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "POST") {
        if (scope !== "write") {
            sendJson(res, 403, { error: "SCOPE_FORBIDDEN" });
            return true;
        }
        let body;
        try {
            body = JSON.parse((await ctx.readBody(req)) || "{}");
        } catch (err) {
            sendJson(res, err?.statusCode === 413 ? 413 : 400, { error: "invalid body" });
            return true;
        }
        const docId = String(body.docId ?? "").trim();
        const op = body.op ?? {};
        if (!docId || !OP_TYPES.has(op.type)) {
            sendJson(res, 400, { error: "docId and a valid op.type are required" });
            return true;
        }
        if (Array.isArray(op.entities) && op.entities.length > MAX_ENTITIES_PER_OP) {
            sendJson(res, 413, { error: `op exceeds ${MAX_ENTITIES_PER_OP} entities; split into batches` });
            return true;
        }
        const id = String(body.id ?? "").trim() || randomUUID();
        const existing = authDb
            .prepare("SELECT seq FROM agent_ops WHERE account_id = ? AND id = ?")
            .get(accountId, id);
        if (existing) {
            sendJson(res, 200, { ok: true, id, seq: existing.seq, duplicate: true });
            return true;
        }
        const out = authDb
            .prepare(
                "INSERT INTO agent_ops (id, account_id, doc_id, op_json, created_at) VALUES (?, ?, ?, ?, ?)",
            )
            .run(id, accountId, docId, JSON.stringify(op), new Date().toISOString());
        sendJson(res, 201, { ok: true, id, seq: Number(out.lastInsertRowid) });
        return true;
    }
    if (req.method === "GET") {
        const docId = url.searchParams.get("docId") ?? "";
        const cursor = Number.parseInt(url.searchParams.get("cursor") ?? "0", 10) || 0;
        const limit = Math.min(
            500,
            Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "100", 10) || 100),
        );
        if (!docId) {
            sendJson(res, 400, { error: "docId is required" });
            return true;
        }
        const rows = authDb
            .prepare(
                "SELECT seq, id, doc_id, op_json, created_at FROM agent_ops WHERE account_id = ? AND doc_id = ? AND seq > ? ORDER BY seq ASC LIMIT ?",
            )
            .all(accountId, docId, cursor, limit);
        const ops = rows.map((row) => ({
            seq: row.seq,
            id: row.id,
            docId: row.doc_id,
            op: JSON.parse(row.op_json),
            createdAt: row.created_at,
        }));
        sendJson(res, 200, { ops, cursor: ops.length ? ops[ops.length - 1].seq : cursor });
        return true;
    }
    sendJson(res, 405, { error: "method not allowed" });
    return true;
}
