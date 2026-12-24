// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Logger } from "@chili3d/core";
import { rs } from "@rstest/core";
import { IndexedDBStorage } from "../src/indexedDBStorage";
import { type OutboxItem, OutboxManager } from "../src/outbox";
import { installFakeIndexedDB } from "./fakeIndexedDB";

describe("OutboxManager", () => {
    let fake: ReturnType<typeof installFakeIndexedDB>;
    let originalIndexedDB: PropertyDescriptor | undefined;

    beforeAll(() => {
        rs.spyOn(Logger, "info").mockImplementation(() => {});
        rs.spyOn(Logger, "warn").mockImplementation(() => {});
        rs.spyOn(Logger, "error").mockImplementation(() => {});
    });

    afterAll(() => {
        rs.restoreAllMocks();
    });

    beforeEach(async () => {
        originalIndexedDB = Object.getOwnPropertyDescriptor(window, "indexedDB");
        fake = installFakeIndexedDB();
    });

    afterEach(() => {
        fake.reset();
        rs.unstubAllGlobals();
        if (originalIndexedDB) {
            Object.defineProperty(window, "indexedDB", originalIndexedDB);
        } else {
            delete (window as { indexedDB?: unknown }).indexedDB;
        }
    });

    const DB = "testDB";
    const TABLE = "documents";

    test("should enqueue item, write to _outbox, and dequeue on successful send", async () => {
        const fallback = new IndexedDBStorage();
        await fallback.createDBIfNeeded(DB, [TABLE, "_outbox"]);

        let sendCount = 0;
        const outbox = new OutboxManager({
            fallback,
            sendFn: async (_item: OutboxItem) => {
                sendCount++;
                return { ok: true, version: 1 };
            },
        });
        await outbox.init(DB);

        const item: OutboxItem = {
            id: outbox.makeKey(DB, TABLE, "doc-1"),
            database: DB,
            table: TABLE,
            recordId: "doc-1",
            scopedId: "doc-1",
            ownerUserId: null,
            value: { id: "doc-1", name: "Doc 1" },
            updatedAt: Date.now(),
            attempts: 0,
        };

        await outbox.enqueue(item);
        await outbox.processQueue();

        expect(sendCount).toBe(1);
        expect(outbox.getPendingCount()).toBe(0);
        expect(await outbox.isDirty(DB, TABLE, "doc-1")).toBe(false);

        // Verify removed from IndexedDB _outbox table
        const inDb = await fallback.get(DB, "_outbox", item.id);
        expect(inDb).toBeUndefined();
    });

    test("should keep item in outbox when send fails and report dirty", async () => {
        const fallback = new IndexedDBStorage();
        await fallback.createDBIfNeeded(DB, [TABLE, "_outbox"]);

        let sendCount = 0;
        const outbox = new OutboxManager({
            fallback,
            sendFn: async () => {
                sendCount++;
                return { ok: false, status: 503, error: "Service Unavailable" };
            },
        });
        await outbox.init(DB);

        const item: OutboxItem = {
            id: outbox.makeKey(DB, TABLE, "doc-fail"),
            database: DB,
            table: TABLE,
            recordId: "doc-fail",
            scopedId: "doc-fail",
            ownerUserId: null,
            value: { id: "doc-fail", name: "Doc Fail" },
            updatedAt: Date.now(),
            attempts: 0,
        };

        await outbox.enqueue(item);
        await outbox.processQueue();

        expect(sendCount).toBe(1);
        expect(outbox.getPendingCount()).toBe(1);
        expect(await outbox.isDirty(DB, TABLE, "doc-fail")).toBe(true);

        // Verify persisted in IndexedDB _outbox table
        const inDb = await fallback.get(DB, "_outbox", item.id);
        expect(inDb).toBeDefined();
        expect(inDb.recordId).toBe("doc-fail");
        expect(inDb.attempts).toBe(1);

        outbox.dispose();
    });

    test("should simulate power outage/restart: persists in outbox and flushes on next boot when online", async () => {
        const fallback = new IndexedDBStorage();
        await fallback.createDBIfNeeded(DB, [TABLE, "_outbox"]);

        // 1. Session 1: user saves offline, app crashes/closes
        const session1Outbox = new OutboxManager({
            fallback,
            sendFn: async () => ({ ok: false, error: "Network down" }),
        });
        await session1Outbox.init(DB);

        const item: OutboxItem = {
            id: session1Outbox.makeKey(DB, TABLE, "doc-crash"),
            database: DB,
            table: TABLE,
            recordId: "doc-crash",
            scopedId: "doc-crash",
            ownerUserId: null,
            value: { id: "doc-crash", name: "Doc Survives Power Outage" },
            updatedAt: Date.now(),
            attempts: 0,
        };
        await session1Outbox.enqueue(item);
        await session1Outbox.processQueue();
        session1Outbox.dispose();

        // 2. Session 2: app re-starts after power restored
        let networkRecovered = false;
        let syncedItem: OutboxItem | undefined;

        const session2Outbox = new OutboxManager({
            fallback,
            sendFn: async (it) => {
                if (networkRecovered) {
                    syncedItem = it;
                    return { ok: true, version: 2 };
                }
                return { ok: false, error: "Still offline" };
            },
        });

        // Initialize session 2
        await session2Outbox.init(DB);
        expect(session2Outbox.getPendingCount()).toBe(1);
        expect(await session2Outbox.isDirty(DB, TABLE, "doc-crash")).toBe(true);

        // Now network recovers
        networkRecovered = true;
        await session2Outbox.processQueue(true);

        expect(session2Outbox.getPendingCount()).toBe(0);
        expect(await session2Outbox.isDirty(DB, TABLE, "doc-crash")).toBe(false);
        expect(syncedItem?.value.name).toBe("Doc Survives Power Outage");

        // Verify outbox in IndexedDB is now empty
        const inDb = await fallback.get(DB, "_outbox", item.id);
        expect(inDb).toBeUndefined();

        session2Outbox.dispose();
    });

    test("TASK-45 dot 2: 413 parks item, no retry loop", async () => {
        let sends = 0;
        const outbox = new OutboxManager({
            sendFn: async () => {
                sends++;
                return { ok: false, status: 413, error: "HTTP 413" };
            },
        });
        await outbox.enqueue({
            id: `${DB}:${TABLE}:doc-big`,
            database: DB,
            table: TABLE,
            recordId: "doc-big",
            scopedId: "doc-big",
            ownerUserId: null,
            value: { id: "doc-big" },
            updatedAt: Date.now(),
            attempts: 0,
        });
        await outbox.processQueue();
        expect(sends).toBe(1);
        expect(outbox.getItem(`${DB}:${TABLE}:doc-big`)?.conflict).toBe(true);
        expect(outbox.getItem(`${DB}:${TABLE}:doc-big`)?.lastError).toBe("PAYLOAD_TOO_LARGE");
        await outbox.processQueue();
        expect(sends).toBe(1);
        outbox.dispose();
    });

    test("TASK-68: enqueue returns once persisted, without waiting for the upload", async () => {
        const fallback = new IndexedDBStorage();
        await fallback.createDBIfNeeded(DB, [TABLE, "_outbox"]);

        let releaseSend: (() => void) | undefined;
        const sendBlocked = new Promise<void>((resolve) => {
            releaseSend = resolve;
        });
        let sendStarted = false;
        const outbox = new OutboxManager({
            fallback,
            sendFn: async () => {
                sendStarted = true;
                await sendBlocked;
                return { ok: true, version: 1 };
            },
        });
        await outbox.init(DB);

        const item: OutboxItem = {
            id: outbox.makeKey(DB, TABLE, "doc-large"),
            database: DB,
            table: TABLE,
            recordId: "doc-large",
            scopedId: "doc-large",
            ownerUserId: null,
            value: { id: "doc-large", name: "Large drawing" },
            updatedAt: Date.now(),
            attempts: 0,
        };

        // The upload is still blocked, yet enqueue must resolve: the
        // document save queue behind it has to snapshot burst edits to
        // IndexedDB instead of waiting out the PUT (TASK-68 live loss).
        const enqueued = await Promise.race([
            outbox.enqueue(item).then(() => "enqueued"),
            new Promise<string>((resolve) => setTimeout(() => resolve("timed-out"), 1000)),
        ]);
        expect(enqueued).toBe("enqueued");
        expect(sendStarted).toBe(true);
        expect(outbox.getPendingCount()).toBe(1);
        const inDb = await fallback.get(DB, "_outbox", item.id);
        expect(inDb?.recordId).toBe("doc-large");

        releaseSend?.();
        await outbox.processQueue();
        expect(outbox.getPendingCount()).toBe(0);
        expect(await fallback.get(DB, "_outbox", item.id)).toBeUndefined();
        outbox.dispose();
    });

    test("TASK-68: newer enqueue during upload survives and inherits earned baseVersion", async () => {
        const fallback = new IndexedDBStorage();
        await fallback.createDBIfNeeded(DB, [TABLE, "_outbox"]);

        let releaseFirst: (() => void) | undefined;
        const firstBlocked = new Promise<void>((resolve) => {
            releaseFirst = resolve;
        });
        const sent: Array<{ name: string; baseVersion?: number }> = [];
        const outbox = new OutboxManager({
            fallback,
            sendFn: async (item: OutboxItem) => {
                sent.push({ name: item.value.name, baseVersion: item.baseVersion });
                if (sent.length === 1) {
                    await firstBlocked;
                    return { ok: true, version: 5 };
                }
                return { ok: true, version: 6 };
            },
        });
        await outbox.init(DB);

        const makeItem = (name: string): OutboxItem => ({
            id: outbox.makeKey(DB, TABLE, "doc-burst"),
            database: DB,
            table: TABLE,
            recordId: "doc-burst",
            scopedId: "doc-burst",
            ownerUserId: null,
            value: { id: "doc-burst", name },
            baseVersion: 4,
            updatedAt: Date.now(),
            attempts: 0,
        });

        await outbox.enqueue(makeItem("Burst7"));
        // Burst edits land while the Burst7 upload is still in flight.
        await outbox.enqueue(makeItem("Burst9"));
        expect(outbox.getPendingCount()).toBe(1);
        expect(outbox.getItem(outbox.makeKey(DB, TABLE, "doc-burst"))?.value.name).toBe("Burst9");

        releaseFirst?.();
        await outbox.processQueue();

        // Both snapshots uploaded in order; the newer one carried the
        // version earned by the older upload instead of 409ing on the
        // stale baseVersion, and was not dequeued by the older success.
        expect(sent).toEqual([
            { name: "Burst7", baseVersion: 4 },
            { name: "Burst9", baseVersion: 5 },
        ]);
        expect(outbox.getPendingCount()).toBe(0);
        expect(await outbox.isDirty(DB, TABLE, "doc-burst")).toBe(false);
        expect(await fallback.get(DB, "_outbox", outbox.makeKey(DB, TABLE, "doc-burst"))).toBeUndefined();
        outbox.dispose();
    });
});
