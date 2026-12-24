// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    Constants,
    I18n,
    type I18nKeys,
    type IApplication,
    Localize,
    Logger,
    ObservableCollection,
    PubSub,
} from "@chili3d/core";
import { a, button, collection, div, img, label, span, svg } from "@chili3d/element";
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

interface RecentDocument {
    id: string;
    name: string;
    date: number;
    image?: string;
}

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
                div({ className: style.contentRow }, this.recentDocumentsSection()),
            ),
        );
    }

    private _recentsLoadSeq = 0;

    private recentDocumentsSection() {
        const body = div({});
        const load = () => {
            this.loadRecentDocuments(body).catch((error) => {
                Logger.warn(`home: recent documents could not be loaded: ${String(error)}`);
            });
        };
        load();
        // The list is account-scoped in storage, so an account switch while
        // Home is open must reload it instead of showing the old account's.
        PubSub.default.sub("authChanged", load);
        return div(
            { className: style.recentColumn },
            div({ className: style.sectionTitle, textContent: new Localize("home.recent") }),
            body,
        );
    }

    private async loadRecentDocuments(body: HTMLElement) {
        const seq = ++this._recentsLoadSeq;
        const byId = new Map<string, RecentDocument>();
        try {
            // page() returns 20 at a time; keep going so no saved drawing is
            // silently cut from Home.
            for (let page = 0; ; page++) {
                const items = await this.app.storage.page(Constants.DBName, Constants.RecentTable, page);
                for (const item of items ?? []) {
                    if (typeof item?.id !== "string" || item.id === "") continue;
                    const recent: RecentDocument = {
                        id: item.id,
                        name: typeof item.name === "string" && item.name !== "" ? item.name : item.id,
                        date: typeof item.date === "number" ? item.date : 0,
                        image: typeof item.image === "string" ? item.image : undefined,
                    };
                    const existing = byId.get(recent.id);
                    if (!existing || recent.date >= existing.date) byId.set(recent.id, recent);
                }
                if (!items || items.length < 20) break;
            }
        } catch (error) {
            Logger.warn(`home: recent documents page failed: ${String(error)}`);
        }
        // A drawing that is open right now must be reachable from Home even
        // if its recents entry failed to write during save.
        for (const document of this.app.documents ?? []) {
            if (!byId.has(document.id)) {
                byId.set(document.id, { id: document.id, name: document.name, date: Date.now() });
            }
        }
        if (seq !== this._recentsLoadSeq) return;
        const recents = [...byId.values()].sort((x, y) => y.date - x.date);
        body.innerHTML = "";
        if (recents.length === 0) {
            body.append(div({ className: style.empty, textContent: new Localize("home.recent.empty") }));
            return;
        }
        body.append(
            div(
                { className: style.documents },
                ...recents.map((item) => this.recentDocumentCard(item, body)),
            ),
        );
    }

    private recentDocumentCard(item: RecentDocument, body: HTMLElement) {
        const dateText =
            item.date > 0
                ? new Date(item.date).toLocaleDateString("vi-VN", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                  })
                : "";
        return div(
            {
                className: style.document,
                title: item.name,
                onclick: () => this.handleDocumentClick(item),
            },
            item.image
                ? img({ className: style.img, src: item.image, alt: item.name })
                : div({ className: style.img }),
            div(
                { className: style.description },
                span({ className: style.title, textContent: item.name }),
                span({ className: style.date, textContent: dateText }),
            ),
            svg({
                icon: "icon-delete",
                className: style.delete,
                title: "Xoá bản vẽ",
                onclick: (event: PointerEvent) => {
                    event.stopPropagation();
                    this.deleteRecentDocument(item, body).catch((error) => {
                        Logger.warn(`home: delete document failed: ${String(error)}`);
                    });
                },
            }),
        );
    }

    private async deleteRecentDocument(item: RecentDocument, body: HTMLElement) {
        if (!window.confirm(`Xoá bản vẽ "${item.name}"?`)) return;
        await this.app.storage.delete(Constants.DBName, Constants.RecentTable, item.id);
        await this.app.storage.delete(Constants.DBName, Constants.DocumentTable, item.id);
        await this.loadRecentDocuments(body);
    }

    private handleDocumentClick(item: RecentDocument) {
        const view = this.app.views.find((v) => v.document.id === item.id);
        if (view) {
            this.app.activeView = view;
            PubSub.default.pub("displayHome", false);
            return;
        }
        PubSub.default.pub(
            "showPermanent",
            async () => {
                const document = await this.app.openDocument(item.id);
                if (document) {
                    PubSub.default.pub("displayHome", false);
                }
            },
            "toast.excuting{0}",
            I18n.translate("command.doc.open"),
        );
    }
}

customElements.define("chili-home", Home);
