// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Plane, ShapeTypes } from "@chili3d/core";
import * as facade from "../src/factory";
import { ShapeFactory } from "../src/factory";
import "./setup";

describe("factory facade", () => {
    test("exports exactly the historical runtime surface", () => {
        expect(Object.keys(facade)).toEqual(["ShapeFactory"]);
    });

    test("factory keeps its behaviour through the helpers", () => {
        const factory = new ShapeFactory();
        expect(factory.kernelName).toBe("opencascade");
        const box = factory.box(Plane.XY, 10, 20, 30);
        expect(box.isOk).toBe(true);
        if (box.isOk) {
            expect(box.value.volume()).toBeCloseTo(6000, 3);
        }
        // validateDraft / validateGordon refusals keep their exact messages.
        const faces = box.isOk ? box.value.findSubShapes(ShapeTypes.face) : [];
        expect(faces.length).toBeGreaterThan(0);
        const draft = factory.draft(
            box.isOk ? box.value : (undefined as never),
            [],
            { x: 0, y: 0, z: 1 },
            5,
            Plane.XY,
        );
        expect(draft.isOk).toBe(false);
        if (!draft.isOk) {
            expect(draft.error).toBe("The faces are empty.");
        }
        const gordon = factory.gordon([], []);
        expect(gordon.isOk).toBe(false);
        if (!gordon.isOk) {
            expect(gordon.error).toContain("at least 2 profile edges");
        }
    });
});
