// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { isAllowedPluginPath, pluginsFolderUrl, withTimeout } from "../src/pluginLoader";

describe("pluginLoader", () => {
    test("query and hash do not leak into plugins folder", () => {
        expect(pluginsFolderUrl("https://cad.example/app/index.html?bridge=remote#x")).toBe(
            "https://cad.example/app/plugins/",
        );
        expect(pluginsFolderUrl("https://cad.example/?evidence=1")).toBe("https://cad.example/plugins/");
    });
    test("only relative js plugin files allowed", () => {
        expect(isAllowedPluginPath("wall.js")).toBe(true);
        expect(isAllowedPluginPath("https://evil.example/x.js")).toBe(false);
        expect(isAllowedPluginPath("../secret.js")).toBe(false);
        expect(isAllowedPluginPath("x.txt")).toBe(false);
    });
    test("timeout rejects slow plugin, fast plugin passes", async () => {
        await expect(withTimeout(new Promise((r) => setTimeout(r, 50)), 5)).rejects.toThrow("timeout");
        await expect(withTimeout(Promise.resolve(7), 1000)).resolves.toBe(7);
    });
});
