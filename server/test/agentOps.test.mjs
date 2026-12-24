// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { handleAgentOps, initAgentOps } from "../agentOps.mjs";
import { initProfileMcp } from "../profileMcp.mjs";

function makeDb() {
    const db = new DatabaseSync(":memory:");
    db.exec("CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT, password_hash TEXT, store_name TEXT)");
    initProfileMcp(db);
    initAgentOps(db);
    const hash = (t) => createHash("sha256").update(t).digest("hex");
    const exp = new Date(Date.now() + 86400000).toISOString();
    db.prepare(
        "INSERT INTO mcp_links (id,account_id,name,scope,token_hash,created_at,expires_at) VALUES (?,?,?,?,?,?,?)",
    ).run("l1", "user-1", "w", "write", hash("dvx_mcp_write1"), exp, exp);
    db.prepare(
        "INSERT INTO mcp_links (id,account_id,name,scope,token_hash,created_at,expires_at) VALUES (?,?,?,?,?,?,?)",
    ).run("l2", "user-1", "r", "read", hash("dvx_mcp_read1"), exp, exp);
    return db;
}
async function call(db, method, url, { userId = null, bearer, body } = {}) {
    const req = { method, url, headers: bearer ? { authorization: `Bearer ${bearer}` } : {} };
    let status, payload;
    await handleAgentOps(req, {}, "/api/agent-ops", {
        authDb: db,
        goUrl: "",
        userId,
        sendJson: (_r, s, p) => {
            status = s;
            payload = p;
        },
        readBody: async () => JSON.stringify(body ?? {}),
    });
    return { status, payload };
}
test("TASK-45 dot 3: agent writes via MCP link, app pulls delta, idempotent, isolated", async () => {
    const db = makeDb();
    const op = { id: "op-1", docId: "doc-1", op: { type: "add_entities", entities: [{ kind: "line" }] } };
    const created = await call(db, "POST", "/api/agent-ops", { bearer: "dvx_mcp_write1", body: op });
    assert.equal(created.status, 201);
    const dup = await call(db, "POST", "/api/agent-ops", { bearer: "dvx_mcp_write1", body: op });
    assert.equal(dup.payload.duplicate, true);
    assert.equal(dup.payload.seq, created.payload.seq);
    const readForbidden = await call(db, "POST", "/api/agent-ops", {
        bearer: "dvx_mcp_read1",
        body: { ...op, id: "op-2" },
    });
    assert.equal(readForbidden.status, 403);
    const pull = await call(db, "GET", "/api/agent-ops?docId=doc-1&cursor=0", { userId: "user-1" });
    assert.equal(pull.payload.ops.length, 1);
    assert.equal(pull.payload.ops[0].op.entities.length, 1);
    const pullNext = await call(db, "GET", `/api/agent-ops?docId=doc-1&cursor=${pull.payload.cursor}`, {
        userId: "user-1",
    });
    assert.equal(pullNext.payload.ops.length, 0);
    const other = await call(db, "GET", "/api/agent-ops?docId=doc-1&cursor=0", { userId: "user-2" });
    assert.equal(other.payload.ops.length, 0);
    const anon = await call(db, "GET", "/api/agent-ops?docId=doc-1", {});
    assert.equal(anon.status, 401);
});
