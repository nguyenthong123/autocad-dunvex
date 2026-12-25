// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    AsyncController,
    Config,
    Dimensions,
    type IDocument,
    type IFace,
    type INodeVisual,
    type IShape,
    type Plane,
    PointOnPlaneStep,
    type PointSnapData,
    PubSub,
    Result,
    ShapeTypes,
    ViewUtils,
    type VisualShapeData,
    VisualStates,
    type XYZ,
} from "@chili3d/core";
import {
    evaluateFeature,
    type FeatureData,
    type HoleFeatureData,
    type HoleSketchPoints,
    type RibFeatureData,
    type ShapeTracking,
    suppressionOf,
} from "../features/feature";
import { findSketchPointAt, holePointUV, resolveHolePlane, type SketchPointSnap } from "../features/hole";
import { shapeEntityIds } from "../sketch/sketchModel";
import type { SketchNode } from "../sketch/sketchNode";
import { type ReselectHost, runReselectSession } from "./reselectShared";

export class RibChainReselectSession {
    constructor(private readonly host: ReselectHost) {}

    async pick(
        feature: RibFeatureData,
        sketch: SketchNode,
        controller: AsyncController,
    ): Promise<number[] | undefined> {
        const original = this.host.features;
        return runReselectSession(this.host, controller, {
            prompt: "prompt.select.ribChain",
            shapeType: ShapeTypes.edge,
            targetNode: sketch,
            emptyIsCancel: true,
            onEmptyPick: () => PubSub.default.pub("showToast", "toast.select.noSelected"),
            preview: (selected) => this.preview(feature, sketch, selected),
            // Ahead of the preview subscription: preselecting here must not fire a preview of the
            // chain it just selected.
            setup: () => {
                this.host.document.visual.update();
                this.preselect(feature, sketch);
            },
            capture: (picked) => this.entityIds(sketch, picked),
            teardown: () => this.host.setFeaturesEmitShapeChanged(original),
        });
    }

    /** The sketch entity ids behind the picked edges — the only identity a rib's chain stores. */
    private entityIds(sketch: SketchNode, picked: readonly VisualShapeData[]): number[] {
        const ids = shapeEntityIds(sketch.data);
        return picked
            .filter((x) => x.owner.node === sketch && x.shape.shapeType === ShapeTypes.edge)
            .map((x) => ids[x.indexes[0]])
            .filter((id): id is number => id !== undefined);
    }

    /**
     * Live preview while re-picking: rebuilds with the selected entities as the chain. An empty
     * selection is no chain at all — the last valid preview stays until the teardown restores the
     * original.
     */
    private preview(feature: RibFeatureData, sketch: SketchNode, selected: VisualShapeData[]): void {
        const entityIds = this.entityIds(sketch, selected);
        if (entityIds.length === 0) return;
        this.host.setFeaturesEmitShapeChanged(
            this.host.features.map((x) =>
                x.id === feature.id && x.type === "rib" ? { ...x, entityIds } : x,
            ),
        );
        this.host.document.visual.update();
    }

    /** Selects the edges the feature's chain currently names so the pick starts from them. */
    private preselect(feature: RibFeatureData, sketch: SketchNode): void {
        const wanted = new Set(feature.entityIds);
        // Mesh ranges enumerate edges in the same order as findSubShapes (both use
        // TopExp::MapShapes), which is the order `shapeEntityIds` runs parallel to.
        const ranges = sketch.mesh.edges?.range;
        if (ranges === undefined) return;
        const owner = this.host.document.visual.context.getVisual(sketch) as INodeVisual | undefined;
        if (owner === undefined) return;
        const picked: VisualShapeData[] = [];
        for (const [index, id] of shapeEntityIds(sketch.data).entries()) {
            if (!wanted.has(id) || index >= ranges.length) continue;
            const shape = ranges[index].shape;
            picked.push({ owner, shape, transform: owner.worldTransform(), indexes: [index] });
        }
        if (picked.length === 0) return;
        this.host.document.selection.setSelectedShapes(picked, VisualStates.edgeSelected, false);
    }
}

