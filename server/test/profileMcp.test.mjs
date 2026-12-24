import assert from "node:assert/strict";
import { randomBytes, scryptSync } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { handleProfileMcp, initProfileMcp, saveGoSession } from "../profileMcp.mjs";

function hashPassword(password) {
    const salt = randomBytes(16).toString("hex");
    return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

function makeDb() {
    const db = new DatabaseSync(":memory:");
    db.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL, store_name TEXT NOT NULL, created_at TEXT)`);
    db.prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?)").run(
        "user-1",
        "testuser",
        hashPassword("old-password"),
        "Test Store",
        "2026-12-24T00:00:00Z",
    );
    initProfileMcp(db);
    return db;
}

async function call(
    db,
    method,
    pathname,
    { userId = "user-1", body, authorization, goUrl = "", fetchImpl } = {},
) {
    const req = {
        method,
        headers: authorization ? { authorization } : {},
        async *[Symbol.asyncIterator]() {
            if (body !== undefined) yield Buffer.from(JSON.stringify(body));
        },
    };
    let status;
    let payload;
    const sendJson = (_res, code, data) => {
        status = code;
        payload = data;
    };
    const handled = await handleProfileMcp(req, {}, pathname, {
        authDb: db,
        goUrl,
        secret: "test-secret",
        userId,
        sendJson,
        hashPassword,
        fetchImpl,
    });
    return { handled, status, payload };
}

test("local profile + change password", async () => {
    const db = makeDb();
    const profile = await call(db, "GET", "/api/profile");
    assert.equal(profile.status, 200);
    assert.equal(profile.payload.user.username, "testuser");
    const wrong = await call(db, "POST", "/api/auth/change-password", {
        body: { currentPassword: "nope-nope", newPassword: "new-password" },
    });
    assert.equal(wrong.status, 401);
    const ok = await call(db, "POST", "/api/auth/change-password", {
        body: { currentPassword: "old-password", newPassword: "new-password" },
    });
    assert.equal(ok.status, 200);
    assert.equal(JSON.stringify(ok.payload).includes("new-password"), false);
    const again = await call(db, "POST", "/api/auth/change-password", {
        body: { currentPassword: "new-password", newPassword: "third-password" },
    });
    assert.equal(again.status, 200);
});

test("local MCP link create/list/copy-after-reload/verify/revoke, list never leaks token", async () => {
    const db = makeDb();
    const created = await call(db, "POST", "/api/mcp-links", { body: { name: "Agent", scope: "read" } });
    assert.equal(created.status, 201);
    const token = created.payload.link.token;
    assert.match(token, /^dvx_mcp_[0-9a-f]{64}$/);
    const listed = await call(db, "GET", "/api/mcp-links");
    assert.equal(listed.payload.links.length, 1);
    assert.equal(listed.payload.links[0].copyable, true);
    assert.equal(JSON.stringify(listed.payload).includes(token), false);
    const secretRow = db.prepare("SELECT ciphertext FROM mcp_link_secrets").get();
    assert.equal(secretRow.ciphertext.includes(token), false);
    const copied = await call(db, "POST", `/api/mcp-links/${created.payload.link.id}/copy`, { body: {} });
    assert.equal(copied.status, 200);
    assert.equal(copied.payload.token, token);
    const otherCopy = await call(db, "POST", `/api/mcp-links/${created.payload.link.id}/copy`, {
        body: {},
        userId: "someone-else",
    });
    assert.equal(otherCopy.status, 401);
    const verified = await call(db, "GET", "/api/mcp-links/verify", {
        userId: null,
        authorization: `Bearer ${token}`,
    });
    assert.equal(verified.status, 200);
    assert.deepEqual(verified.payload, { accountId: "user-1", username: "testuser", scope: "read" });
    const revoked = await call(db, "POST", `/api/mcp-links/${created.payload.link.id}/revoke`, { body: {} });
    assert.equal(revoked.status, 200);
    const after = await call(db, "GET", "/api/mcp-links/verify", {
        userId: null,
        authorization: `Bearer ${token}`,
    });
    assert.equal(after.status, 401);
    const copyAfterRevoke = await call(db, "POST", `/api/mcp-links/${created.payload.link.id}/copy`, {
        body: {},
    });
    assert.equal(copyAfterRevoke.status, 404);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM mcp_link_secrets").get().n, 0);
});

test("Go mode proxies with encrypted session and strips fresh token", async () => {
    const db = makeDb();
    saveGoSession(db, "user-1", "go-session-token", "test-secret");
    const row = db.prepare("SELECT ciphertext FROM go_sessions WHERE user_id = ?").get("user-1");
    assert.equal(row.ciphertext.includes("go-session"), false);
    const calls = [];
    const fetchImpl = async (url, init) => {
        calls.push({ url, init });
        if (url.endsWith("/api/v1/cad/profile")) {
            return {
                ok: true,
                status: 200,
                json: async () => ({ user: { id: "user-1", username: "testuser" } }),
            };
        }
        return {
            ok: true,
            status: 200,
            json: async () => ({ ok: true, token: "fresh-go-token", user: { id: "user-1" } }),
        };
    };
    const profile = await call(db, "GET", "/api/profile", { goUrl: "https://go.example", fetchImpl });
    assert.equal(profile.status, 200);
    assert.equal(calls[0].init.headers.Authorization, "Bearer go-session-token");
    const changed = await call(db, "POST", "/api/auth/change-password", {
        goUrl: "https://go.example",
        fetchImpl,
        body: { currentPassword: "old-password", newPassword: "new-password" },
    });
    assert.equal(changed.status, 200);
    assert.equal("token" in changed.payload, false);
    // Fresh Go session replaced the old one for the next proxy call.
    await call(db, "GET", "/api/profile", { goUrl: "https://go.example", fetchImpl });
    assert.equal(calls.at(-1).init.headers.Authorization, "Bearer fresh-go-token");
});

test("Go mode MCP link copy after reload; old link without stored copy is explicit", async () => {
    const db = makeDb();
    saveGoSession(db, "user-1", "go-session-token", "test-secret");
    const token = `dvx_mcp_${"a".repeat(64)}`;
    const links = [{ id: "old-link", name: "Old", scope: "read", revoked: false }];
    const fetchImpl = async (url, init) => {
        if (url.endsWith("/api/v1/cad/mcp-links") && init.method === "POST") {
            const link = { id: "new-link", name: "New", scope: "write", revoked: false, token };
            links.unshift({ id: link.id, name: link.name, scope: link.scope, revoked: false });
            return { ok: true, status: 201, json: async () => ({ link }) };
        }
        if (url.endsWith("/api/v1/cad/mcp-links")) {
            return { ok: true, status: 200, json: async () => ({ links }) };
        }
        throw new Error(`unexpected ${url}`);
    };
    const created = await call(db, "POST", "/api/mcp-links", {
        goUrl: "https://go.example",
        fetchImpl,
        body: { name: "New", scope: "write" },
    });
    assert.equal(created.status, 201);
    assert.equal(created.payload.link.copyable, true);
    const listed = await call(db, "GET", "/api/mcp-links", { goUrl: "https://go.example", fetchImpl });
    assert.equal(JSON.stringify(listed.payload).includes(token), false);
    assert.equal(listed.payload.links.find((link) => link.id === "new-link").copyable, true);
    assert.equal(listed.payload.links.find((link) => link.id === "old-link").copyable, false);
    const copied = await call(db, "POST", "/api/mcp-links/new-link/copy", {
        goUrl: "https://go.example",
        fetchImpl,
        body: {},
    });
    assert.equal(copied.status, 200);
    assert.equal(copied.payload.token, token);
    const oldCopy = await call(db, "POST", "/api/mcp-links/old-link/copy", {
        goUrl: "https://go.example",
        fetchImpl,
        body: {},
    });
    assert.equal(oldCopy.status, 409);
    assert.equal(oldCopy.payload.code, "COPY_NOT_AVAILABLE");
});

test("Go mode without stored session asks re-login", async () => {
    const db = makeDb();
    const out = await call(db, "GET", "/api/profile", { goUrl: "https://go.example" });
    assert.equal(out.status, 409);
    assert.equal(out.payload.code, "RELOGIN_REQUIRED");
});
