// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { CommandStore } from "@chili3d/core";
import * as facade from "../../src/sketch/commands/sketchTransform";
import {
    SketchTransformCommand,
    SketchTransformSession,
    type TransformField,
    type TransformFields,
    type TransformSessionData,
} from "../../src/sketch/commands/sketchTransform";
import "./setup";

type FacadeTypes = [TransformField, TransformFields, TransformSessionData];
const facadeTypeCount: FacadeTypes["length"] = 3;

describe("sketchTransform facade", () => {
    test("exports exactly the historical surface and registers sketch.transform once", () => {
        expect(facadeTypeCount).toBe(3);
        expect(Object.keys(facade).sort()).toEqual(
            ["SketchTransformCommand", "SketchTransformSession"].sort(),
        );
        expect(CommandStore.getComandData("sketch.transform")?.key).toBe("sketch.transform");
        expect(CommandStore.getComandData(SketchTransformCommand)?.key).toBe("sketch.transform");
    });

    test("command defaults keep their behaviour through the facade", () => {
        const command = new SketchTransformCommand();
        expect(command.distanceX).toBe(0);
        expect(command.distanceY).toBe(0);
        expect(command.angle).toBe(0);
        expect(command.scale).toBe(1);
        expect(SketchTransformSession.prototype).toBeDefined();
    });
});
