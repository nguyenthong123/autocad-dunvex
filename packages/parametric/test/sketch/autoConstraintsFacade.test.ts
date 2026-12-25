// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Plane } from "@chili3d/core";
import * as facade from "../../src/sketch/autoConstraints";
import {
    type AutoConstraintOptions,
    type DragSnap,
    type DragSnapResult,
    snapConstraint,
    snapConstraintKind,
    snapTargetEntityId,
    type TentativeEntity,
} from "../../src/sketch/autoConstraints";
import { ConstraintKind } from "../../src/sketch/sketchModel";
import { SketchSolver } from "../../src/sketch/solver";
import "./setup";

// Compile-time lock: the facade keeps all 4 historical type exports.
type FacadeTypes = [AutoConstraintOptions, DragSnap, DragSnapResult, TentativeEntity];
const facadeTypeCount: FacadeTypes["length"] = 4;

describe("autoConstraints facade", () => {
    test("exports exactly the historical runtime surface", () => {
        expect(facadeTypeCount).toBe(4);
        expect(Object.keys(facade).sort()).toEqual(
            [
                "applyAutoConstraints",
                "applyDragAutoConstraints",
                "applyPointAutoConstraints",
                "dragSnapPosition",
                "mirrorPeers",
                "snapConstraint",
                "snapConstraintKind",
                "snapPosition",
                "snapTargetEntityId",
            ].sort(),
        );
    });

    test("snap helpers keep their behaviour through the facade", () => {
        const snap: DragSnap = {
            kind: "line",
            lineRefs: [
                { entityId: 3, pointIndex: 0 },
                { entityId: 3, pointIndex: 1 },
            ],
            position: [1, 0],
        };
        expect(snapConstraintKind(snap)).toBe(ConstraintKind.PointOnLine);
        expect(snapTargetEntityId(snap)).toBe(3);
        expect(snapConstraint({ entityId: 9, pointIndex: 0 }, snap)).toEqual({
            kind: ConstraintKind.PointOnLine,
            refs: [
                { entityId: 9, pointIndex: 0 },
                { entityId: 3, pointIndex: 0 },
                { entityId: 3, pointIndex: 1 },
            ],
        });
        const solver = new SketchSolver(Plane.XY);
        solver.addLine(0, 0, 10, 0);
        solver.solve(true);
        const result = facade.snapPosition(solver, [10.1, 0.1], { pointTolerance: 0.5 });
        expect(result.snap?.kind).toBe("point");
        expect(result.position).toEqual([10, 0]);
    });
});
