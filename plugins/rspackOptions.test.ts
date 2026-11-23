// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { TsCheckerRspackPlugin } from "ts-checker-rspack-plugin";
import { commonRspackOptions } from "./rspackOptions";

describe("plugin build type checking", () => {
    const original = process.env.SKIP_TYPECHECK;

    afterEach(() => {
        if (original === undefined) delete process.env.SKIP_TYPECHECK;
        else process.env.SKIP_TYPECHECK = original;
    });

    test.each([
        [undefined, true],
        ["false", true],
        ["true", false],
    ])("SKIP_TYPECHECK=%s keeps the checker: %s", (value, expected) => {
        if (value === undefined) delete process.env.SKIP_TYPECHECK;
        else process.env.SKIP_TYPECHECK = value;

        const plugins = commonRspackOptions().plugins ?? [];
        expect(plugins.some((plugin) => plugin instanceof TsCheckerRspackPlugin)).toBe(expected);
    });
});
