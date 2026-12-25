// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import * as facade from "../src/commands/reselectSession";
import {
    AxisReselectSession,
    DirectionReselectSession,
    EdgeReselectSession,
    EndFaceReselectSession,
    EndVertexReselectSession,
    evaluateChainSnapshot,
    type FaceCaptureNode,
    type FacePickTarget,
    FaceReselectSession,
    type HoleCentersPick,
    HolePointsReselectSession,
    PathReselectSession,
    PatternPathReselectSession,
    PlaneReselectSession,
    ProfileReselectSession,
    type RefFrame,
    type ReselectHost,
    RibChainReselectSession,
} from "../src/commands/reselectSession";

type FacadeTypes = [ReselectHost, FaceCaptureNode, RefFrame, FacePickTarget, HoleCentersPick];
const facadeTypeCount: FacadeTypes["length"] = 5;

describe("reselectSession facade", () => {
    test("exports exactly the historical 18-name surface (13 runtime + 5 type)", () => {
        expect(facadeTypeCount).toBe(5);
        expect(Object.keys(facade).sort()).toEqual(
            [
                "AxisReselectSession",
                "DirectionReselectSession",
                "EdgeReselectSession",
                "EndFaceReselectSession",
                "EndVertexReselectSession",
                "FaceReselectSession",
                "HolePointsReselectSession",
                "PathReselectSession",
                "PatternPathReselectSession",
                "PlaneReselectSession",
                "ProfileReselectSession",
                "RibChainReselectSession",
                "evaluateChainSnapshot",
            ].sort(),
        );
        for (const cls of [
            AxisReselectSession,
            DirectionReselectSession,
            EdgeReselectSession,
            EndFaceReselectSession,
            EndVertexReselectSession,
            FaceReselectSession,
            HolePointsReselectSession,
            PathReselectSession,
            PatternPathReselectSession,
            PlaneReselectSession,
            ProfileReselectSession,
            RibChainReselectSession,
        ]) {
            expect(typeof cls).toBe("function");
        }
        expect(typeof evaluateChainSnapshot).toBe("function");
    });
});
