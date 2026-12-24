// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { PubSub } from "@chili3d/core";
import { afterEach, beforeEach, describe, expect, rs, test } from "@rstest/core";
import { Home } from "../src/home/home";

rs.mock("../src/home/home.module.css", () => ({
    root: "home-root",
    actions: "home-actions",
    actionButton: "home-action-btn",
    actionButtonIcon: "home-action-icon",
    actionButtonName: "home-action-name",
    container: "home-container",
    content: "home-content",
    settings: "home-settings",
    subContent: "home-sub-content",
    videoItem: "home-video-item",
    videoItemImg: "home-video-img",
    videoItemRight: "home-video-right",
    videoItemTitle: "home-video-title",
    videoItemDate: "home-video-date",
    recentItem: "home-recent-item",
    recentItemImg: "home-recent-img",
    recentItemRight: "home-recent-right",
    recentItemTitle: "home-recent-title",
    recentItemDate: "home-recent-date",
    deleteButton: "home-delete-btn",
    right: "home-right",
    page: "home-page",
    header: "home-header",
    welcome: "home-welcome",
    subtitle: "home-subtitle",
    contentRow: "home-content-row",
    recentColumn: "home-recent-column",
    sectionTitle: "home-section-title",
    empty: "home-empty",
    documents: "home-documents",
    document: "home-document",
    img: "home-img",
    description: "home-description",
    title: "home-title",
    date: "home-date",
    delete: "home-delete",
    authButton: "home-auth-btn",
    userMenu: "home-user-menu",
    userName: "home-user-name",
    logoutBtn: "home-logout-btn",
}));

describe("Home — Multi-document switching (TASK-17)", () => {
    let mockApp: any;
    let home: Home;
    let pubCalls: Array<{ channel: string; data?: any }>;

    beforeEach(() => {
        pubCalls = [];
        rs.spyOn(PubSub.default, "pub").mockImplementation(((channel: any, ...args: any[]) => {
            pubCalls.push({ channel, data: args[0] });
            if (channel === "showPermanent" && typeof args[0] === "function") {
                args[0]();
            }
        }) as any);

        const docA: any = { id: "doc-A", name: "Dự án A" };
        const docB: any = { id: "doc-B", name: "Dự án B" };

        const viewA: any = {
            document: docA,
            width: 100,
            height: 100,
            resize: rs.fn(),
            update: rs.fn(),
            cameraController: {
                fitContent: rs.fn(),
            },
        };

        const viewB: any = {
            document: docB,
            width: 100,
            height: 100,
            resize: rs.fn(),
            update: rs.fn(),
            cameraController: {
                fitContent: rs.fn(),
            },
        };

        docA.application = { activeView: viewA };
        docB.application = { activeView: viewB };

        mockApp = {
            documents: new Set([docA, docB]),
            views: [viewA, viewB],
            activeView: viewB, // currently at Doc B
            storage: {
                get: rs.fn().mockResolvedValue([]),
                delete: rs.fn().mockResolvedValue(undefined),
            },
            openDocument: rs.fn().mockImplementation(async (id: string) => {
                const doc = { id, name: `Doc ${id}`, application: {} as any };
                const view = {
                    document: doc,
                    width: 100,
                    height: 100,
                    resize: rs.fn(),
                    update: rs.fn(),
                    cameraController: { fitContent: rs.fn() },
                };
                doc.application.activeView = view;
                mockApp.documents.add(doc);
                mockApp.views.push(view);
                mockApp.activeView = view;
                return doc;
            }),
        };

        home = new Home(mockApp);
    });

    afterEach(() => {
        rs.restoreAllMocks();
    });

    test("handleDocumentClick switches activeView to target document when already open", () => {
        const item = { id: "doc-A", name: "Dự án A", date: Date.now() };
        (home as any).handleDocumentClick(item);

        // Must switch activeView to viewA, NOT stay on viewB!
        expect(mockApp.activeView.document.id).toBe("doc-A");
        expect(pubCalls.some((c) => c.channel === "displayHome" && c.data === false)).toBe(true);
    });

    test("handleDocumentClick opens new document and switches activeView when not yet open", async () => {
        const item = { id: "doc-C", name: "Dự án C", date: Date.now() };
        (home as any).handleDocumentClick(item);

        expect(pubCalls.some((c) => c.channel === "showPermanent")).toBe(true);
        expect(mockApp.openDocument).toHaveBeenCalledWith("doc-C");
        expect(mockApp.activeView.document.id).toBe("doc-C");
    });

    test("loadRecentDocuments renders saved drawings newest first, deduped, plus open ones", async () => {
        mockApp.storage.page = rs.fn().mockResolvedValue([
            { id: "doc-old", name: "Bản cũ", date: 1000 },
            { id: "doc-new", name: "Bản mới", date: 3000 },
            { id: "doc-new", name: "Bản mới (trùng cũ)", date: 2000 },
        ]);
        const body = document.createElement("div");
        await (home as any).loadRecentDocuments(body);

        expect(mockApp.storage.page).toHaveBeenCalledWith("chili3d-db", "recents", 0);
        const titles = [...body.querySelectorAll(".home-title")].map((x) => x.textContent);
        // Open documents doc-A/doc-B have no recents entry yet but must show;
        // saved ones follow newest-first and the duplicate id appears once.
        expect(titles).toContain("Dự án A");
        expect(titles).toContain("Dự án B");
        expect(titles.indexOf("Bản mới")).toBeLessThan(titles.indexOf("Bản cũ"));
        expect(titles.filter((t) => t?.startsWith("Bản mới"))).toHaveLength(1);
        expect(body.querySelector(".home-empty")).toBeNull();
    });

    test("loadRecentDocuments pages until a short page so nothing is cut", async () => {
        mockApp.documents = new Set();
        const firstPage = Array.from({ length: 20 }, (_, i) => ({
            id: `doc-${i}`,
            name: `Bản ${i}`,
            date: 1000 + i,
        }));
        mockApp.storage.page = rs
            .fn()
            .mockResolvedValueOnce(firstPage)
            .mockResolvedValueOnce([{ id: "doc-last", name: "Bản cuối", date: 9999 }]);
        const body = document.createElement("div");
        await (home as any).loadRecentDocuments(body);

        expect(mockApp.storage.page).toHaveBeenCalledTimes(2);
        const titles = [...body.querySelectorAll(".home-title")].map((x) => x.textContent);
        expect(titles).toHaveLength(21);
        expect(titles[0]).toBe("Bản cuối");
    });

    test("loadRecentDocuments shows the empty state when nothing is saved or open", async () => {
        mockApp.documents = new Set();
        mockApp.storage.page = rs.fn().mockResolvedValue([]);
        const body = document.createElement("div");
        await (home as any).loadRecentDocuments(body);

        expect(body.querySelector(".home-empty")).not.toBeNull();
        expect(body.querySelector(".home-documents")).toBeNull();
    });
});
