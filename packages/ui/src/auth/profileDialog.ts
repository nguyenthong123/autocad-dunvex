// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.
// Personal page (TASK-45): account info, change password, MCP agent links.
// TASK-49: a new link can be copied again after reload. The token is kept
// encrypted server-side, never appears in the list, and copy writes it
// straight to the clipboard without rendering it.
import { getAuthToken, getAuthUser } from "./authDialog";
import style from "./profileDialog.module.css";

interface ProfileUser {
    id: string;
    username: string;
    storeName: string;
    status?: string;
    createdAt?: string;
    lastLoginAt?: string;
}

interface McpLink {
    id: string;
    name: string;
    scope: string;
    createdAt: string;
    expiresAt: string;
    lastUsedAt?: string;
    revoked: boolean;
    copyable?: boolean;
    token?: string;
}

export function validatePasswordChange(current: string, next: string, confirm: string): string | null {
    if (!current) return "Nhập mật khẩu hiện tại";
    if (next.length < 6) return "Mật khẩu mới tối thiểu 6 ký tự";
    if (next === current) return "Mật khẩu mới phải khác mật khẩu hiện tại";
    if (next !== confirm) return "Nhập lại mật khẩu mới chưa khớp";
    return null;
}

export function mcpConfigText(origin: string, token: string): string {
    return `MCP URL: ${origin}/mcp\nAuthorization: Bearer ${token}`;
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = getAuthToken();
    const response = await fetch(path, {
        ...init,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(init.headers ?? {}),
        },
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
    if (!response.ok) throw new Error(data.error || "Thao tác thất bại, vui lòng thử lại");
    return data;
}

function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string,
    text?: string,
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function field(label: string, input: HTMLInputElement | HTMLSelectElement): HTMLLabelElement {
    const wrap = el("label", style.field);
    wrap.append(el("span", "", label), input);
    return wrap;
}

function formatDate(value?: string): string {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("vi-VN");
}

export function showProfileDialog(): void {
    document.getElementById("dunvex-profile-dialog")?.remove();
    const overlay = el("div", style.overlay);
    overlay.id = "dunvex-profile-dialog";
    const modal = el("div", style.modal);
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-label", "Trang cá nhân");

    const header = el("div", style.header);
    const close = el("button", style.close, "×");
    close.setAttribute("aria-label", "Đóng");
    close.onclick = () => overlay.remove();
    header.append(el("div", style.title, "Trang cá nhân"), close);
    modal.append(header);

    // --- Account info ---
    const infoSection = el("section", style.section);
    infoSection.append(el("div", style.sectionTitle, "Thông tin tài khoản"));
    const info = el("dl", style.info);
    const cached = getAuthUser();
    const renderInfo = (user: ProfileUser) => {
        info.replaceChildren();
        const rows: [string, string][] = [
            ["Tên đơn vị", user.storeName || "—"],
            ["Tên đăng nhập", user.username],
            ["Mã tài khoản", user.id],
            ["Trạng thái", user.status === "ACTIVE" || !user.status ? "Đang hoạt động" : user.status],
            ["Ngày tạo", formatDate(user.createdAt)],
            ["Đăng nhập gần nhất", formatDate(user.lastLoginAt)],
        ];
        for (const [label, value] of rows) info.append(el("dt", "", label), el("dd", "", value));
    };
    if (cached) renderInfo(cached);
    infoSection.append(info);
    modal.append(infoSection);
    api<{ user: ProfileUser }>("/api/profile")
        .then((data) => renderInfo(data.user))
        .catch((error: Error) => {
            infoSection.append(el("div", `${style.message} ${style.error}`, error.message));
        });

    // --- Change password ---
    const passwordSection = el("section", style.section);
    passwordSection.append(el("div", style.sectionTitle, "Đổi mật khẩu"));
    const currentInput = el("input", style.input);
    currentInput.type = "password";
    currentInput.autocomplete = "current-password";
    const nextInput = el("input", style.input);
    nextInput.type = "password";
    nextInput.autocomplete = "new-password";
    nextInput.placeholder = "Tối thiểu 6 ký tự";
    const confirmInput = el("input", style.input);
    confirmInput.type = "password";
    confirmInput.autocomplete = "new-password";
    const passwordMessage = el("div", style.message);
    const passwordButton = el("button", style.primary, "Đổi mật khẩu");
    passwordButton.onclick = async () => {
        const invalid = validatePasswordChange(currentInput.value, nextInput.value, confirmInput.value);
        if (invalid) {
            passwordMessage.className = `${style.message} ${style.error}`;
            passwordMessage.textContent = invalid;
            return;
        }
        passwordButton.disabled = true;
        passwordMessage.textContent = "";
        try {
            await api("/api/auth/change-password", {
                method: "POST",
                body: JSON.stringify({ currentPassword: currentInput.value, newPassword: nextInput.value }),
            });
            currentInput.value = "";
            nextInput.value = "";
            confirmInput.value = "";
            passwordMessage.className = `${style.message} ${style.success}`;
            passwordMessage.textContent = "Đã đổi mật khẩu. Các phiên đăng nhập khác đã bị đăng xuất.";
        } catch (error) {
            passwordMessage.className = `${style.message} ${style.error}`;
            passwordMessage.textContent = error instanceof Error ? error.message : "Đổi mật khẩu thất bại";
        } finally {
            passwordButton.disabled = false;
        }
    };
    passwordSection.append(
        field("Mật khẩu hiện tại", currentInput),
        field("Mật khẩu mới", nextInput),
        field("Nhập lại mật khẩu mới", confirmInput),
        passwordButton,
        passwordMessage,
    );
    modal.append(passwordSection);

    // --- MCP links ---
    const mcpSection = el("section", style.section);
    mcpSection.append(el("div", style.sectionTitle, "Link MCP cho agent ngoài"));
    mcpSection.append(
        el(
            "div",
            style.muted,
            "Agent dùng link này điều khiển đúng tab CAD đang đăng nhập tài khoản của bạn. Chỉ cần mở bản vẽ, tab tự nối agent. Link tạo mới bấm Sao chép lại được sau khi tải lại trang; token không hiện trong danh sách.",
        ),
    );
    const nameInput = el("input", style.input);
    nameInput.placeholder = "Ví dụ: Muse của tôi";
    const scopeSelect = el("select", style.select);
    for (const [value, label] of [
        ["write", "Đọc + ghi (vẽ/sửa)"],
        ["read", "Chỉ đọc"],
    ]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        scopeSelect.append(option);
    }
    const createButton = el("button", style.primary, "Tạo link");
    const createRow = el("div", style.row);
    createRow.append(field("Tên link", nameInput), field("Quyền", scopeSelect), createButton);
    const mcpMessage = el("div", style.message);
    const onceBox = el("div", "");
    const linkList = el("div", style.linkList);
    mcpSection.append(createRow, mcpMessage, onceBox, linkList);
    modal.append(mcpSection);

    const renderLinks = (links: McpLink[]) => {
        linkList.replaceChildren();
        if (links.length === 0) {
            linkList.append(el("div", style.muted, "Chưa có link MCP nào."));
            return;
        }
        for (const link of links) {
            const item = el("div", `${style.linkItem}${link.revoked ? ` ${style.revoked}` : ""}`);
            const meta = el("div", style.linkMeta);
            const title = el("div", "");
            title.append(
                el("strong", "", link.name),
                el(
                    "span",
                    style.badge,
                    link.revoked ? "Đã thu hồi" : link.scope === "read" ? "Chỉ đọc" : "Đọc + ghi",
                ),
            );
            meta.append(
                title,
                el(
                    "div",
                    style.muted,
                    `Tạo: ${formatDate(link.createdAt)} · Hết hạn: ${formatDate(link.expiresAt)}`,
                ),
                el("div", style.muted, `Dùng gần nhất: ${formatDate(link.lastUsedAt)}`),
            );
            if (!link.revoked && !link.copyable) {
                meta.append(
                    el(
                        "div",
                        style.muted,
                        "Link cũ chưa lưu bản copy — tạo link mới để copy lại sau reload.",
                    ),
                );
            }
            item.append(meta);
            if (!link.revoked && link.copyable) {
                const copyAgain = el("button", style.secondary, "Sao chép lại");
                copyAgain.onclick = async () => {
                    copyAgain.disabled = true;
                    try {
                        const data = await api<{ token: string }>(
                            `/api/mcp-links/${encodeURIComponent(link.id)}/copy`,
                            { method: "POST", body: "{}" },
                        );
                        await navigator.clipboard.writeText(
                            mcpConfigText(window.location.origin, data.token),
                        );
                        copyAgain.textContent = "Đã sao chép";
                        mcpMessage.className = `${style.message} ${style.success}`;
                        mcpMessage.textContent = `Đã sao chép link “${link.name}”.`;
                    } catch (error) {
                        mcpMessage.className = `${style.message} ${style.error}`;
                        mcpMessage.textContent =
                            error instanceof Error ? error.message : "Sao chép link thất bại";
                    } finally {
                        copyAgain.disabled = false;
                    }
                };
                item.append(copyAgain);
            }
            if (!link.revoked) {
                const revoke = el("button", style.danger, "Thu hồi");
                let armed = false;
                let disarm: ReturnType<typeof setTimeout> | undefined;
                revoke.onclick = async () => {
                    if (!armed) {
                        armed = true;
                        revoke.textContent = "Xác nhận thu hồi?";
                        mcpMessage.className = `${style.message} ${style.error}`;
                        mcpMessage.textContent = `Thu hồi link “${link.name}”? Agent dùng link này sẽ mất quyền ngay. Bấm Xác nhận thu hồi? để thu hồi.`;
                        disarm = setTimeout(() => {
                            armed = false;
                            revoke.textContent = "Thu hồi";
                        }, 10000);
                        return;
                    }
                    if (disarm) clearTimeout(disarm);
                    revoke.disabled = true;
                    try {
                        await api(`/api/mcp-links/${encodeURIComponent(link.id)}/revoke`, {
                            method: "POST",
                            body: "{}",
                        });
                        await loadLinks();
                        mcpMessage.className = `${style.message} ${style.success}`;
                        mcpMessage.textContent = `Đã thu hồi link “${link.name}”.`;
                    } catch (error) {
                        mcpMessage.className = `${style.message} ${style.error}`;
                        mcpMessage.textContent = error instanceof Error ? error.message : "Thu hồi thất bại";
                        revoke.disabled = false;
                        armed = false;
                        revoke.textContent = "Thu hồi";
                    }
                };
                item.append(revoke);
            }
            linkList.append(item);
        }
    };
    const loadLinks = async () => {
        const data = await api<{ links: McpLink[] }>("/api/mcp-links");
        renderLinks(data.links);
    };
    loadLinks().catch((error: Error) => {
        mcpMessage.className = `${style.message} ${style.error}`;
        mcpMessage.textContent = error.message;
    });

    createButton.onclick = async () => {
        createButton.disabled = true;
        mcpMessage.textContent = "";
        onceBox.replaceChildren();
        try {
            const data = await api<{ link: McpLink }>("/api/mcp-links", {
                method: "POST",
                body: JSON.stringify({
                    name: nameInput.value.trim(),
                    scope: scopeSelect.value,
                    expiresInDays: 90,
                }),
            });
            nameInput.value = "";
            if (data.link.token) {
                const box = el("div", style.once);
                box.append(el("div", style.sectionTitle, "Sao chép link MCP"));
                box.append(
                    el(
                        "div",
                        style.muted,
                        "Sau khi tải lại trang, bấm Sao chép lại ở danh sách link bên dưới.",
                    ),
                );
                const area = el("textarea", "");
                area.readOnly = true;
                area.value = mcpConfigText(window.location.origin, data.link.token);
                const copy = el("button", style.secondary, "Sao chép");
                copy.onclick = async () => {
                    area.select();
                    try {
                        await navigator.clipboard.writeText(area.value);
                        copy.textContent = "Đã sao chép";
                    } catch {
                        document.execCommand("copy");
                        copy.textContent = "Đã sao chép";
                    }
                };
                const done = el("button", style.secondary, "Đã cất, ẩn đi");
                done.onclick = () => onceBox.replaceChildren();
                const actions = el("div", style.row);
                actions.append(copy, done);
                box.append(area, actions);
                onceBox.append(box);
            }
            await loadLinks();
        } catch (error) {
            mcpMessage.className = `${style.message} ${style.error}`;
            mcpMessage.textContent = error instanceof Error ? error.message : "Tạo link thất bại";
        } finally {
            createButton.disabled = false;
        }
    };

    overlay.append(modal);
    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) overlay.remove();
    });
    document.body.append(overlay);
}
