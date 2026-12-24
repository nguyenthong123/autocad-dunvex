// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Application, CommandService, HotkeyService, ShowPropertyEventHandler } from "@chili3d/app";
import {
    Config,
    Constants,
    I18n,
    type IApplication,
    type IDataExchange,
    type IService,
    type IShapeProvider,
    type IStorage,
    type IVisualFactory,
    type IWindow,
    type Locale,
    Logger,
} from "@chili3d/core";
import { DefaultDataExchange } from "./defaultDataExchange";
import { isAllowedPluginPath, pluginsFolderUrl, withTimeout } from "./pluginLoader";
import {
    DefaultRibbon,
    mergeRibbonProfiles,
    ParametricRibbonProfiles,
    type RibbonProfileExtra,
} from "./ribbon";

export class AppBuilder {
    protected readonly _inits: (() => Promise<void>)[] = [];
    protected readonly _ribbonExtras: RibbonProfileExtra[] = [];
    protected _storage?: IStorage;
    protected _visualFactory?: IVisualFactory;
    protected _shapeProvider?: IShapeProvider;
    protected _window?: IWindow;

    constructor() {
        this.initI18n();
        this.initConfig();
        this.ensureAPI();
    }

    protected ensureAPI() {
        this._inits.push(async () => {
            Logger.info("initializing api");

            (globalThis as any).Chili3dCore = await import("@chili3d/core");
            (globalThis as any).Chili3dElement = await import("@chili3d/element");
        });
    }

    protected initConfig() {
        Config.instance.init("config");
        return this;
    }

    protected initI18n() {
        this._inits.push(async () => {
            Logger.info("initializing i18n");

            const i18n = await import("@chili3d/i18n");
            for (const key of Object.keys(i18n)) {
                I18n.addLanguage((i18n as { [key: string]: Locale })[key]);
            }
        });
    }

    useIndexedDB() {
        this._inits.push(async () => {
            Logger.info("initializing IndexedDBStorage");

            const db = await import("@chili3d/storage");
            this._storage = new db.IndexedDBStorage();
            await this._storage.createDBIfNeeded(Constants.DBName, [
                Constants.DocumentTable,
                Constants.RecentTable,
            ]);
        });
        return this;
    }

    useCloudStorage(baseUrl: string = "/api/storage") {
        this._inits.push(async () => {
            Logger.info(`initializing ApiCloudStorage (${baseUrl})`);

            const db = await import("@chili3d/storage");
            this._storage = new db.ApiCloudStorage({ baseUrl });
            await this._storage.createDBIfNeeded(Constants.DBName, [
                Constants.DocumentTable,
                Constants.RecentTable,
            ]);
        });
        return this;
    }

    useWasmOcc() {
        this._inits.push(async () => {
            Logger.info("initializing wasm occ");

            const wasm = await import("@chili3d/wasm");
            await wasm.initWasm();
            this._shapeProvider = new wasm.OccShapeProvider();
        });
        return this;
    }

    useParametric(): this {
        this._inits.push(async () => {
            Logger.info("initializing parametric");

            // registers sketch/feature commands, the SketchNode/ParametricBodyNode
            // serializers, and exposes the sketch ribbon contributions
            const parametric = await import("@chili3d/parametric");
            await parametric.initGarlic();
            parametric.installAnnotationAssociations();
            this._ribbonExtras.push(...parametric.SketchRibbonProfiles, ...ParametricRibbonProfiles);
        });
        return this;
    }

    useThree(): this {
        this._inits.push(async () => {
            Logger.info("initializing three");

            const three = await import("@chili3d/three");
            this._visualFactory = new three.ThreeVisulFactory((d) => new ShowPropertyEventHandler(d));
        });
        return this;
    }

    useUI(): this {
        this._inits.push(async () => {
            Logger.info("initializing MainWindow");

            const ui = await import("@chili3d/ui");
            const app = document.getElementById("app") as HTMLElement;
            this._window = new ui.MainWindow(await this.getRibbonTabs(), "iconfont.js", app);
        });
        return this;
    }

    async getRibbonTabs() {
        return mergeRibbonProfiles(DefaultRibbon, this._ribbonExtras);
    }

    async build(): Promise<IApplication> {
        for (const init of this._inits) {
            await init();
        }
        this.ensureNecessary();

        const app = this.createApp();
        await this._window?.init(app);
        await this.loadDefaultPlugins(app);
        await this.connectBridge();
        const { startAgentOpsSync } = await import("./agentOpsSync");
        startAgentOpsSync(app);

        Logger.info("Application build completed");

        return app;
    }

    /**
     * `?bridge=<port>` connects to a local bridge; `?bridge=remote` connects to the authenticated
     * MCP relay served from this app's origin. The parameter is checked before import so an
     * ordinary page does not load the bridge client.
     */
    protected async connectBridge(): Promise<void> {
        if (!new URLSearchParams(window.location.search).has("bridge")) return;
        const { bridgePortFromUrl, connectBridge } = await import("@chili3d/ai");
        const port = bridgePortFromUrl(window.location.search);
        if (port === undefined) {
            // A typo in the parameter would otherwise look like "the bridge is not running".
            Logger.warn("ignoring an invalid ?bridge value; use a port number or 'remote'");
            return;
        }
        connectBridge(port);
    }

    protected async loadDefaultPlugins(app: IApplication) {
        const folderUrl = pluginsFolderUrl(window.location.href);
        try {
            const response = await withTimeout(fetch(`${folderUrl}plugins.json`), 5000);
            if (!response.ok) return;
            const config = await response.json();
            const plugins = ((config.plugins as string[]) ?? []).filter(isAllowedPluginPath);
            const results = await Promise.allSettled(
                plugins.map((plugin) =>
                    withTimeout(app.pluginManager.loadFromUrl(folderUrl + plugin), 10000),
                ),
            );
            results.forEach((r, i) => {
                if (r.status === "rejected") Logger.warn(`Plugin failed, boot continues: ${plugins[i]}`);
            });
        } catch {
            Logger.warn(`Failed to load plugins from folder: ${folderUrl}`);
        }
    }

    createApp() {
        return new Application({
            storage: this._storage!,
            shapeProvider: this._shapeProvider!,
            visualFactory: this._visualFactory!,
            services: this.getServices(),
            mainWindow: this._window,
            dataExchange: this.initDataExchange(),
        });
    }

    initDataExchange(): IDataExchange {
        return new DefaultDataExchange();
    }

    private ensureNecessary() {
        if (this._shapeProvider === undefined) {
            throw new Error("ShapeProvider not set");
        }
        if (this._visualFactory === undefined) {
            throw new Error("VisualFactory not set");
        }
        if (this._storage === undefined) {
            throw new Error("storage has not been initialized");
        }
    }

    protected getServices(): IService[] {
        return [new CommandService(), new HotkeyService()];
    }
}
