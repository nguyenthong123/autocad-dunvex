// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { CommandStore } from "@chili3d/core";
import * as facade from "../../src/sketch/commands/sketchArray";
import {
    type ArraySessionData,
    SketchArrayCommand,
    SketchArraySession,
} from "../../src/sketch/commands/sketchArray";
import "./setup";

type FacadeTypes = [ArraySessionData];
const facadeTypeCount: FacadeTypes["length"] = 1;

describe("sketchArray facade", () => {
    test("exports exactly the historical runtime surface and registers sketch.array once", () => {
        expect(facadeTypeCount).toBe(1);
        expect(Object.keys(facade).sort()).toEqual(["SketchArrayCommand", "SketchArraySession"].sort());
        expect(CommandStore.getComandData("sketch.array")?.key).toBe("sketch.array");
        expect(CommandStore.getComandData(SketchArrayCommand)?.key).toBe("sketch.array");
    });

    test("command defaults keep their behaviour through the facade", () => {
        const command = new SketchArrayCommand();
        expect(command.patternType).toBe("option.command.patternType.linear");
        expect(command.showLinear).toBe(true);
        expect(SketchArraySession.prototype).toBeDefined();
    });
});
