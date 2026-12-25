// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type AsyncController,
    type IEdge,
    type IFace,
    type INodeVisual,
    PubSub,
    type ShapeNode,
    ShapeTypes,
    type VisualShapeData,
    VisualStates,
} from "@chili3d/core";
import { isBodyTrackingNode } from "../features/bodyTracking";
import { matchEdgesAnchored } from "../features/edgeMatcher";
import { captureEdgeRef, type EdgeRef } from "../features/edgeRef";
import type { SweepFeatureData } from "../features/feature";
import { allProfiles, profileEntitiesOf, sketchProfiles } from "../features/profileBuilder";
import { matchProfileIndexes } from "../features/profileMatcher";
import { captureProfileRef, type ProfileRef } from "../features/profileRef";
import { idIsShared } from "../features/trackedId";
import type { SketchNode } from "../sketch/sketchNode";
import { allEdgeIds, type ReselectHost, runReselectSession } from "./reselectShared";

type ProfilePickFeature = { readonly id: string; readonly profiles?: ProfileRef[] };

export class ProfileReselectSession {
    constructor(private readonly host: ReselectHost) {}

    async pick(
        feature: ProfilePickFeature,
        sketch: SketchNode,
        controller: AsyncController,
    ): Promise<ProfileRef[] | undefined> {
        const original = this.host.features;
        return runReselectSession(this.host, controller, {
            prompt: "prompt.select.faces",
            shapeType: ShapeTypes.face,
            targetNode: sketch,
            // An empty confirmation means "extrude every profile", which the caller
            // stores as no `profiles` at all.
            emptyIsCancel: false,
            preview: (selected) => this.preview(feature, sketch, selected),
            // Ahead of the preview subscription: preselecting here must not fire a
            // preview of the profiles it just selected.
            setup: () => {
                this.host.document.visual.update();
                this.preselect(feature, sketch);
            },
            capture: (picked) => picked.map((x) => captureProfileRef(x.shape as unknown as IFace)),
            teardown: () => this.host.setFeaturesEmitShapeChanged(original),
        });
    }

    /**
     * Live preview while re-picking: rebuilds with the selected faces as the feature's
     * profiles. An empty selection previews the whole sketch, matching what an empty
     * confirmation commits.
     */
    private preview(feature: ProfilePickFeature, sketch: SketchNode, selected: VisualShapeData[]): void {
        const faces = selected.filter((x) => x.owner.node === sketch);
        const profiles =
            faces.length > 0 ? faces.map((x) => captureProfileRef(x.shape as unknown as IFace)) : undefined;
        this.host.setFeaturesEmitShapeChanged(
            this.host.features.map((x) => (x.id === feature.id ? { ...x, profiles } : x)),
        );
        this.host.document.visual.update();
    }

    /** Selects the profiles the feature currently references so the pick starts from them. */
    private preselect(feature: ProfilePickFeature, sketch: SketchNode): void {
        if (feature.profiles === undefined || feature.profiles.length === 0) return;
        const profiles = sketchProfiles(sketch);
        if (!profiles.isOk) return;
        // A failed match is a common reason to re-pick; then there is nothing to preselect.
        const indexes = matchProfileIndexes(
            allProfiles(profiles.value),
            feature.profiles,
            profileEntitiesOf(profiles.value),
        );
        if (!indexes.isOk) return;
        // The profile mesh appends faces in the same outer-then-inner order, so a
        // matched position indexes into the face ranges directly.
        const ranges = sketch.mesh.faces?.range;
        if (ranges === undefined) return;
        const owner = this.host.document.visual.context.getVisual(sketch) as INodeVisual | undefined;
        if (owner === undefined) return;
        const picked: VisualShapeData[] = indexes.value.map((index) => ({
            owner,
            shape: ranges[index].shape,
            transform: owner.worldTransform(),
            indexes: [index],
        }));
        this.host.document.selection.setSelectedShapes(picked, VisualStates.faceSelected, false);
    }
}

/**
 * Re-picks the path edges of a sweep feature and returns the replacement refs, or
 * undefined when the user cancels or picks nothing (a sweep cannot have an empty path,
 * so an empty confirmation cancels with a toast).
 *
 * No rollback, same reason as the profile session: the picked edges live on the path
 * NODE, whose shape does not depend on this feature. Every selection change rebuilds
 * the body with the currently selected edges as the path, so the result previews live;
 * the original feature list is restored in `teardown`.
 */
