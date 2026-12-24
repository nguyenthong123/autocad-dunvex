// TASK-46: pull agent ops for the open document and apply them once.
import { type IApplication, PubSub } from "@chili3d/core";

let started = false;

export interface AgentOpsSyncState {
    status: string;
    documentId?: string;
    cursor?: number;
    lastSyncAt?: string;
}

const syncState: AgentOpsSyncState = { status: "chưa kiểm tra" };

/** TASK-49 presence: what the MCP relay may tell the agent about sync. */
export function getAgentOpsSyncState(): AgentOpsSyncState {
    return { ...syncState };
}

export function startAgentOpsSync(app: IApplication): void {
    if (started || typeof document === "undefined") return;
    started = true;
    const badge = document.createElement("div");
    badge.id = "dunvex-agent-sync";
    badge.setAttribute("role", "status");
    // TASK-52: sit above the 24px statusbar/Command row (12px gap) and use the
    // theme panel/foreground tokens — --text-color does not exist, so its dark
    // fallback was unreadable on the dark background.
    badge.style.cssText =
        "position:fixed;left:12px;bottom:36px;z-index:9999;box-sizing:border-box;padding:7px 11px;border-radius:999px;background:var(--panel-background-color,#fff);color:var(--foreground-color,#222);border:1px solid var(--border-color,#ccc);box-shadow:0 4px 16px rgba(0,0,0,.18);font:500 12px/1.4 system-ui;max-width:min(calc(100vw - 24px),420px);overflow-wrap:anywhere;pointer-events:none;display:none";
    document.body.append(badge);
    let running = false;
    // TASK-53: one claim identity per tab, so two tabs/profiles opening the
    // same document cannot apply the same pending op at the same time.
    const clientId =
        globalThis.crypto?.randomUUID?.() ?? `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const show = (text: string) => {
        badge.textContent = text;
        badge.style.display = "block";
        syncState.status = text.replace(/^Đồng bộ agent: /, "");
    };

    const sync = async () => {
        if (running) return;
        const doc = app.activeView?.document;
        const token = localStorage.getItem("dunvex_auth_token");
        if (!doc) {
            badge.style.display = "none";
            return;
        }
        if (!token) {
            show("Đồng bộ agent: chưa đăng nhập");
            return;
        }
        running = true;
        try {
            const user = JSON.parse(localStorage.getItem("dunvex_auth_user") ?? "{}");
            const key = `dunvex_agent_ops_cursor:${user.id ?? "user"}:${doc.id}`;
            const cursor = Number(localStorage.getItem(key) ?? "0") || 0;
            syncState.documentId = doc.id;
            syncState.cursor = cursor;
            const storage = await import("@chili3d/storage");
            // Server watermark wins over a fresh profile's local cursor=0:
            // pull returns only ops after max(local, appliedSeq).
            const pulled = await storage.pullAllAgentOps(doc.id, cursor, { token, limit: 100, clientId });
            const ops = pulled.ops;
            syncState.lastSyncAt = new Date().toISOString();
            if (!pulled.claimed && cursor > (pulled.appliedSeq ?? 0)) {
                // This profile applied+saved up to `cursor` earlier but an
                // ack was lost; heal the server watermark before applying.
                await storage.ackAgentOp(doc.id, cursor, { token, clientId });
            }
            if (!ops.length) {
                syncState.cursor = Math.max(cursor, pulled.appliedSeq ?? 0);
                show("Đồng bộ agent: đã cập nhật");
                return;
            }
            show(`Đồng bộ agent: đang áp ${ops.length} thao tác…`);
            const ai = await import("@chili3d/ai");
            let message = "";
            await storage.applyAgentOpsSequentially(
                ops,
                async (op) => {
                    message = await ai.applyAgentOp(doc, op.op as never, op.id);
                    await doc.save();
                },
                async (next) => {
                    try {
                        // Ack only after apply + doc.save() above succeeded.
                        await storage.ackAgentOp(doc.id, next, { token, clientId });
                    } finally {
                        // Keep the local cursor even if the ack was lost, so
                        // this profile never reapplies; the heal-ack on the
                        // next pull repairs the server watermark.
                        localStorage.setItem(key, String(next));
                        syncState.cursor = next;
                    }
                },
            );
            show(`${message || "Đồng bộ agent: đã cập nhật"} · đã lưu`);
        } catch (error) {
            show(`Đồng bộ agent lỗi: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            running = false;
        }
    };
    PubSub.default.sub("activeViewChanged", () => void sync());
    PubSub.default.sub("authChanged", () => void sync());
    window.addEventListener("online", () => void sync());
    window.addEventListener("focus", () => void sync());
    setInterval(() => void sync(), 5000);
    void sync();
}
