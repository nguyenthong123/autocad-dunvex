// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.
// TASK-45 dot 6: safe plugin loading helpers (pure, unit-tested).

/** Plugins folder URL: query/hash must not leak into the path (?bridge=remote). */
export function pluginsFolderUrl(href: string): string {
    const url = new URL(href);
    const parts = url.pathname
        .split("/")
        .map((x) => x.trim())
        .filter((x) => x.length > 0);
    if (parts.at(-1)?.endsWith(".html")) parts.pop();
    url.pathname = `${parts.join("/")}/`;
    url.search = "";
    url.hash = "";
    return `${url.href}plugins/`;
}

/** Only same-folder relative plugin files; no absolute URLs, no traversal. */
export function isAllowedPluginPath(plugin: string): boolean {
    return /^[A-Za-z0-9._-]+\.js$/.test(plugin) && !plugin.includes("..");
}

export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        return await Promise.race([
            promise,
            new Promise<never>((_, reject) => {
                timer = setTimeout(() => reject(new Error(`plugin load timeout ${ms}ms`)), ms);
            }),
        ]);
    } finally {
        if (timer) clearTimeout(timer);
    }
}