/**
 * Re-picks a hole feature's center points on its stored face and returns the replacement
 * centers, or undefined when the user cancels (or the face no longer resolves).
 *
 * Rolled back to just before the feature like the other input-facing sessions: the face the
 * centers were captured on belongs to the hole's INPUT, and the final shape's copy of it is
 * already pierced by the holes themselves. The face ref is NOT re-picked — only the points are
 * — so the plane is resolved once (against the rolled-back input, the same frame `evaluate`
 * rebuilds) and the pick loops on it exactly as the hole command's point step does, sketch-point
 * binding included: the answer replaces BOTH the raw centers and the bound ones, so a binding
 * that should not survive the re-pick does not.
 *
 * No live preview and no count bar of its own: the pick is a point loop, so the shared
 * `runReselectSession` scaffold (built around `pickShape`) does not apply.
 */

/** What a hole-center (re-)pick answers with — the center set whole, both kinds. */
export interface HoleCentersPick {
    readonly points: [number, number][];
    readonly sketchPoints?: HoleSketchPoints;
}

export class HolePointsReselectSession {
    constructor(private readonly host: ReselectHost) {}

    async pick(
        feature: HoleFeatureData,
        featureIndex: number,
        controller: AsyncController,
    ): Promise<HoleCentersPick | undefined> {
        const document = this.host.document;
        // Deliberately ignores the boolean, as the edge session does: a failed rollback replay
        // keeps the full chain displayed, so the pick simply proceeds against it.
        this.host.setRollbackIndex(featureIndex);
        try {
            const shape = this.host.shape;
            if (!shape.isOk) return undefined;
            const scope = document.variables.evaluate().scope;
            const resolved = resolveHolePlane(feature.face, {
                document,
                host: this.host,
                input: shape.value,
                scope,
            });
            if (!resolved.isOk || resolved.value.face === undefined) {
                // The frozen-fingerprint fallback has no face to validate points against — a
                // lost face is re-picked by re-creating the feature, not by this session.
                PubSub.default.pub(
                    "showToast",
                    "error.default:{0}",
                    resolved.isOk ? "Hole face not found" : resolved.error,
                );
                return undefined;
            }
            const transform = this.host.worldTransform();
            const worldFrame = resolved.value.plane.transformed(transform);
            // The thunk's host-local copy is OURS to dispose (see `ResolvedHolePlane.face`);
            // the world copy made from it is the pick's, disposed below as before.
            const hostFace = resolved.value.face();
            try {
                const worldFace = hostFace.transformedMul(transform) as IFace;
                try {
                    return await this.pickPoints(document, worldFrame, worldFace, controller);
                } finally {
                    worldFace.dispose();
                }
            } finally {
                hostFace.dispose();
            }
        } finally {
            this.host.setRollbackIndex(undefined);
            document.selection.setSelectedNodes([this.host], false);
        }
    }

    /** The hole command's point loop: a click drops a center, Enter or the confirm bar ends it. */
    private async pickPoints(
        document: IDocument,
        worldFrame: Plane,
        worldFace: IFace,
        controller: AsyncController,
    ): Promise<HoleCentersPick | undefined> {
        document.selection.clearSelection();
        const points: [number, number][] = [];
        const bound: SketchPointSnap[] = [];
        let isConfirm = false;
        let cancelled = false;
        controller.onCancelled(() => (cancelled = true));
        while (true) {
            const stepController = new AsyncController();
            controller.onCancelled(() => stepController.cancel());
            const step = new PointOnPlaneStep(
                "prompt.select.holeCenters",
                (): PointSnapData => ({
                    dimension: Dimensions.D1D2D3,
                    plane: () => worldFrame,
                    // A center counts only where it lands on the face itself.
                    validator: (point: XYZ) =>
                        worldFace.intersectLine(worldFrame.project(point), worldFrame.normal, 1e-6) !==
                        undefined,
                    onKeyDown: (e) => {
                        isConfirm = e.code === "Space" || e.code === "Enter";
                    },
                }),
                false,
                true,
            );
            const data = await step.execute(document, stepController);
            if (data === undefined || stepController.result?.status !== "success") {
                if (cancelled) return undefined;
                const done = isConfirm || stepController.result?.status === "success";
                if (!done || (points.length === 0 && bound.length === 0)) return undefined;
                return {
                    points,
                    ...(bound.length === 0
                        ? {}
                        : {
                              sketchPoints: {
                                  sketchId: bound[0].sketchId,
                                  entityIds: bound.map((x) => x.entityId),
                              },
                          }),
                };
            }
            if (data.point === undefined) continue;
            // A pick snapped to a sketch point binds to it rather than adding a raw center —
            // the command's own contract, pinned to the first bound sketch. Re-picking an
            // already bound entity is a no-op pick: the loop asks again.
            const pixel = ViewUtils.viewPixelSize(data.view, data.point);
            const snap =
                pixel === undefined
                    ? undefined
                    : findSketchPointAt(
                          document,
                          worldFrame,
                          data.point,
                          pixel * Config.instance.SnapDistance,
                          bound[0]?.sketchId,
                      );
            if (snap !== undefined) {
                if (!bound.some((x) => x.entityId === snap.entityId)) bound.push(snap);
                continue;
            }
            points.push(holePointUV(worldFrame, data.point));
        }
    }
}

