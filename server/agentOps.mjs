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
        CREATE TABLE IF NOT EXISTS agent_op_cursors (
            account_id TEXT NOT NULL,
            doc_id TEXT NOT NULL,
            applied_seq INTEGER NOT NULL DEFAULT 0,
            claim_client TEXT,
            claim_until TEXT,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (account_id, doc_id)
        );
    `);
}

// TASK-53: the applied watermark lives server-side (CAD auth DB), not in
// browser localStorage, so a new machine/profile (cursor=0) cannot replay
// ops that are already in the saved document.
const CLAIM_LEASE_MS = 30000;

function maxOpSeq(authDb, accountId, docId) {
    const row = authDb
        .prepare("SELECT COALESCE(MAX(seq), 0) AS max_seq FROM agent_ops WHERE account_id = ? AND doc_id = ?")
        .get(accountId, docId);
    return Number(row?.max_seq ?? 0);
}

/**
 * TASK-54 legacy baseline: a document saved before the watermark existed
 * may still have ops written after its last save (agent wrote while the
 * tab was closed) that were never applied. Baseline at the newest op
 * created at or before the document's own `projects.updated_at`, so
 * those later ops stay pending and apply exactly once, while history
 * already in the saved document never replays. Without a document row
 * or a parseable timestamp, fall back to the TASK-53 baseline (max seq).
 * Timestamps are compared parsed, not as strings, in case formats differ.
 */
function legacyBaselineSeq(authDb, accountId, docId, getUserDb) {
    const maxSeq = maxOpSeq(authDb, accountId, docId);
    if (typeof getUserDb !== "function") return maxSeq;
    let updatedAt;
    try {
        updatedAt = getUserDb(accountId)
            ?.prepare("SELECT updated_at FROM projects WHERE id = ?")
            .get(docId)?.updated_at;
    } catch {
        return maxSeq;
    }
    const savedMs = Date.parse(updatedAt ?? "");
    if (!Number.isFinite(savedMs)) return maxSeq;
    const rows = authDb
        .prepare("SELECT seq, created_at FROM agent_ops WHERE account_id = ? AND doc_id = ? ORDER BY seq ASC")
        .all(accountId, docId);
    let baseline = 0;
    for (const row of rows) {
        const createdMs = Date.parse(row.created_at ?? "");
        if (Number.isFinite(createdMs) && createdMs <= savedMs) baseline = Number(row.seq);
    }
    return baseline;
}

/**
 * Return the cursor row, creating it at `initAppliedSeq` when missing.
 * Callers pass the legacy baseline for documents without a watermark:
 * history already saved in the document must never replay, ops written
 * after its last save stay pending. A fresh op POST computes the
 * baseline before its own insert, so that new op stays pending too.
 */
function ensureCursorRow(authDb, accountId, docId, initAppliedSeq) {
    authDb
        .prepare(
            "INSERT OR IGNORE INTO agent_op_cursors (account_id, doc_id, applied_seq, updated_at) VALUES (?, ?, ?, ?)",
        )
        .run(accountId, docId, initAppliedSeq, new Date().toISOString());
    return authDb
        .prepare(
            "SELECT applied_seq, claim_client, claim_until FROM agent_op_cursors WHERE account_id = ? AND doc_id = ?",
        )
        .get(accountId, docId);
}

/** ctx: { authDb, goUrl, userId, sendJson, readBody } — returns true if handled. */
export async function handleAgentOps(req, res, pathname, ctx) {
    if (pathname !== "/api/agent-ops" && pathname !== "/api/agent-ops/ack") return false;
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
    if (pathname === "/api/agent-ops/ack") {
        // Only the signed-in CAD app may ack; an MCP link token must not be
        // able to mark ops applied that were never applied.
        if (req.method !== "POST" || !ctx.userId) {
            sendJson(res, ctx.userId ? 405 : 403, {
                error: ctx.userId ? "method not allowed" : "SCOPE_FORBIDDEN",
            });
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
        const seq = Number.parseInt(String(body.seq ?? ""), 10);
        const clientId = String(body.clientId ?? "").slice(0, 128);
        if (!docId || !Number.isInteger(seq) || seq <= 0) {
            sendJson(res, 400, { error: "docId and a positive seq are required" });
            return true;
        }
        const row = ensureCursorRow(authDb, accountId, docId, 0);
        // Monotonic and capped at the newest real op: a stale or bogus ack
        // can neither rewind the watermark nor skip future ops.
        const appliedSeq = Math.max(
            Number(row.applied_seq),
            Math.min(seq, maxOpSeq(authDb, accountId, docId)),
        );
        const pending = maxOpSeq(authDb, accountId, docId) > appliedSeq;
        const now = new Date();
        if (pending && clientId && row.claim_client === clientId) {
            authDb
                .prepare(
                    "UPDATE agent_op_cursors SET applied_seq = ?, claim_until = ?, updated_at = ? WHERE account_id = ? AND doc_id = ?",
                )
                .run(
                    appliedSeq,
                    new Date(now.getTime() + CLAIM_LEASE_MS).toISOString(),
                    now.toISOString(),
                    accountId,
                    docId,
                );
        } else if (!pending) {
            authDb
                .prepare(
                    "UPDATE agent_op_cursors SET applied_seq = ?, claim_client = NULL, claim_until = NULL, updated_at = ? WHERE account_id = ? AND doc_id = ?",
                )
                .run(appliedSeq, now.toISOString(), accountId, docId);
        } else {
            authDb
                .prepare(
                    "UPDATE agent_op_cursors SET applied_seq = ?, updated_at = ? WHERE account_id = ? AND doc_id = ?",
                )
                .run(appliedSeq, now.toISOString(), accountId, docId);
        }
        sendJson(res, 200, { ok: true, docId, appliedSeq });
        return true;
    }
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
        // Legacy document without a watermark: baseline by the document's
        // last save time (TASK-54), computed before inserting this op so
        // the new op — and any op written after that save — stays pending.
        ensureCursorRow(authDb, accountId, docId, legacyBaselineSeq(authDb, accountId, docId, ctx.getUserDb));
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
        const clientId = String(url.searchParams.get("clientId") ?? "").slice(0, 128);
        // Legacy document: baseline by the document's last save time
        // (TASK-54) so saved history never replays on a fresh profile but
        // ops written after that save still apply exactly once.
        const row = ensureCursorRow(
            authDb,
            accountId,
            docId,
            legacyBaselineSeq(authDb, accountId, docId, ctx.getUserDb),
        );
        const appliedSeq = Number(row.applied_seq);
        const effective = Math.max(cursor, appliedSeq);
        const now = new Date();
        const claimActive = row.claim_client && row.claim_until && row.claim_until > now.toISOString();
        if (claimActive && row.claim_client !== clientId) {
            // Another tab/profile is applying the pending ops right now.
            sendJson(res, 200, { ops: [], cursor: effective, appliedSeq, claimed: true });
            return true;
        }
        const rows = authDb
            .prepare(
                "SELECT seq, id, doc_id, op_json, created_at FROM agent_ops WHERE account_id = ? AND doc_id = ? AND seq > ? ORDER BY seq ASC LIMIT ?",
            )
            .all(accountId, docId, effective, limit);
        const ops = rows.map((opRow) => ({
            seq: opRow.seq,
            id: opRow.id,
            docId: opRow.doc_id,
            op: JSON.parse(opRow.op_json),
            createdAt: opRow.created_at,
        }));
        if (ops.length && clientId) {
            authDb
                .prepare(
                    "UPDATE agent_op_cursors SET claim_client = ?, claim_until = ?, updated_at = ? WHERE account_id = ? AND doc_id = ?",
                )
                .run(
                    clientId,
                    new Date(now.getTime() + CLAIM_LEASE_MS).toISOString(),
                    now.toISOString(),
                    accountId,
                    docId,
                );
        }
        sendJson(res, 200, {
            ops,
            cursor: ops.length ? ops[ops.length - 1].seq : effective,
            appliedSeq,
            claimed: false,
        });
        return true;
    }
    sendJson(res, 405, { error: "method not allowed" });
    return true;
}