export class PathReselectSession {
    constructor(private readonly host: ReselectHost) {}

    async pick(
        feature: SweepFeatureData,
        pathNode: ShapeNode,
        controller: AsyncController,
    ): Promise<EdgeRef[] | undefined> {
        const original = this.host.features;
        return runReselectSession(this.host, controller, {
            prompt: "prompt.select.path",
            shapeType: ShapeTypes.edge,
            targetNode: pathNode,
            emptyIsCancel: true,
            onEmptyPick: () => PubSub.default.pub("showToast", "toast.select.noSelected"),
            preview: (selected) => this.preview(feature, pathNode, selected),
            // Ahead of the preview subscription: preselecting here must not fire a
            // preview of the path it just selected.
            setup: () => {
                this.host.document.visual.update();
                this.preselect(feature, pathNode);
            },
            capture: (picked) => picked.map((x) => this.captureRef(pathNode, x)),
            teardown: () => this.host.setFeaturesEmitShapeChanged(original),
        });
    }

    /** The ref of one picked path edge, carrying the path node's tracked id when it has one. */
    private captureRef(pathNode: ShapeNode, picked: VisualShapeData): EdgeRef {
        const edge = picked.shape as unknown as IEdge;
        if (!isBodyTrackingNode(pathNode)) return captureEdgeRef(edge);
        const edgeId = pathNode.edgeIdAt(picked.indexes[0]);
        return captureEdgeRef(edge, edgeId, idIsShared(allEdgeIds(pathNode), edgeId));
    }

    /**
     * Live preview while re-picking: rebuilds with the selected edges as the feature's
     * path. An empty selection is no path at all — the last valid preview stays until
     * the teardown restores the original.
     */
    private preview(feature: SweepFeatureData, pathNode: ShapeNode, selected: VisualShapeData[]): void {
        const edges = selected
            .filter((x) => x.owner.node === pathNode && x.shape.shapeType === ShapeTypes.edge)
            .map((x) => this.captureRef(pathNode, x));
        if (edges.length === 0) return;
        this.host.setFeaturesEmitShapeChanged(
            this.host.features.map((x) =>
                x.id === feature.id && x.type === "sweep" ? { ...x, path: { ...x.path, edges } } : x,
            ),
        );
        this.host.document.visual.update();
    }

    /** Selects the edges the feature's path currently references so the pick starts from them. */
    private preselect(feature: SweepFeatureData, pathNode: ShapeNode): void {
        if (!pathNode.shape.isOk) return;
        const shape = pathNode.shape.value;
        // A failed match is a common reason to re-pick; then there is nothing to preselect.
        const matched = matchEdgesAnchored(shape, feature.path.edges, allEdgeIds(pathNode));
        if (!matched.isOk) return;
        // Mesh ranges enumerate edges in the same order as findSubShapes (both use
        // TopExp::MapShapes), so a matched position indexes into the ranges directly.
        const ranges = shape.mesh.edges?.range;
        if (ranges === undefined) return;
        const owner = this.host.document.visual.context.getVisual(pathNode) as INodeVisual | undefined;
        if (owner === undefined) return;
        const picked: VisualShapeData[] = matched.value.indexes.map((index) => ({
            owner,
            shape: ranges[index].shape,
            transform: owner.worldTransform(),
            indexes: [index],
        }));
        this.host.document.selection.setSelectedShapes(picked, VisualStates.edgeSelected, false);
    }
}

/**
 * Re-picks a mirror feature's plane — the datum quads or a planar face, the same pick the mirror
 * command ran — and returns the replacement ref, or undefined when the user cancels.
 *
 * The body is rolled back to just before the mirror for the whole pick, as with the face
 * sessions: a plane picked on the host itself is re-matched against the mirror's INPUT on every
 * rebuild, and only the rolled-back shape offers exactly that geometry (the final shape also
 * shows the mirrored half, whose faces carry the mirror's scoped ids — capturing one of those
 * would store a ref that never resolves).
 *
 * No live preview and no selection bookkeeping: the pick is a single click on a plane, so the
 * shared `runReselectSession` scaffold (built around `pickShape`) does not apply — the sketch
 * module's own `PlanePickHandler` drives it instead.
 */
