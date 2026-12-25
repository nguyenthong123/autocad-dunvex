// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { registerOccShapeConstructors } from "./shapeBase";
import { OccCompound, OccCompSolid, OccShell, OccSolid } from "./shapeCompounds";
import { Mesher } from "./shapeMesher";
import { OccEdge, OccFace, OccVertex, OccWire } from "./shapePrimitives";

registerOccShapeConstructors({
    vertex: OccVertex,
    edge: OccEdge,
    wire: OccWire,
    face: OccFace,
    shell: OccShell,
    solid: OccSolid,
    compSolid: OccCompSolid,
    compound: OccCompound,
    mesher: Mesher,
});

export { OccShape, type OccShapeOptions } from "./shapeBase";
export {
    OccCompound,
    type OccCompoundOptions,
    OccCompSolid,
    type OccCompSolidOptions,
    OccShell,
    type OccShellOptions,
    OccSolid,
    type OccSolidOptions,
    OccSubEdgeShape,
    type OccSubEdgeShapeOptions,
    OccSubFaceShape,
    type OccSubFaceShapeOptions,
    OccSubVertexShape,
    type OccSubVertexShapeOptions,
} from "./shapeCompounds";
export { Mesher } from "./shapeMesher";
export {
    OccEdge,
    type OccEdgeOptions,
    OccFace,
    type OccFaceOptions,
    OccVertex,
    type OccVertexOptions,
    OccWire,
    type OccWireOptions,
} from "./shapePrimitives";
