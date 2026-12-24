// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { PubSub } from "@chili3d/core";
import { Toast } from "../toast/toast";
import style from "./authDialog.module.css";

export interface AuthUser {
    id: string;
    username: string;
    storeName: string;
    email?: string;
}

export function getAuthToken(): string | null {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return localStorage.getItem("dunvex_auth_token");
}

export function getAuthUser(): AuthUser | null {
    if (typeof window === "undefined" || !window.localStorage) return null;
    try {
        const raw = localStorage.getItem("dunvex_auth_user");
        if (raw) return JSON.parse(raw);
    } catch {}
    return null;
}

export function logout(options?: { silent?: boolean; reason?: "manual" | "expired" }): void {
    if (typeof window !== "undefined" && window.localStorage) {
        localStorage.removeItem("dunvex_auth_token");
        localStorage.removeItem("dunvex_auth_user");
    }
    PubSub.default.pub("authChanged", null);
    if (options?.silent) return;
    if (options?.reason === "expired") {
        Toast.info("toast.auth.sessionExpired");
        return;
    }
    Toast.info("error.default:{0}", "Đã đăng xuất tài khoản");
}

/**
 * Verify the stored JWT still maps to a real user on the server.
 * Stale username in localStorage without a valid token is the Mac↔Win
 * "same account, empty list" failure mode — clear it before home loads recents.
 */
function sessionMatches(
    sent: { userId: string | null; token: string | null },
    liveToken: string | null,
    liveUser: AuthUser | null,
): boolean {
    return sent.token === liveToken && sent.userId === (liveUser?.id ?? null);
}

export async function ensureAuthSession(): Promise<AuthUser | null> {
    const token = getAuthToken();
    const cached = getAuthUser();
    if (!token) {
        // Keep cached identity for offline IndexedDB scoping; do not pretend guest.
        return cached;
    }
    const sent = { userId: cached?.id ?? null, token };
    try {
        const response = await fetch("/api/auth/me", {
            headers: { Authorization: `Bearer ${token}` },
        });
        // Only confirmed auth failures clear the session — never 5xx / transient outages.
        if (response.status === 401 || response.status === 403) {
            if (sessionMatches(sent, getAuthToken(), getAuthUser())) {
                logout({ reason: "expired" });
                return null;
            }
            // Stale /auth/me of a previous account — keep the live session.
            return getAuthUser();
        }
        if (!response.ok) {
            return getAuthUser() ?? cached;
        }
        const data = await response.json();
        const user = data?.user as AuthUser | undefined;
        if (!user?.id) {
            if (sessionMatches(sent, getAuthToken(), getAuthUser())) {
                logout({ reason: "expired" });
                return null;
            }
            return getAuthUser();
        }
        // Only apply /me result if this tab is still the same session that sent it.
        if (!sessionMatches(sent, getAuthToken(), getAuthUser())) {
            return getAuthUser();
        }
        if (typeof window !== "undefined" && window.localStorage) {
            localStorage.setItem("dunvex_auth_user", JSON.stringify(user));
        }
        return user;
    } catch {
        // Network down: keep cached identity so offline local scoped saves still work.
        return getAuthUser() ?? cached;
    }
}

let authInvalidWired = false;

/** Subscribe once: storage 401 → clear fake "logged in" state (only if still that session). */
export function wireAuthSessionInvalidHandler(): void {
    if (authInvalidWired) return;
    authInvalidWired = true;
    PubSub.default.sub("authSessionInvalid", (_reason, sent) => {
        if (sent && !sessionMatches(sent, getAuthToken(), getAuthUser())) {
            return;
        }
        logout({ reason: "expired" });
    });
}

