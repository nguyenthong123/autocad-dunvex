// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

/**
 * The page half of the bridge (TASK-49): a signed-in tab connects to the
 * authenticated MCP relay by default — no `?bridge=remote` needed.
 * `?bridge=<port>` still connects to a local process and `?bridge=off`
 * opts out. The tab declares presence (open document + sync state) in the
 * hello and on every change/heartbeat so the agent can check it is talking
 * to the right drawing before it draws. The connection is outbound because
 * a tab cannot listen; the relay/local process is the server.
 */

import { type BridgeStatus, PubSub } from "@chili3d/core";
import { createToolHost } from "../tools/host";

export const DEFAULT_BRIDGE_PORT = 17373;
export type BridgeTarget = number | "remote";

export interface BridgePresence {
    document: { id: string; name: string } | null;
    openDocumentCount?: number;
    sync: {
        agentOpsStatus?: string;
        agentOpsCursor?: number;
        lastAgentSyncAt?: string;
        storageStatus?: string;
        pendingCount?: number;
    };
    tab: { visible: boolean; focused: boolean };
    updatedAt: string;
}

export type BridgePresenceProvider = () => Omit<BridgePresence, "tab" | "updatedAt">;
const PROTOCOL = 1;
const RETRY_DELAYS = [500, 1000, 2000, 4000, 8000];
/**
 * Close codes the bridge answers the same way again: 4002 when a local bridge replaces this page,
 * 4003 for a protocol mismatch or a missing hello. Retrying those turns two local tabs into a
 * replacement loop, so the client stops instead.
 */
const TERMINAL_CODES = new Set([4002, 4003]);

type ServerMessage = { type: "call"; id: string; name: string; args?: Record<string, unknown> };

/** A mixed-content block is thrown synchronously by the `WebSocket` constructor. */
function isSecurityError(error: unknown): boolean {
    return (
        typeof error === "object" && error !== null && (error as { name?: string }).name === "SecurityError"
    );
}

function titleOf(status: BridgeStatus, target: BridgeTarget, detail?: string): string {
    const destination = target === "remote" ? "the remote MCP relay" : `127.0.0.1:${target}`;
    switch (status) {
        case "connected":
            return target === "remote"
                ? `Connected to ${destination}; calls use the latest connected tab`
                : `Connected to the local bridge on ${destination}`;
        case "retrying":
            return target === "remote"
                ? `Reconnecting to ${destination}`
                : "Reconnecting to the local bridge";
        case "blocked":
            return "The browser blocked the local WebSocket (mixed content or a security policy).";
        case "replaced":
            return target === "remote"
                ? "Another tab connected; MCP calls use the latest connected tab."
                : "Another tab took over the bridge. Reload this page to take it back.";
        case "closed":
            // 4003 is also a version mismatch, which a reload does not fix.
            return `The bridge closed this session${detail ? `: ${detail}` : ""}. If it is a version mismatch, update the page or chili3d-mcp.`;
    }
}

/**
 * Bridge target from the URL. No parameter means the authenticated remote
 * relay (TASK-49 auto-connect); `off` opts out; an invalid value is
 * undefined so the caller can warn and still fall back to remote.
 */
export function bridgeTargetFromUrl(search: string): BridgeTarget | "off" | undefined {
    const raw = new URLSearchParams(search).get("bridge");
    if (raw === null || raw === "remote") return "remote";
    if (raw === "off") return "off";
    if (raw === "") return DEFAULT_BRIDGE_PORT;
    // Digits only, untrimmed: `Number` alone would take `0x10` and `1e3`, and `+17373` arrives
    // as " 17373" because a `+` in a query decodes to a space — all of them typos, not a port.
    if (!/^\d+$/.test(raw)) return undefined;
    const port = Number(raw);
    return port > 0 && port <= 65535 ? port : undefined;
}

/** Back-compat alias: `off`/invalid collapse to undefined. */
export function bridgePortFromUrl(search: string): BridgeTarget | undefined {
    const target = bridgeTargetFromUrl(search);
    return target === "off" ? undefined : target;
}

/** Start the client; the returned function stops it. */
export function connectBridge(target: BridgeTarget, presenceProvider?: BridgePresenceProvider): () => void {
    const client = new BridgeClient(target, presenceProvider);
    client.start();
    return () => client.stop();
}

class BridgeClient {
    private readonly host = createToolHost();
    private socket?: WebSocket;
    private retry?: ReturnType<typeof setTimeout>;
    private attempts = 0;
    private stopped = false;
    /**
     * The daemon already sends one call at a time; this keeps the page correct for any sender and
     * keeps a rejected `receive` from escaping as an unhandled rejection.
     */
    private queue: Promise<void> = Promise.resolve();
    private heartbeat?: ReturnType<typeof setInterval>;
    private storageSync: { status?: string; pendingCount?: number } = {};

    constructor(
        private readonly target: BridgeTarget,
        private readonly presenceProvider?: BridgePresenceProvider,
    ) {}

    private readonly presenceChanged = (): void => this.sendPresence();
    private readonly syncChanged = (status: string, pendingCount?: number): void => {
        this.storageSync = { status, pendingCount };
        this.sendPresence();
    };

    private readonly authChanged = (user: unknown): void => {
        if (this.target !== "remote" || this.stopped) return;
        clearTimeout(this.retry);
        const oldSocket = this.socket;
        this.socket = undefined;
        oldSocket?.close();
        if (user && this.readAuthToken()) {
            this.attempts = 0;
            this.setStatus("retrying");
            this.connect();
        } else {
            this.setStatus("closed", "Sign in to connect the remote MCP bridge.");
        }
    };

