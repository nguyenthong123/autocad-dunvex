// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Plane } from "@chili3d/core";
import * as facade from "../../src/sketch/offsetOps";
import {
    curveOffsetAnchor,
    type OffsetOutcome,
    offsetEntities,
    offsetFolds,
    offsetPreview,
    windowParameterAt,
} from "../../src/sketch/offsetOps";
import { SketchSolver } from "../../src/sketch/solver";
import "./setup";

type FacadeTypes = [OffsetOutcome];
const facadeTypeCount: FacadeTypes["length"] = 1;

describe("offsetOps facade", () => {
    test("exports exactly the historical runtime surface", () => {
        expect(facadeTypeCount).toBe(1);
        expect(Object.keys(facade).sort()).toEqual(
            [
                "curveOffsetAnchor",
                "offsetEntities",
                "offsetFolds",
                "offsetPreview",
                "windowParameterAt",
            ].sort(),
        );
    });

    test("offset helpers keep their behaviour through the facade", () => {
        const solver = new SketchSolver(Plane.XY);
        const line = solver.addLine(0, 0, 10, 0);
        solver.solve(true);
        const entity = solver.entity(line);
        if (entity === undefined) throw new Error("line entity missing");
        expect(offsetFolds(entity, 2)).toBe(false);
        expect(windowParameterAt(entity, [5, 0])).toBeCloseTo(0.5);
        expect(curveOffsetAnchor(entity)).toBeDefined();
        expect(offsetPreview(solver, [line], 2, 0.01)).toBeDefined();
        const outcome = offsetEntities(solver, [line], 2, 0.01);
        expect(outcome.isOk).toBe(true);
    });
});
