// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { type I18nKeys, type IApplication, Localize, ObservableCollection, PubSub } from "@chili3d/core";
import { a, button, collection, div, label, span, svg } from "@chili3d/element";
import {
    ensureAuthSession,
    getAuthUser,
    logout,
    showAuthDialog,
    wireAuthSessionInvalidHandler,
} from "../auth/authDialog";
import { showProfileDialog } from "../auth/profileDialog";
import style from "./home.module.css";
import { LanguageSelector } from "./languageSelector";
import { Navigation3DSelector } from "./navigation3DSelector";
import { OrbitModeSelector } from "./orbitModeSelector";
import { ThemeSelector } from "./themeSelector";

interface ApplicationCommand {
    display: I18nKeys;
    icon: string;
    onclick: () => void;
}

const applicationCommands = new ObservableCollection<ApplicationCommand>(
    {
        display: "command.doc.new",
        icon: "icon-plus",
        onclick: () => PubSub.default.pub("executeCommand", "doc.new"),
    },
    {
        display: "command.doc.open",
        icon: "icon-folder",
        onclick: () => PubSub.default.pub("executeCommand", "doc.open"),
    },
);

export class Home extends HTMLElement {
    constructor(readonly app: IApplication) {
        super();
        this.className = style.root;
    }

    async render() {
        wireAuthSessionInvalidHandler();
        await ensureAuthSession();
        this.append(this.leftSection(), this.rightSection());
        this.app.mainWindow?.appendChild(this);
    }

    private accountSection() {
        const container = div({ className: style.accountSection ?? "accountSection" });
        const update = () => {
            container.innerHTML = "";
            const user = getAuthUser();
            if (user) {
                const userBadge = div(
                    { className: style.userBadge ?? "userBadge" },
                    div(
                        { className: style.userInfo ?? "userInfo" },
                        span({
                            className: style.userName ?? "userName",
                            textContent: `👤 ${user.storeName || user.username}`,
                        }),
                        span({
                            className: style.userSub ?? "userSub",
                            textContent: `${user.username} · id ${user.id.slice(0, 8)}…`,
                        }),
                    ),
                    button(
                        {
                            className: style.profileBtn ?? "profileBtn",
                            onclick: () => showProfileDialog(),
                        },
                        span({ textContent: "Trang cá nhân" }),
                    ),
                    button(
                        {
                            className: style.logoutBtn ?? "logoutBtn",
                            onclick: () => logout(),
                        },
                        span({ textContent: "Đăng xuất" }),
                    ),
                );
                container.append(userBadge);
            } else {
                const loginBtn = button(
                    {
                        className: style.authButton ?? "authButton",
                        onclick: () => showAuthDialog(),
                    },
                    span({ textContent: "👤 Đăng nhập / Đăng ký" }),
                );
                container.append(loginBtn);
            }
        };

        update();
        PubSub.default.sub("authChanged", () => update());
        return container;
    }

    private leftSection() {
        return div(
            { className: style.left },
            div(
                { className: style.top },
                this.logoSection(),
                this.accountSection(),
                this.applicationCommands(),
                this.currentDocument(),
            ),

            this.settings(),
            this.links(),
        );
    }

    private logoSection() {
        return div(
            { className: style.logo },
            span({ className: style.logoMark, textContent: "DV" }),
            div(
                { className: style.logoText },
                span({ className: style.wordmark, textContent: "DUNVEX CAD" }),
                span({ className: style.version, textContent: `v${__APP_VERSION__}` }),
            ),
        );
    }

    private applicationCommands() {
        return collection({
            className: style.buttons,
            sources: applicationCommands,
            template: (item) =>
                button(
                    {
                        className: style.button,
                        onclick: item.onclick,
                    },
                    svg({ icon: item.icon }),
                    span({ textContent: new Localize(item.display) }),
                ),
        });
    }

    private currentDocument() {
        return this.app.activeView?.document
            ? button(
                  {
                      className: `${style.button} ${style.back}`,
                      onclick: () => {
                          PubSub.default.pub("displayHome", false);
                      },
                  },
                  svg({ icon: "icon-back" }),
                  span({ textContent: new Localize("common.back") }),
              )
            : "";
    }

    private settings() {
        return div(
            { className: style.settingsPanel },
            div(
                { className: style.settingItem },
                span({
                    className: style.settingLabel,
                    textContent: new Localize("common.language"),
                }),
                div({ className: style.settingControl }, LanguageSelector({})),
            ),
            div(
                { className: style.settingItem },
                span({
                    className: style.settingLabel,
                    textContent: new Localize("common.theme"),
                }),
                div({ className: style.settingControl }, ThemeSelector({})),
            ),
            div(
                { className: style.settingItem },
                span({
                    className: style.settingLabel,
                    textContent: new Localize("common.3DNavigation"),
                }),
                div({ className: style.settingControl }, Navigation3DSelector({})),
            ),
            div(
                { className: style.settingItem },
                span({
                    className: style.settingLabel,
                    textContent: new Localize("common.orbitMode"),
                }),
                div({ className: `${style.settingControl} ${style.wideControl}` }, OrbitModeSelector({})),
            ),
        );
    }

    private links() {
        return div(
            { className: style.socialPanel },
            a(
                {
                    className: style.socialItem,
                    href: "https://github.com/xiangechen/chili3d",
                    target: "_blank",
                    rel: "noopener noreferrer",
                },
                svg({ icon: "icon-github" }),
                label({ textContent: "GitHub" }),
            ),
            button(
                {
                    className: style.socialItem,
                    onclick: () => {
                        PubSub.default.pub("executeCommand", "wechat.group");
                    },
                },
                svg({
                    icon: "icon-wechatGroup",
                }),
                label({ textContent: new Localize("command.wechat.group") }),
            ),
        );
    }

    private rightSection() {
        return div(
            { className: style.right },
            div(
                { className: style.page },
                div(
                    { className: style.header },
                    div({ className: style.welcome, textContent: new Localize("home.welcome") }),
                    div({ className: style.subtitle, textContent: new Localize("home.welcome.subtitle") }),
                ),
            ),
        );
    }
}

customElements.define("chili-home", Home);
