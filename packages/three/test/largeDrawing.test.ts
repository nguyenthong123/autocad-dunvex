// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    cappedPixelRatio,
    lodVisible,
    MAX_PATTERN_INSTANCES,
    patternCountAllowed,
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
});