    start(): void {
        PubSub.default.sub("activeViewChanged", this.presenceChanged);
        PubSub.default.sub("syncStatusChanged", this.syncChanged);
        if (typeof document !== "undefined")
            document.addEventListener("visibilitychange", this.presenceChanged);
        if (typeof window !== "undefined") {
            window.addEventListener("focus", this.presenceChanged);
            window.addEventListener("blur", this.presenceChanged);
        }
        this.heartbeat = setInterval(() => this.sendPresence(), 5000);
        if (this.target === "remote") {
            PubSub.default.sub("authChanged", this.authChanged);
            if (!this.readAuthToken()) {
                this.setStatus("closed", "Sign in to connect the remote MCP bridge.");
                return;
            }
        }
        this.setStatus("retrying");
        this.connect();
    }

    stop(): void {
        this.stopped = true;
        clearTimeout(this.retry);
        clearInterval(this.heartbeat);
        PubSub.default.remove("authChanged", this.authChanged);
        PubSub.default.remove("activeViewChanged", this.presenceChanged);
        PubSub.default.remove("syncStatusChanged", this.syncChanged);
        if (typeof document !== "undefined")
            document.removeEventListener("visibilitychange", this.presenceChanged);
        if (typeof window !== "undefined") {
            window.removeEventListener("focus", this.presenceChanged);
            window.removeEventListener("blur", this.presenceChanged);
        }
        const socket = this.socket;
        this.socket = undefined;
        socket?.close();
        PubSub.default.pub("bridgeStatusChanged", undefined);
    }

    private connect(): void {
        if (this.stopped) return;
        let socket: WebSocket;
        try {
            socket = new WebSocket(this.connectionUrl());
        } catch (error) {
            // A page served over HTTPS gets a synchronous SecurityError when the browser refuses
            // an insecure WebSocket. Left uncaught, it would escape `AppBuilder.build()` and the
            // whole app would fail to start — a bridge that cannot connect must be only that.
            this.setStatus(isSecurityError(error) ? "blocked" : "retrying");
            this.retryLater();
            return;
        }
        this.socket = socket;
        socket.addEventListener("open", () => {
            this.attempts = 0;
            this.send({
                type: "hello",
                protocol: PROTOCOL,
                tools: this.host.list(),
                presence: this.currentPresence(),
                ...(this.target === "remote" ? { authToken: this.readAuthToken() } : {}),
            });
            this.setStatus("connected");
        });
        socket.addEventListener("message", (event) => {
            this.queue = this.queue.then(() => this.receive(String(event.data))).catch(() => undefined);
        });
        socket.addEventListener("close", (event) => {
            if (this.stopped || this.socket !== socket) return;
            if (TERMINAL_CODES.has(event.code)) {
                this.setStatus(event.code === 4002 ? "replaced" : "closed", event.reason);
                return;
            }
            this.setStatus("retrying");
            this.retryLater();
        });
    }

    private retryLater(): void {
        if (this.stopped) return;
        const delay = RETRY_DELAYS[Math.min(this.attempts, RETRY_DELAYS.length - 1)];
        this.attempts++;
        this.retry = setTimeout(() => this.connect(), delay);
    }

    private currentPresence(): BridgePresence {
        let provided: Omit<BridgePresence, "tab" | "updatedAt"> = { document: null, sync: {} };
        try {
            provided = this.presenceProvider?.() ?? provided;
        } catch {
            // Presence must never break the bridge connection itself.
        }
        return {
            document: provided.document ?? null,
            openDocumentCount: provided.openDocumentCount,
            sync: {
                ...provided.sync,
                storageStatus: provided.sync?.storageStatus ?? this.storageSync.status,
                pendingCount: provided.sync?.pendingCount ?? this.storageSync.pendingCount,
            },
            tab: {
                visible: typeof document === "undefined" ? true : document.visibilityState !== "hidden",
                focused: typeof document === "undefined" ? true : document.hasFocus(),
            },
            updatedAt: new Date().toISOString(),
        };
    }

    private sendPresence(): void {
        if (this.stopped || this.socket?.readyState !== WebSocket.OPEN) return;
        this.send({ type: "presence", presence: this.currentPresence() });
    }

    private async receive(raw: string): Promise<void> {
        let message: ServerMessage;
        try {
            message = JSON.parse(raw) as ServerMessage;
        } catch {
            return;
        }
        if (message.type !== "call") return;

        try {
            this.send({
                type: "result",
                id: message.id,
                ...(await this.host.call(message.name, message.args ?? {})),
            });
        } catch (error) {
            const content = error instanceof Error ? error.message : String(error);
            this.send({ type: "result", id: message.id, ok: false, content });
        }
    }

    private send(message: Record<string, unknown>): void {
        if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
    }

    private connectionUrl(): string {
        if (this.target !== "remote") return `ws://127.0.0.1:${this.target}/ws`;
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        return `${protocol}//${window.location.host}/mcp/ws`;
    }

    private readAuthToken(): string | undefined {
        try {
            return window.localStorage.getItem("dunvex_auth_token") || undefined;
        } catch {
            return undefined;
        }
    }

    private setStatus(status: BridgeStatus, detail?: string): void {
        if (this.stopped) return;
        PubSub.default.pub("bridgeStatusChanged", status, titleOf(status, this.target, detail));
    }
}
