// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

export type {
    CompletedTrackedHistory,
    FeatureContext,
    IShapeHost,
    ResolvedEndTargets,
    ShapeTracking,
    UnresolvedInputs,
} from "./featureContext";
export { completeTrackedHistory, trackedAncestors, trackedFaceIds, trackedIds } from "./featureContext";
export type {
    BooleanFeatureData,
    BooleanOperation,
    ChamferFeatureData,
    ChamferMode,
    DraftFeatureData,
    ExtrudeEndCondition,
    ExtrudeFeatureData,
    FeatureBase,
    FeatureData,
    FilletFeatureData,
    LoftFeatureData,
    LoftSectionData,
    NeutralPlaneRef,
    OffsetFaceFeatureData,
    PrimitiveFeatureData,
    PrimitiveKind,
    RevolveFeatureData,
    ShellFeatureData,
    SweepFeatureData,
    ThickenFeatureData,
    TransformFeatureData,
} from "./featureData";
export { planeRefNodeId } from "./featureData";
export type {
    CircularPatternFeatureData,
    CurvePatternFeatureData,
    HelixFeatureData,
    HoleFeatureData,
    HoleSketchPoints,
    HoleStyle,
    LinearPatternFeatureData,
    MirrorFeatureData,
    PatternFeatureData,
    PatternLineSource,
    PatternOrientation,
    PatternPathSource,
    RemoveFeatureFeatureData,
    RibFeatureData,
    SewFeatureData,
    SplitFeatureData,
} from "./featurePatternData";
export type {
    FeatureHandler,
    FeatureNodeRef,
} from "./featureRegistry";
export { evaluateFeature, featureHandler, registerFeature, suppressionOf } from "./featureRegistry";
