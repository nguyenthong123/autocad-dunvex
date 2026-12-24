import { createHash, timingSafeEqual } from "node:crypto";

export function loadConfig(env = process.env) {
    const readKey = env.MCP_API_KEY_READ;
    const writeKey = env.MCP_API_KEY_WRITE;
    const allowedOrigins = (env.MCP_ALLOWED_ORIGINS ?? "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
        .map((origin) => {
            const parsed = new URL(origin);
            if (parsed.origin !== origin || (parsed.protocol !== "https:" && !isLocalhost(parsed.hostname))) {
                throw new Error(
                    "MCP_ALLOWED_ORIGINS must contain exact HTTPS origins (localhost is allowed)",
                );
            }
            return parsed.origin;
        });

    if (!readKey || !writeKey || Buffer.byteLength(readKey) < 32 || Buffer.byteLength(writeKey) < 32) {
        throw new Error("MCP_API_KEY_READ and MCP_API_KEY_WRITE must each contain at least 32 bytes");
    }
    if (secureEqual(readKey, writeKey)) {
        throw new Error("MCP_API_KEY_READ and MCP_API_KEY_WRITE must be different");
    }
    if (allowedOrigins.length === 0) throw new Error("MCP_ALLOWED_ORIGINS is required");

    const sessionTimeoutMs = Number(env.MCP_SESSION_TIMEOUT_MS ?? 30000);
    if (!Number.isInteger(sessionTimeoutMs) || sessionTimeoutMs < 1000 || sessionTimeoutMs > 300000) {
        throw new Error("MCP_SESSION_TIMEOUT_MS must be an integer from 1000 to 300000");
    }

    const authUrl = env.MCP_AUTH_URL ?? "http://storage-api:3000/api/auth/me";
    const linkVerifyUrl = env.MCP_LINK_VERIFY_URL ?? "http://storage-api:3000/api/mcp-links/verify";
    const parsedVerifyUrl = new URL(linkVerifyUrl);
    if (parsedVerifyUrl.protocol !== "http:" && parsedVerifyUrl.protocol !== "https:") {
        throw new Error("MCP_LINK_VERIFY_URL must use HTTP or HTTPS");
    }
    const parsedAuthUrl = new URL(authUrl);
    if (parsedAuthUrl.protocol !== "http:" && parsedAuthUrl.protocol !== "https:") {
        throw new Error("MCP_AUTH_URL must use HTTP or HTTPS");
    }

    const port = Number(env.MCP_PORT ?? 17374);
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
        throw new Error("MCP_PORT must be an integer from 0 to 65535");
    }
    const browserPath = env.MCP_BROWSER_PATH ?? "/mcp/ws";
    if (!browserPath.startsWith("/") || browserPath.includes("?") || browserPath.includes("#")) {
        throw new Error("MCP_BROWSER_PATH must be an absolute URL path without query or fragment");
    }

    return {
        host: env.MCP_HOST ?? "127.0.0.1",
        port,
        readKey,
        writeKey,
        allowedOrigins: new Set(allowedOrigins),
        authUrl,
        linkVerifyUrl,
        browserPath,
        sessionTimeoutMs,
        version: env.MCP_VERSION ?? "1.0.0",
    };
}

export function resolveApiKey(header, config) {
    if (typeof header !== "string") return undefined;
    const match = /^Bearer ([^\s]+)$/i.exec(header);
    if (!match) return undefined;
    if (secureEqual(match[1], config.writeKey)) return "write";
    if (secureEqual(match[1], config.readKey)) return "read";
    return undefined;
}

/**
 * Resolve an MCP caller: legacy global keys (any signed-in tab) or a
 * per-account dvx_mcp_ link verified against Go/storage on every request,
 * so revocation takes effect immediately. Never logs the token.
 */
export async function resolveMcpAuth(header, config, fetchImpl = fetch) {
    const scope = resolveApiKey(header, config);
    if (scope) return { scope, accountId: undefined };
    if (typeof header !== "string") return undefined;
    const match = /^Bearer ([^\s]+)$/i.exec(header);
    if (!match?.[1].startsWith("dvx_mcp_")) return undefined;
    let response;
    try {
        response = await fetchImpl(config.linkVerifyUrl, {
            headers: { Authorization: `Bearer ${match[1]}` },
            signal: AbortSignal.timeout(5000),
        });
    } catch {
        return undefined;
    }
    if (!response.ok) return undefined;
    const data = await response.json().catch(() => undefined);
    if (!data?.accountId || (data.scope !== "read" && data.scope !== "write")) return undefined;
    return { scope: data.scope, accountId: String(data.accountId) };
}

export function secureEqual(left, right) {
    if (typeof left !== "string" || typeof right !== "string") return false;
    const leftHash = createHash("sha256").update(left).digest();
    const rightHash = createHash("sha256").update(right).digest();
    return timingSafeEqual(leftHash, rightHash);
}

function isLocalhost(hostname) {
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}
