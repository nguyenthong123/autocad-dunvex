// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { IApplication } from "@chili3d/core";
import { mockLocalStorage, restoreLocalStorage } from "@chili3d/core/test-utils";
import { startAgentOpsSync } from "../src/agentOpsSync";

describe("agentOpsSync badge (TASK-52)", () => {
    beforeEach(() => {
        mockLocalStorage();
    });

    afterEach(() => {
        restoreLocalStorage();
        document.getElementById("dunvex-agent-sync")?.remove();
    });

    test("badge sits above the statusbar/Command row with theme-readable colors", () => {
        const app = {
            activeView: { document: { id: "task52-doc" } },
        } as unknown as IApplication;

        startAgentOpsSync(app);

        const badge = document.getElementById("dunvex-agent-sync");
        expect(badge).not.toBeNull();
        // No auth token in the mocked storage: the real sync path shows this text.
        expect(badge?.textContent).toBe("Đồng bộ agent: chưa đăng nhập");
        expect(badge?.style.display).toBe("block");
        // Statusbar is 24px tall; 36px bottom leaves a clear 12px gap above Command.
        expect(badge?.style.bottom).toBe("36px");
        expect(badge?.style.left).toBe("12px");
        // Theme tokens that exist in both light and dark (mainWindow.module.css);
        // the old --text-color token does not exist and fell back to dark text.
        expect(badge?.style.background).toContain("var(--panel-background-color");
        expect(badge?.style.color).toContain("var(--foreground-color");
        expect(badge?.style.cssText).not.toContain("--text-color");
        expect(badge?.style.maxWidth).toContain("100vw - 24px");
        expect(badge?.style.pointerEvents).toBe("none");
    });
});
