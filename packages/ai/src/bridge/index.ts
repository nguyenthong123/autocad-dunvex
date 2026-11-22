// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

/**
 * The page half of the bridge: `?bridge=<port>` connects to a local process, while
 * `?bridge=remote` connects to the authenticated MCP relay. The host is built here rather than
 * looked up on a global — this module ships with the tools it serves, so there is nothing to miss
 * at runtime.
 *
 * Nothing is opened and nothing is loaded without the parameter: an ordinary visit never pays
 * for an agent feature. The connection is outbound because a tab cannot listen; the local process
 * is the server and the page is the client.
 */

import { type BridgeStatus, PubSub } from "@chili3d/core";
import { createToolHost } from "../tools/host";

export const DEFAULT_BRIDGE_PORT = 17373;
export type BridgeTarget = number | "remote";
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

/** The port `?bridge` names, or undefined when the page was not asked to connect at all. */
export function bridgePortFromUrl(search: string): BridgeTarget | undefined {
    const raw = new URLSearchParams(search).get("bridge");
    if (raw === null) return undefined;
    if (raw === "remote") return "remote";
    if (raw === "") return DEFAULT_BRIDGE_PORT;
    // Digits only, untrimmed: `Number` alone would take `0x10` and `1e3`, and `+17373` arrives
    // as " 17373" because a `+` in a query decodes to a space — all of them typos, not a port.
    if (!/^\d+$/.test(raw)) return undefined;
    const port = Number(raw);
    return port > 0 && port <= 65535 ? port : undefined;
}

/** Start the client; the returned function stops it. */
export function connectBridge(target: BridgeTarget): () => void {
    const client = new BridgeClient(target);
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

    constructor(private readonly target: BridgeTarget) {}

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
        PubSub.default.remove("authChanged", this.authChanged);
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
