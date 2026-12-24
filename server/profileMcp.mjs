// Profile + per-account MCP links (TASK-45).
// Go mode: proxy to Go CAD endpoints with the Go session kept encrypted
// server-side; the browser only ever holds the CAD JWT. Local mode
// (no CAD_GO_AUTH_URL) implements the same contract against auth.sqlite
// so dev/test accounts work without Go. Secrets are never logged.
import {
    createCipheriv,
    createDecipheriv,
    createHash,
    randomBytes,
    randomUUID,
    scryptSync,
    timingSafeEqual,
} from "node:crypto";

const MAX_BODY = 64 * 1024;

function keyFrom(secret) {
    return scryptSync(String(secret), "dunvex-cad-profile-session", 32);
}

export function initProfileMcp(authDb) {
    authDb.exec(`
        CREATE TABLE IF NOT EXISTS go_sessions (
            user_id TEXT PRIMARY KEY,
            ciphertext TEXT NOT NULL,
            iv TEXT NOT NULL,
            tag TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS mcp_links (
            id TEXT PRIMARY KEY,
            account_id TEXT NOT NULL,
            name TEXT NOT NULL,
            scope TEXT NOT NULL,
            token_hash TEXT NOT NULL UNIQUE,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            last_used_at TEXT,
            revoked_at TEXT
        );
    `);
}

export function saveGoSession(authDb, userId, goToken, secret) {
    if (!userId || !goToken) return;
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
    const ciphertext = cipher.update(goToken, "utf8", "hex") + cipher.final("hex");
    authDb
        .prepare(
            `INSERT INTO go_sessions (user_id, ciphertext, iv, tag, updated_at) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(user_id) DO UPDATE SET ciphertext=excluded.ciphertext, iv=excluded.iv,
             tag=excluded.tag, updated_at=excluded.updated_at`,
        )
        .run(
            userId,
            ciphertext,
            iv.toString("hex"),
            cipher.getAuthTag().toString("hex"),
            new Date().toISOString(),
        );
}

function loadGoSession(authDb, userId, secret) {
    const row = authDb.prepare("SELECT ciphertext, iv, tag FROM go_sessions WHERE user_id = ?").get(userId);
    if (!row) return null;
    try {
        const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret), Buffer.from(row.iv, "hex"));
        decipher.setAuthTag(Buffer.from(row.tag, "hex"));
        return decipher.update(row.ciphertext, "hex", "utf8") + decipher.final("utf8");
    } catch {
        return null;
    }
}

async function readJson(req) {
    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
        total += chunk.length;
        if (total > MAX_BODY) throw new Error("PAYLOAD_TOO_LARGE");
        chunks.push(chunk);
    }
    const text = Buffer.concat(chunks).toString("utf8");
    return text ? JSON.parse(text) : {};
}

function hashToken(token) {
    return createHash("sha256").update(token).digest("hex");
}

function verifyLocalPassword(password, stored) {
    if (!stored?.includes(":")) return false;
    const [salt, hash] = stored.split(":");
    const calc = scryptSync(password, salt, 64).toString("hex");
    const a = Buffer.from(calc);
    const b = Buffer.from(hash);
    return a.length === b.length && timingSafeEqual(a, b);
}

function linkView(row) {
    return {
        id: row.id,
        name: row.name,
        scope: row.scope,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        lastUsedAt: row.last_used_at ?? "",
        revoked: Boolean(row.revoked_at),
    };
}

/**
 * Returns true when the route was handled.
 * ctx: { authDb, goUrl, secret, userId (CAD JWT sub or null), sendJson, hashPassword, fetchImpl? }
 */
