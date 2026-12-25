// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import * as facade from "../src/shape";
import {
    Mesher,
    type OccCompoundOptions,
    type OccCompSolidOptions,
    type OccEdgeOptions,
    type OccFaceOptions,
    OccShape,
    type OccShapeOptions,
    type OccShellOptions,
    OccSolid,
    type OccSolidOptions,
    type OccSubEdgeShapeOptions,
    type OccSubFaceShapeOptions,
    type OccSubVertexShapeOptions,
    type OccVertexOptions,
    type OccWireOptions,
} from "../src/shape";
import { createBox, createTestFactory } from "./helpers";
import "./setup";

// Compile-time lock: the facade keeps all 12 historical option-type exports.
type FacadeTypes = [
    OccShapeOptions,
    OccVertexOptions,
    OccEdgeOptions,
    OccWireOptions,
    OccFaceOptions,
    OccShellOptions,
    OccSolidOptions,
    OccCompSolidOptions,
    OccCompoundOptions,
    OccSubVertexShapeOptions,
    OccSubEdgeShapeOptions,
    OccSubFaceShapeOptions,
];
const facadeTypeCount: FacadeTypes["length"] = 12;

describe("shape facade", () => {
    test("exports exactly the historical runtime surface", () => {
        expect(facadeTypeCount).toBe(12);
        expect(Object.keys(facade).sort()).toEqual(
            [
                "Mesher",
                "OccCompSolid",
                "OccCompound",
                "OccEdge",
                "OccFace",
                "OccShape",
                "OccShell",
                "OccSolid",
                "OccSubEdgeShape",
                "OccSubFaceShape",
                "OccSubVertexShape",
                "OccVertex",
                "OccWire",
            ].sort(),
        );
    });

    test("wrap dispatch and mesh keep their concrete classes", () => {
        const box = createBox(createTestFactory());
        expect(box).toBeInstanceOf(OccSolid);
        expect(box).toBeInstanceOf(OccShape);
        expect((box as OccSolid).mesh).toBeInstanceOf(Mesher);
        expect((box as OccSolid).mesh.faces?.position.length).toBeGreaterThan(0);
        const wrapped = OccShape.wrap((box as OccSolid).shape);
        expect(wrapped).toBeInstanceOf(OccSolid);
    });
});