/**
 * Evaluates a feature list without touching the host's state (cache, errors, shape). Shapes
 * superseded by a later feature are disposed; the caller owns the returned shape.
 *
 * The tracked ids are threaded through the replay exactly as the body's own run threads them, so a
 * feature's stored refs resolve by IDENTITY here too. Without that they fall back to their
 * fingerprints, and an upstream edit can invalidate one: after a fillet's radius changes, the
 * tangent wall an Offset Face names no longer matches the fingerprint captured for it, and the
 * offset lands on whatever face scores nearest — measured, on a box, on the ROUND beside it, which
 * is a preview showing a shape the confirm would never build.
 *
 * What this deliberately does NOT replay of the real run (`ParametricBodyNode.evaluateChain`):
 * `followReferencedSketches` (a sketch's external refs are NOT re-resolved against the in-flight
 * timeline), `refreshConsumedTools` (a boolean tool derived from this body is read as its CURRENT
 * shape, not re-solved mid-chain), and the per-feature cache. For a chain without those the answer
 * is exact; with them it can diverge from the commit's rebuild in EITHER direction — a preview
 * showing a shape the confirm would never build, or the revolve rehearsal
 * (`reselectRevolveRefs`) vetoing a pick the commit would have accepted. The rehearsal is a
 * gate, so that window is the price of keeping it cheap; the commit still rebuilds truthfully
 * and reports on the feature row.
 */
export function evaluateChainSnapshot(host: ReselectHost, features: FeatureData[]): Result<IShape> {
    let input: IShape | undefined;
    let faceIds: (string | undefined)[] | undefined;
    let edgeIds: (string | undefined)[] | undefined;
    const scope = host.document.variables.evaluate().scope;
    // The SESSION rollback is ignored on purpose (the edited feature must be visible), but
    // the PERSISTED rollback bar is not: the real rebuild stops there, so the preview must
    // stop there too.
    const stop = Math.min(features.length, host.rollbackBarIndex ?? features.length);
    for (let index = 0; index < stop; index++) {
        const feature = features[index];
        // The same question the real rebuild asks (`isSuppressedByVariable`), minus its bookkeeping:
        // reading only `suppressed` left variable-suppressed features in this chain, so the faces
        // the gesture offered to pick were not the ones the chain would have built.
        //
        // Deliberately NOT the session's own rollback: the session opens one (`setRollbackIndex`)
        // so the feature being edited is visible here at all — honouring it would empty the preview.
        if (feature.suppressed || suppressionOf(feature, scope) === true) continue;
        const tracking: ShapeTracking = {
            inputFaceIds: faceIds ?? [],
            outputFaceIds: [],
            inputEdgeIds: edgeIds ?? [],
            outputEdgeIds: [],
        };
        const result = evaluateFeature(feature, {
            document: host.document,
            host,
            input,
            scope,
            tracking,
        });
        if (!result.isOk) {
            input?.dispose();
            return Result.err(result.error);
        }
        if (result.value !== input) input?.dispose();
        input = result.value;
        // A handler that cannot track leaves the output empty — ids stay undefined from there on
        // rather than being guessed (the same rule `evaluateAndCache` keeps).
        faceIds = tracking.outputFaceIds.length > 0 ? tracking.outputFaceIds : undefined;
        edgeIds = tracking.outputEdgeIds.length > 0 ? tracking.outputEdgeIds : undefined;
    }
    return input === undefined ? shapeFactory.combine([]) : Result.ok(input);
}
