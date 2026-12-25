// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import * as facade from "../../src/sketch/sketchModel";
import {
    ConstraintKind,
    type DimensionAnchor,
    type DimensionLabel,
    type ExternalRefData,
    emptySketchData,
    entityPointCount,
    isDatumEntityId,
    type NurbsSpec,
    type OffsetCurveRef,
    pointRefKey,
    type RadiusDisplay,
    SKETCH_ORIGIN_ID,
    type SketchArrayAxis,
    type SketchArrayCenter,
    type SketchArrayData,
    type SketchArrayPattern,
    type SketchArrayType,
    type SketchConstraintData,
    type SketchData,
    type SketchDimensionAnchor,
    type SketchEntityData,
    type SketchEntityType,
    type SketchPointRef,
    type SketchTextData,
} from "../../src/sketch/sketchModel";

// Compile-time lock: the facade keeps all 18 historical type exports.
type FacadeTypes = [
    DimensionAnchor,
    DimensionLabel,
    ExternalRefData,
    NurbsSpec,
    OffsetCurveRef,
    RadiusDisplay,
    SketchArrayAxis,
    SketchArrayCenter,
    SketchArrayData,
    SketchArrayPattern,
    SketchArrayType,
    SketchConstraintData,
    SketchData,
    SketchDimensionAnchor,
    SketchEntityData,
    SketchEntityType,
    SketchPointRef,
    SketchTextData,
];
const facadeTypeCount: FacadeTypes["length"] = 18;

describe("sketchModel facade", () => {
    test("exports exactly the historical runtime surface", () => {
        expect(facadeTypeCount).toBe(18);
        expect(Object.keys(facade).sort()).toEqual(
            [
                "ConstraintKind",
                "DIMENSION_KINDS",
                "FIRST_EXTERNAL_ENTITY_ID",
                "SKETCH_EDGE_LINE_WIDTH",
                "SKETCH_ORIGIN_ID",
                "SKETCH_X_AXIS_ID",
                "SKETCH_Y_AXIS_ID",
                "arcAngles",
                "axisLineRefs",
                "clampedUniformKnots",
                "cloneSketchData",
                "datumEntityData",
                "datumIsReading",
                "datumIsSigned",
                "datumPoint",
                "datumSignIsSide",
                "datumUnitSpec",
                "defaultNurbsDegree",
                "defaultNurbsSpec",
                "emptySketchData",
                "entityPointCount",
                "entityRadius",
                "isDatumEntityId",
                "isDimensionKind",
                "isExternalEntityId",
                "isStructuralConstraint",
                "nurbsParams",
                "originRef",
                "pointRefKey",
                "profileEntities",
                "profileExternalRefs",
                "radiusDisplayOf",
                "rawArcSweep",
                "resolveDatumSource",
                "sameEntityGeometry",
                "shapeEntityIds",
                "sketchConstraintColor",
                "syncExternalRoles",
                "toDatumSource",
                "toDisplayDatum",
                "toStorageDatum",
                "toUV",
                "toWorld",
            ].sort(),
        );
    });

    test("facade values keep their behaviour", () => {
        expect(emptySketchData()).toEqual({ entities: [], constraints: [] });
        expect(isDatumEntityId(SKETCH_ORIGIN_ID)).toBe(true);
        expect(isDatumEntityId(1)).toBe(false);
        expect(entityPointCount({ type: "arc", params: [0, 0, 1, 0, 0, 1] })).toBe(3);
        expect(pointRefKey({ entityId: 7, pointIndex: 2 })).toBe("7:2");
        expect(ConstraintKind.P2PCoincident).toBeDefined();
    });
});
