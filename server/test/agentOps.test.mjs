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
async function call(db, method, url, { userId = null, bearer, body, getUserDb } = {}) {
    const req = { method, url, headers: bearer ? { authorization: `Bearer ${bearer}` } : {} };
    let status, payload;
    await handleAgentOps(req, {}, new URL(url, "http://localhost").pathname, {
        authDb: db,
        goUrl: "",
        userId,
        getUserDb,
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

test("TASK-53: fresh profile cursor=0 does not replay acked ops; new op applies once", async () => {
    const db = makeDb();
    const write = (id) =>
        call(db, "POST", "/api/agent-ops", {
            bearer: "dvx_mcp_write1",
            body: { id, docId: "doc-53", op: { type: "note", text: id } },
        });
    const first = await write("op-53-1");
    const pull1 = await call(db, "GET", "/api/agent-ops?docId=doc-53&cursor=0&clientId=tab-a", {
        userId: "user-1",
    });
    assert.deepEqual(
        pull1.payload.ops.map((o) => o.seq),
        [first.payload.seq],
    );
    // Second tab while tab-a holds the claim: no ops, no double apply.
    const pullRace = await call(db, "GET", "/api/agent-ops?docId=doc-53&cursor=0&clientId=tab-b", {
        userId: "user-1",
    });
    assert.equal(pullRace.payload.ops.length, 0);
    assert.equal(pullRace.payload.claimed, true);
    // MCP link token cannot ack.
    const ackForbidden = await call(db, "POST", "/api/agent-ops/ack", {
        bearer: "dvx_mcp_write1",
        body: { docId: "doc-53", seq: first.payload.seq, clientId: "tab-a" },
    });
    assert.equal(ackForbidden.status, 403);
    const ack = await call(db, "POST", "/api/agent-ops/ack", {
        userId: "user-1",
        body: { docId: "doc-53", seq: first.payload.seq, clientId: "tab-a" },
    });
    assert.equal(ack.payload.appliedSeq, first.payload.seq);
    // Fresh profile / cleared storage: cursor=0 must not replay.
    const pullFresh = await call(db, "GET", "/api/agent-ops?docId=doc-53&cursor=0&clientId=tab-new", {
        userId: "user-1",
    });
    assert.equal(pullFresh.payload.ops.length, 0);
    assert.equal(pullFresh.payload.appliedSeq, first.payload.seq);
    // Stale ack cannot rewind; bogus future ack cannot skip future ops.
    const second = await write("op-53-2");
    const ackBogus = await call(db, "POST", "/api/agent-ops/ack", {
        userId: "user-1",
        body: { docId: "doc-53", seq: second.payload.seq + 100, clientId: "tab-a" },
    });
    assert.equal(ackBogus.payload.appliedSeq, second.payload.seq);
    const third = await write("op-53-3");
    const pullThird = await call(db, "GET", "/api/agent-ops?docId=doc-53&cursor=0&clientId=tab-c", {
        userId: "user-1",
    });
    assert.deepEqual(
        pullThird.payload.ops.map((o) => o.seq),
        [third.payload.seq],
    );
});

test("TASK-53: legacy doc without watermark does not replay history, next op still pending", async () => {
    const db = makeDb();
    // Simulate pre-TASK-53 history already saved in the document.
    db.prepare(
        "INSERT INTO agent_ops (id, account_id, doc_id, op_json, created_at) VALUES (?, ?, ?, ?, ?)",
    ).run(
        "legacy-1",
        "user-1",
        "doc-legacy",
        JSON.stringify({ type: "note", text: "old" }),
        new Date().toISOString(),
    );
    const pullLegacy = await call(db, "GET", "/api/agent-ops?docId=doc-legacy&cursor=0&clientId=tab-a", {
        userId: "user-1",
    });
    assert.equal(pullLegacy.payload.ops.length, 0);
    assert.ok(pullLegacy.payload.appliedSeq > 0);
    const created = await call(db, "POST", "/api/agent-ops", {
        bearer: "dvx_mcp_write1",
        body: { id: "legacy-2", docId: "doc-legacy", op: { type: "note", text: "new" } },
    });
    const pullNew = await call(db, "GET", "/api/agent-ops?docId=doc-legacy&cursor=0&clientId=tab-b", {
        userId: "user-1",
    });
    assert.deepEqual(
        pullNew.payload.ops.map((o) => o.seq),
        [created.payload.seq],
    );
    // Mid-batch failure: ack only the first of two pending ops, the second
    // is pulled again, the first is not.
    const created2 = await call(db, "POST", "/api/agent-ops", {
        bearer: "dvx_mcp_write1",
        body: { id: "legacy-3", docId: "doc-legacy", op: { type: "note", text: "newer" } },
    });
    await call(db, "POST", "/api/agent-ops/ack", {
        userId: "user-1",
        body: { docId: "doc-legacy", seq: created.payload.seq, clientId: "tab-b" },
    });
    const pullRest = await call(db, "GET", "/api/agent-ops?docId=doc-legacy&cursor=0&clientId=tab-b", {
        userId: "user-1",
    });
    assert.deepEqual(
        pullRest.payload.ops.map((o) => o.seq),
        [created2.payload.seq],
    );
});

test("TASK-54: legacy baseline by document save time keeps later ops pending", async () => {
    const db = makeDb();
    const userDb = new DatabaseSync(":memory:");
    userDb.exec("CREATE TABLE projects (id TEXT PRIMARY KEY, updated_at TEXT NOT NULL)");
    const savedAt = "2026-12-24T10:00:00.000Z";
    userDb.prepare("INSERT INTO projects (id, updated_at) VALUES (?, ?)").run("doc-54", savedAt);
    userDb.prepare("INSERT INTO projects (id, updated_at) VALUES (?, ?)").run("doc-54-post", savedAt);
    const getUserDb = () => userDb;
    const insertOp = (id, docId, createdAt) =>
        db
            .prepare(
                "INSERT INTO agent_ops (id, account_id, doc_id, op_json, created_at) VALUES (?, ?, ?, ?, ?)",
            )
            .run(id, "user-1", docId, JSON.stringify({ type: "note", text: id }), createdAt).lastInsertRowid;
    // History at/before last save: already in the document, never replay.
    insertOp("old-1", "doc-54", "2026-12-24T09:00:00.000Z");
    const atSave = insertOp("old-2", "doc-54", savedAt);
    // Written after last save, never applied: must stay pending.
    const waiting = insertOp("waiting-1", "doc-54", "2026-12-24T11:00:00.000Z");
    const pull = await call(db, "GET", "/api/agent-ops?docId=doc-54&cursor=0&clientId=tab-a", {
        userId: "user-1",
        getUserDb,
    });
    assert.equal(pull.payload.appliedSeq, Number(atSave));
    assert.deepEqual(
        pull.payload.ops.map((o) => o.seq),
        [Number(waiting)],
    );
    // Ack it; a fresh profile must not replay anything.
    await call(db, "POST", "/api/agent-ops/ack", {
        userId: "user-1",
        getUserDb,
        body: { docId: "doc-54", seq: Number(waiting), clientId: "tab-a" },
    });
    const pullFresh = await call(db, "GET", "/api/agent-ops?docId=doc-54&cursor=0&clientId=tab-new", {
        userId: "user-1",
        getUserDb,
    });
    assert.equal(pullFresh.payload.ops.length, 0);
    // POST-first path: waiting op plus the new POST op both stay pending.
    insertOp("post-old", "doc-54-post", "2026-12-24T09:30:00.000Z");
    const postWaiting = insertOp("post-waiting", "doc-54-post", "2026-12-24T11:30:00.000Z");
    const created = await call(db, "POST", "/api/agent-ops", {
        bearer: "dvx_mcp_write1",
        getUserDb,
        body: { id: "post-new", docId: "doc-54-post", op: { type: "note", text: "new" } },
    });
    assert.equal(created.status, 201);
    const pullPost = await call(db, "GET", "/api/agent-ops?docId=doc-54-post&cursor=0&clientId=tab-b", {
        userId: "user-1",
        getUserDb,
    });
    assert.deepEqual(
        pullPost.payload.ops.map((o) => o.seq),
        [Number(postWaiting), created.payload.seq],
    );
});

test("TASK-54: missing document row falls back to max-seq baseline", async () => {
    const db = makeDb();
    const userDb = new DatabaseSync(":memory:");
    userDb.exec("CREATE TABLE projects (id TEXT PRIMARY KEY, updated_at TEXT NOT NULL)");
    db.prepare(
        "INSERT INTO agent_ops (id, account_id, doc_id, op_json, created_at) VALUES (?, ?, ?, ?, ?)",
    ).run(
        "orphan-1",
        "user-1",
        "doc-orphan",
        JSON.stringify({ type: "note", text: "x" }),
        new Date().toISOString(),
    );
    const pull = await call(db, "GET", "/api/agent-ops?docId=doc-orphan&cursor=0&clientId=tab-a", {
        userId: "user-1",
        getUserDb: () => userDb,
    });
    assert.equal(pull.payload.ops.length, 0);
    assert.ok(pull.payload.appliedSeq > 0);
});