export function showAuthDialog(onSuccess?: (user: AuthUser) => void): void {
    document.getElementById("dunvex-auth-dialog")?.remove();
    type Mode = "login" | "register" | "forgot";
    let mode: Mode = "login";
    let step: "form" | "otp" = "form";
    let resendTimer: ReturnType<typeof setInterval> | undefined;

    const overlay = document.createElement("div");
    overlay.id = "dunvex-auth-dialog";
    overlay.className = style.overlay;
    const modal = document.createElement("div");
    modal.className = style.modal;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");

    const brand = document.createElement("div");
    brand.className = style.brand;
    brand.innerHTML = `<span class="${style.logoMark}">DV</span><span><strong>DUNVEX CAD</strong><small>Tài khoản của bạn</small></span>`;
    const closeBtn = document.createElement("button");
    closeBtn.className = style.closeButton;
    closeBtn.textContent = "×";
    closeBtn.setAttribute("aria-label", "Đóng");
    closeBtn.onclick = () => {
        clearInterval(resendTimer);
        overlay.remove();
    };
    const header = document.createElement("div");
    header.className = style.header;
    header.append(brand, closeBtn);

    const tabs = document.createElement("div");
    tabs.className = style.tabs;
    const tabBtn = (label: string, value: Mode) => {
        const b = document.createElement("button");
        b.textContent = label;
        b.onclick = () => {
            mode = value;
            step = "form";
            render();
        };
        tabs.append(b);
        return b;
    };
    const loginTab = tabBtn("Đăng nhập", "login");
    const registerTab = tabBtn("Đăng ký", "register");

    const form = document.createElement("form");
    form.className = style.form;
    form.noValidate = true;
    const makeField = (label: string, type: string, placeholder: string, autocomplete: AutoFill) => {
        const wrap = document.createElement("label");
        wrap.className = style.field;
        const span = document.createElement("span");
        span.className = style.label;
        span.textContent = label;
        const input = document.createElement("input");
        input.className = style.input;
        input.type = type;
        input.placeholder = placeholder;
        input.autocomplete = autocomplete;
        wrap.append(span, input);
        return { wrap, input };
    };
    const username = makeField("Tên đăng nhập", "text", "Nhập tên đăng nhập", "username");
    const email = makeField("Email nhận OTP", "email", "ban@congty.vn", "email");
    const store = makeField("Tên đơn vị / cửa hàng", "text", "Tên xưởng hoặc cửa hàng", "organization");
    const password = makeField("Mật khẩu", "password", "6–72 ký tự", "current-password");
    const confirm = makeField("Nhập lại mật khẩu", "password", "Nhập lại mật khẩu", "new-password");
    const otp = makeField("Mã OTP 6 số", "text", "••••••", "one-time-code");
    otp.input.inputMode = "numeric";
    otp.input.maxLength = 6;
    otp.input.className = `${style.input} ${style.otpInput}`;
    const hint = document.createElement("div");
    hint.className = style.hint;
    const errorMsg = document.createElement("div");
    errorMsg.className = style.error;
    errorMsg.setAttribute("role", "alert");
    const forgotBtn = document.createElement("button");
    forgotBtn.type = "button";
    forgotBtn.className = style.linkBtn;
    forgotBtn.textContent = "Quên mật khẩu?";
    forgotBtn.onclick = () => {
        mode = "forgot";
        step = "form";
        render();
    };
    const resendBtn = document.createElement("button");
    resendBtn.type = "button";
    resendBtn.className = style.linkBtn;
    resendBtn.textContent = "Gửi lại mã";
    const actions = document.createElement("div");
    actions.className = style.actions;
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = style.cancelBtn;
    cancelBtn.textContent = "Hủy";
    cancelBtn.onclick = () => closeBtn.click();
    const submitBtn = document.createElement("button");
    submitBtn.type = "submit";
    submitBtn.className = style.submitBtn;
    actions.append(cancelBtn, submitBtn);
    form.append(
        username.wrap,
        email.wrap,
        store.wrap,
        password.wrap,
        confirm.wrap,
        otp.wrap,
        hint,
        errorMsg,
        forgotBtn,
        resendBtn,
        actions,
    );
    modal.append(header, tabs, form);
    overlay.append(modal);
    overlay.addEventListener("mousedown", (e) => {
        if (e.target === overlay) closeBtn.click();
    });

    const errorText = (data: { code?: string; error?: string }) =>
        (
            ({
                INVALID_EMAIL: "Email chưa đúng định dạng",
                USERNAME_TAKEN: "Tên đăng nhập đã tồn tại",
                EMAIL_TAKEN: "Email đã được đăng ký",
                OTP_EXPIRED: "Mã OTP đã hết hạn, hãy gửi lại mã",
                INVALID_OTP: "Mã OTP chưa đúng",
                OTP_TOO_MANY_ATTEMPTS: "Sai quá 5 lần, hãy yêu cầu mã mới",
                RESEND_TOO_SOON: "Vừa gửi mã, chờ 60 giây rồi gửi lại",
                OTP_SEND_LIMIT: "Đã gửi quá 5 mã trong 1 giờ, thử lại sau",
                EMAIL_DELIVERY_FAILED: "Chưa gửi được email OTP, thử lại sau",
            }) as Record<string, string>
        )[data?.code ?? ""] ??
        data?.error ??
        "Thao tác thất bại, vui lòng thử lại";

    const post = async (path: string, body: unknown) => {
        const response = await fetch(path, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(errorText(data));
        return data;
    };
    const finish = (data: { token: string; user: AuthUser }, message: string) => {
        localStorage.setItem("dunvex_auth_token", data.token);
        localStorage.setItem("dunvex_auth_user", JSON.stringify(data.user));
        PubSub.default.pub("authChanged", data.user);
        Toast.info("error.default:{0}", message);
        closeBtn.click();
        onSuccess?.(data.user);
    };
    const startResendCountdown = () => {
        let left = 60;
        resendBtn.disabled = true;
        resendBtn.textContent = `Gửi lại mã sau ${left}s`;
        clearInterval(resendTimer);
        resendTimer = setInterval(() => {
            left--;
            if (left <= 0) {
                clearInterval(resendTimer);
                resendBtn.disabled = false;
                resendBtn.textContent = "Gửi lại mã";
            } else resendBtn.textContent = `Gửi lại mã sau ${left}s`;
        }, 1000);
    };
    resendBtn.onclick = async () => {
        errorMsg.textContent = "";
        try {
            await post(mode === "register" ? "/api/auth/register/resend-otp" : "/api/auth/forgot-password", {
                email: email.input.value.trim(),
            });
            hint.textContent = "Đã gửi mã mới. Mã có hiệu lực 5 phút.";
            startResendCountdown();
        } catch (e) {
            errorMsg.textContent = e instanceof Error ? e.message : String(e);
        }
    };

    function render() {
        loginTab.className = `${style.tab} ${mode === "login" ? style.activeTab : ""}`;
        registerTab.className = `${style.tab} ${mode === "register" ? style.activeTab : ""}`;
        const show = (f: { wrap: HTMLElement }, yes: boolean) => {
            f.wrap.style.display = yes ? "flex" : "none";
        };
        show(username, step === "form" && mode !== "forgot");
        show(email, mode !== "login");
        show(store, step === "form" && mode === "register");
        show(
            password,
            mode === "login" ||
                (step === "form" && mode === "register") ||
                (step === "otp" && mode === "forgot"),
        );
        show(confirm, (step === "form" && mode === "register") || (step === "otp" && mode === "forgot"));
        show(otp, step === "otp");
        password.input.autocomplete = mode === "login" ? "current-password" : "new-password";
        forgotBtn.style.display = mode === "login" && step === "form" ? "block" : "none";
        resendBtn.style.display = step === "otp" ? "block" : "none";
        hint.textContent =
            step === "otp"
                ? `Nhập mã 6 số đã gửi tới ${email.input.value.trim()}. Mã hết hạn sau 5 phút, sai tối đa 5 lần.`
                : mode === "register"
                  ? "Đăng ký cần xác nhận OTP qua email."
                  : mode === "forgot"
                    ? "Nhập email đã đăng ký để nhận mã đặt lại mật khẩu."
                    : "";
        submitBtn.textContent =
            step === "otp"
                ? mode === "register"
                    ? "Xác nhận đăng ký"
                    : "Đặt lại mật khẩu"
                : mode === "login"
                  ? "Đăng nhập"
                  : mode === "register"
                    ? "Gửi mã OTP"
                    : "Gửi mã đặt lại";
        errorMsg.textContent = "";
        (step === "otp" ? otp.input : mode === "forgot" ? email.input : username.input).focus();
    }

    form.onsubmit = async (e) => {
        e.preventDefault();
        errorMsg.textContent = "";
        const user = username.input.value.trim();
        const mail = email.input.value.trim();
        const pass = password.input.value;
        try {
            if (mode !== "login" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail))
                throw new Error("Email chưa đúng định dạng");
            if (step === "form" && mode !== "forgot" && user.length < 2)
                throw new Error("Tên đăng nhập phải có ít nhất 2 ký tự");
            if (
                (mode === "login" ||
                    (step === "form" && mode === "register") ||
                    (step === "otp" && mode === "forgot")) &&
                (pass.length < 6 || pass.length > 72)
            )
                throw new Error("Mật khẩu phải từ 6 đến 72 ký tự");
            if (confirm.wrap.style.display !== "none" && pass !== confirm.input.value)
                throw new Error("Mật khẩu nhập lại chưa khớp");
            if (step === "otp" && !/^\d{6}$/.test(otp.input.value.trim()))
                throw new Error("Mã OTP phải gồm 6 số");
            submitBtn.disabled = true;
            if (mode === "login") {
                finish(
                    await post("/api/auth/login", { username: user, password: pass }),
                    "Đăng nhập thành công",
                );
            } else if (mode === "register" && step === "form") {
                await post("/api/auth/register/request-otp", {
                    username: user,
                    email: mail,
                    password: pass,
                    storeName: store.input.value.trim() || user,
                });
                step = "otp";
                render();
                startResendCountdown();
            } else if (mode === "register") {
                finish(
                    await post("/api/auth/register/verify-otp", {
                        email: mail,
                        code: otp.input.value.trim(),
                    }),
                    "Đăng ký thành công",
                );
            } else if (mode === "forgot" && step === "form") {
                await post("/api/auth/forgot-password", { email: mail });
                step = "otp";
                render();
                startResendCountdown();
            } else {
                finish(
                    await post("/api/auth/reset-password", {
                        email: mail,
                        code: otp.input.value.trim(),
                        newPassword: pass,
                    }),
                    "Đã đặt lại mật khẩu",
                );
            }
        } catch (err) {
            errorMsg.textContent = err instanceof Error ? err.message : String(err);
        } finally {
            submitBtn.disabled = false;
        }
    };
    document.body.appendChild(overlay);
    render();
}
