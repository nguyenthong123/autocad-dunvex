// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Result, type Scope } from "@chili3d/core";
import * as facade from "../src/features/feature";
import {
    type BooleanFeatureData,
    type BooleanOperation,
    type ChamferFeatureData,
    type ChamferMode,
    type CircularPatternFeatureData,
    type CompletedTrackedHistory,
    type CurvePatternFeatureData,
    type DraftFeatureData,
    type ExtrudeEndCondition,
    type ExtrudeFeatureData,
    evaluateFeature,
    type FeatureBase,
    type FeatureContext,
    type FeatureData,
    type FeatureHandler,
    type FeatureNodeRef,
    type FilletFeatureData,
    featureHandler,
    type HelixFeatureData,
    type HoleFeatureData,
    type HoleSketchPoints,
    type HoleStyle,
    type IShapeHost,
    type LinearPatternFeatureData,
    type LoftFeatureData,
    type LoftSectionData,
    type MirrorFeatureData,
    type NeutralPlaneRef,
    type OffsetFaceFeatureData,
    type PatternFeatureData,
    type PatternLineSource,
    type PatternOrientation,
    type PatternPathSource,
    type PrimitiveFeatureData,
    type PrimitiveKind,
    planeRefNodeId,
    type RemoveFeatureFeatureData,
    type ResolvedEndTargets,
    type RevolveFeatureData,
    type RibFeatureData,
    registerFeature,
    type SewFeatureData,
    type ShapeTracking,
    type ShellFeatureData,
    type SplitFeatureData,
    type SweepFeatureData,
    suppressionOf,
    type ThickenFeatureData,
    type TransformFeatureData,
    trackedFaceIds,
    trackedIds,
    type UnresolvedInputs,
} from "../src/features/feature";
import { featureHandler as registryFeatureHandler } from "../src/features/featureRegistry";

type FacadeTypes = [
    FeatureBase,
    FeatureData,
    TransformFeatureData,
    ExtrudeFeatureData,
    ExtrudeEndCondition,
    PrimitiveKind,
    PrimitiveFeatureData,
    RevolveFeatureData,
    FilletFeatureData,
    ChamferMode,
    ChamferFeatureData,
    BooleanOperation,
    BooleanFeatureData,
    LoftSectionData,
    LoftFeatureData,
    SweepFeatureData,
    ThickenFeatureData,
    ShellFeatureData,
    OffsetFaceFeatureData,
    NeutralPlaneRef,
    DraftFeatureData,
    MirrorFeatureData,
    PatternLineSource,
    PatternPathSource,
    PatternOrientation,
    LinearPatternFeatureData,
    CircularPatternFeatureData,
    CurvePatternFeatureData,
    PatternFeatureData,
    HoleStyle,
    HoleSketchPoints,
    HoleFeatureData,
    RibFeatureData,
    RemoveFeatureFeatureData,
    SplitFeatureData,
    SewFeatureData,
    HelixFeatureData,
    IShapeHost,
    FeatureContext,
    UnresolvedInputs,
    ResolvedEndTargets,
    ShapeTracking,
    CompletedTrackedHistory,
    FeatureNodeRef,
    FeatureHandler,
];
const facadeTypeCount: FacadeTypes["length"] = 45;

describe("feature facade", () => {
    test("exports exactly the historical 54-name surface (9 runtime + 45 type)", () => {
        expect(facadeTypeCount).toBe(45);
        expect(Object.keys(facade).sort()).toEqual(
            [
                "completeTrackedHistory",
                "evaluateFeature",
                "featureHandler",
                "planeRefNodeId",
                "registerFeature",
                "suppressionOf",
                "trackedAncestors",
                "trackedFaceIds",
                "trackedIds",
            ].sort(),
        );
    });

    test("registry is one shared Map through facade and module, evaluate dispatches to it", () => {
        const seen: string[] = [];
        const handler: FeatureHandler = {
            display: "task77.display" as FeatureHandler["display"],
            evaluate: (feature) => {
                seen.push(feature.id);
                return Result.ok(undefined as never);
            },
            nodeIds: () => [],
            parameters: () => [],
            setParameter: (feature) => feature,
        };
        registerFeature("task77-probe", handler);
        expect(featureHandler("task77-probe")).toBe(handler);
        expect(registryFeatureHandler("task77-probe")).toBe(handler);
        const feature = { id: "f1", type: "task77-probe" } as unknown as FeatureData;
        const result = evaluateFeature(feature, {} as FeatureContext);
        expect(result.isOk).toBe(true);
        expect(seen).toEqual(["f1"]);
        const unknown = evaluateFeature(
            { id: "f2", type: "task77-unknown" } as unknown as FeatureData,
            {} as FeatureContext,
        );
        expect(unknown.isOk).toBe(false);
        if (!unknown.isOk) expect(unknown.error).toBe("Unknown feature type: task77-unknown");
    });

    test("planeRefNodeId, tracked ids and suppression keep their behaviour through the facade", () => {
        expect(planeRefNodeId({ kind: "datum", name: "XY" } as NeutralPlaneRef)).toBeUndefined();
        expect(planeRefNodeId({ kind: "planeNode", nodeId: "plane-1" })).toBe("plane-1");
        expect(trackedIds(["a", undefined, "c"], [2, -1, 0, 9])).toEqual(["c", undefined, "a", undefined]);
        expect(trackedFaceIds(["f0"], ["e0", "e1"], [0, -1, -1], [-1, 1, 5])).toEqual([
            "f0",
            "e1",
            undefined,
        ]);
        const scope = {
            get: (name: string) => (name === "flag" ? { value: 0 } : undefined),
        } as unknown as Scope;
        const base = { id: "f3", type: "extrude" } as FeatureData;
        expect(suppressionOf(base, scope)).toBe(false);
        expect(suppressionOf({ ...base, suppressBy: { variable: "flag" } }, scope)).toBe(true);
        expect(suppressionOf({ ...base, suppressBy: { variable: "flag", invert: true } }, scope)).toBe(false);
        expect(suppressionOf({ ...base, suppressBy: { variable: "missing" } }, scope)).toBeUndefined();
    });
});
