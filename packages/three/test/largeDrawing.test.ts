// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    cappedPixelRatio,
    lodVisible,
    MAX_PATTERN_INSTANCES,
    patternCountAllowed,
    rebasePositions,
} from "../src/largeDrawing";

describe("largeDrawing guards", () => {
    test("caps phone DPR 3 to 2, keeps desktop DPR, invalid falls back to 1", () => {
        expect(cappedPixelRatio(3)).toBe(2);
        expect(cappedPixelRatio(1.5)).toBe(1.5);
        expect(cappedPixelRatio(0)).toBe(1);
        expect(cappedPixelRatio(Number.NaN)).toBe(1);
    });
    test("LOD hides sub-2px details only", () => {
        expect(lodVisible(1, 10000, 800)).toBe(false);
        expect(lodVisible(100, 10000, 800)).toBe(true);
        expect(lodVisible(0, 10000, 800)).toBe(true);
    });
    test("pattern count cap", () => {
        expect(patternCountAllowed(MAX_PATTERN_INSTANCES)).toBe(true);
        expect(patternCountAllowed(MAX_PATTERN_INSTANCES + 1)).toBe(false);
        expect(patternCountAllowed(2.5)).toBe(false);
    });
    test("origin rebase restores float32 precision", () => {
        const out = rebasePositions([1000000.1, 2000000.2, 0], { x: 1000000, y: 2000000, z: 0 });
        expect(Math.abs(out[0] - 0.1)).toBeLessThan(0.001);
        expect(Math.abs(out[1] - 0.2)).toBeLessThan(0.001);
    });
});
