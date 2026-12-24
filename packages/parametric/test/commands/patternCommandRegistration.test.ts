// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { CommandStore } from "@chili3d/core";
import { describe, expect, test } from "@rstest/core";
import {
    CircularPatternFeatureCommand,
    CurvePatternFeatureCommand,
    LinearPatternFeatureCommand,
} from "../../src/commands/patternCommand";

describe("pattern command registration", () => {
    test("facade import registers the three pattern commands", () => {
        expect(CommandStore.getCommand("feature.patternLinear")).toBe(LinearPatternFeatureCommand);
        expect(CommandStore.getCommand("feature.patternCircular")).toBe(CircularPatternFeatureCommand);
        expect(CommandStore.getCommand("feature.patternCurve")).toBe(CurvePatternFeatureCommand);
    });
});