export async function handleProfileMcp(req, res, pathname, ctx) {
    const revokeMatch = pathname.match(/^\/api\/mcp-links\/([^/]+)\/revoke$/);
    const isRoute =
        pathname === "/api/profile" ||
        pathname === "/api/auth/change-password" ||
        pathname === "/api/mcp-links" ||
        pathname === "/api/mcp-links/verify" ||
        Boolean(revokeMatch);
    if (!isRoute) return false;

    const { authDb, goUrl, secret, sendJson } = ctx;
    const fetchImpl = ctx.fetchImpl ?? fetch;

    // Relay verify: Bearer is the MCP link token itself, not a CAD JWT.
    if (pathname === "/api/mcp-links/verify" && req.method === "GET") {
        const token = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "").trim();
        if (!token.startsWith("dvx_mcp_")) {
            sendJson(res, 401, { error: "invalid mcp token" });
            return true;
        }
        if (goUrl) {
            try {
                const r = await fetchImpl(`${goUrl}/api/v1/cad/mcp-links/verify`, {
                    headers: { Authorization: `Bearer ${token}` },
                    signal: AbortSignal.timeout(5000),
                });
                const data = await r.json().catch(() => ({}));
                sendJson(res, r.status, r.ok ? data : { error: "invalid mcp token" });
            } catch {
                sendJson(res, 502, { error: "verify unavailable" });
            }
            return true;
        }
        const row = authDb
            .prepare(
                `SELECT l.id, l.account_id, l.scope, u.username FROM mcp_links l
                 JOIN users u ON u.id = l.account_id
                 WHERE l.token_hash = ? AND l.revoked_at IS NULL AND l.expires_at > ?`,
            )
            .get(hashToken(token), new Date().toISOString());
        if (!row) {
            sendJson(res, 401, { error: "invalid mcp token" });
            return true;
        }
        authDb
            .prepare("UPDATE mcp_links SET last_used_at = ? WHERE id = ?")
            .run(new Date().toISOString(), row.id);
        sendJson(res, 200, { accountId: row.account_id, username: row.username, scope: row.scope });
        return true;
    }

    if (!ctx.userId) {
        sendJson(res, 401, { error: "unauthorized" });
        return true;
    }
    const userId = ctx.userId;

    let body = {};
    if (req.method === "POST") {
        try {
            body = await readJson(req);
        } catch {
            sendJson(res, 400, { error: "invalid json" });
            return true;
        }
    }

    if (goUrl) {
        const goToken = loadGoSession(authDb, userId, secret);
        if (!goToken) {
            sendJson(res, 409, {
                error: "Cần đăng nhập lại để dùng trang cá nhân",
                code: "RELOGIN_REQUIRED",
            });
            return true;
        }
        const target =
            pathname === "/api/profile"
                ? { method: "GET", path: "/api/v1/cad/profile" }
                : pathname === "/api/auth/change-password"
                  ? { method: "POST", path: "/api/v1/cad/auth/change-password" }
                  : pathname === "/api/mcp-links"
                    ? { method: req.method, path: "/api/v1/cad/mcp-links" }
                    : {
                          method: "POST",
                          path: `/api/v1/cad/mcp-links/${encodeURIComponent(revokeMatch[1])}/revoke`,
                      };
        try {
            const r = await fetchImpl(`${goUrl}${target.path}`, {
                method: target.method,
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${goToken}` },
                body: target.method === "POST" ? JSON.stringify(body) : undefined,
                signal: AbortSignal.timeout(10000),
            });
            const data = await r.json().catch(() => ({}));
            if (pathname === "/api/auth/change-password" && r.ok && data.token) {
                // Go revoked old sessions and issued a fresh one: keep it server-side only.
                saveGoSession(authDb, userId, data.token, secret);
                sendJson(res, 200, { ok: true, user: data.user });
                return true;
            }
            sendJson(res, r.status, data);
        } catch {
            sendJson(res, 502, { error: "Máy chủ tài khoản không phản hồi" });
        }
        return true;
    }

    // Local mode.
    const user = authDb
        .prepare("SELECT id, username, password_hash, store_name, created_at FROM users WHERE id = ?")
        .get(userId);
    if (!user) {
        sendJson(res, 401, { error: "unauthorized" });
        return true;
    }
    if (pathname === "/api/profile" && req.method === "GET") {
        sendJson(res, 200, {
            user: {
                id: user.id,
                username: user.username,
                storeName: user.store_name,
                status: "ACTIVE",
                createdAt: user.created_at ?? "",
                lastLoginAt: "",
            },
        });
        return true;
    }
    if (pathname === "/api/auth/change-password" && req.method === "POST") {
        const { currentPassword, newPassword } = body;
        if (typeof newPassword !== "string" || newPassword.length < 6) {
            sendJson(res, 400, { error: "Mật khẩu mới tối thiểu 6 ký tự" });
            return true;
        }
        if (
            typeof currentPassword !== "string" ||
            !verifyLocalPassword(currentPassword, user.password_hash)
        ) {
            sendJson(res, 401, { error: "Mật khẩu hiện tại không đúng" });
            return true;
        }
        authDb
            .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
            .run(ctx.hashPassword(newPassword), userId);
        sendJson(res, 200, {
            ok: true,
            user: { id: user.id, username: user.username, storeName: user.store_name },
        });
        return true;
    }
    if (pathname === "/api/mcp-links" && req.method === "GET") {
        const rows = authDb
            .prepare("SELECT * FROM mcp_links WHERE account_id = ? ORDER BY created_at DESC")
            .all(userId);
        sendJson(res, 200, { links: rows.map(linkView) });
        return true;
    }
    if (pathname === "/api/mcp-links" && req.method === "POST") {
        const name = String(body.name ?? "").trim() || "MCP agent";
        const scope = body.scope === "read" ? "read" : "write";
        const days =
            Number.isInteger(body.expiresInDays) && body.expiresInDays > 0 && body.expiresInDays <= 365
                ? body.expiresInDays
                : 90;
        const token = `dvx_mcp_${randomBytes(32).toString("hex")}`;
        const row = {
            id: randomUUID(),
            account_id: userId,
            name,
            scope,
            token_hash: hashToken(token),
            created_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + days * 86400000).toISOString(),
            last_used_at: null,
            revoked_at: null,
        };
        authDb
            .prepare(
                `INSERT INTO mcp_links (id, account_id, name, scope, token_hash, created_at, expires_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(row.id, row.account_id, row.name, row.scope, row.token_hash, row.created_at, row.expires_at);
        sendJson(res, 201, { link: { ...linkView(row), token } });
        return true;
    }
    if (revokeMatch && req.method === "POST") {
        const out = authDb
            .prepare(
                "UPDATE mcp_links SET revoked_at = ? WHERE id = ? AND account_id = ? AND revoked_at IS NULL",
            )
            .run(new Date().toISOString(), decodeURIComponent(revokeMatch[1]), userId);
        if (!out.changes) {
            sendJson(res, 404, { error: "not found" });
            return true;
        }
        sendJson(res, 200, { ok: true, revoked: true });
        return true;
    }
    sendJson(res, 405, { error: "method not allowed" });
    return true;
}
