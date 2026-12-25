// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type AsyncController,
    debounce,
    type IDocument,
    type IEdge,
    type IFace,
    type INode,
    type INodeVisual,
    type IShape,
    Matrix4,
    PubSub,
    type Result,
    ShapeTypes,
    type VisualShapeData,
    VisualStates,
} from "@chili3d/core";
import type { IBodyTrackingNode } from "../features/bodyTracking";
import { matchEdgeIndexes } from "../features/edgeMatcher";
import { captureEdgeRef, type EdgeRef } from "../features/edgeRef";
import type { ChamferFeatureData, FeatureData, FilletFeatureData } from "../features/feature";
import { reportSilentIdLoss } from "../features/idDiagnostics";
import { captureProfileRef, type ProfileRef } from "../features/profileRef";
import { matchSourceFaceIndexes } from "../features/sourceFaceMatcher";
import { evaluateChainSnapshot } from "./reselectHoleChain";
import { type ReselectHost, runReselectSession } from "./reselectShared";

export class EdgeReselectSession {
    /** Temporary mesh of the live rebuild preview, shown over the rolled-back shape. */
    private _preview: number | undefined;

    constructor(private readonly host: ReselectHost) {}

    async pick(
        feature: FilletFeatureData | ChamferFeatureData,
        featureIndex: number,
        controller: AsyncController,
    ): Promise<EdgeRef[] | undefined> {
        const original = this.host.features;
        let active = true;
        const preview = debounce((selected: VisualShapeData[]) => {
            if (active) this.previewSelection(original, featureIndex, selected);
        }, 20);
        const owner = this.host.document.visual.context.getVisual(this.host);
        const shape = this.host.shape;
        const shapeType = shape.isOk ? shape.value.shapeType : undefined;

        return runReselectSession(this.host, controller, {
            prompt: "prompt.select.edges",
            shapeType: ShapeTypes.edge,
            targetNode: this.host,
            // Nothing picked is nothing to re-pick.
            emptyIsCancel: true,
            onEmptyPick: () => PubSub.default.pub("showToast", "toast.select.noSelected"),
            preview,
            setup: () => {
                // Deliberately ignores the boolean: a failed rollback replay keeps the
                // full chain displayed (discarding keeps shape and cache consistent),
                // so the pick simply proceeds against the unrolled shape.
                this.host.setRollbackIndex(featureIndex);
                if (owner !== undefined && shapeType !== undefined) {
                    this.host.document.visual.highlighter.addState(
                        owner,
                        VisualStates.faceTransparent,
                        shapeType,
                    );
                }
            },
            // Runs after the preview subscription, so the session opens with the preview
            // of the current edges already shown.
            preselect: () => this.preselect(feature),
            // Capture refs (including the stable edge id) while the rolled-back cache
            // still describes the shape the user picked from — after the teardown
            // restores the full chain, edgeIdAt would index the filleted shape, whose
            // edge order differs from the pre-feature one.
            capture: (picked) => picked.map((x) => this.captureRef(x)),
            teardown: () => {
                active = false;
                this.clearPreview();
                if (owner !== undefined && shapeType !== undefined) {
                    this.host.document.visual.highlighter.removeState(
                        owner,
                        VisualStates.faceTransparent,
                        shapeType,
                    );
                }
                this.host.setRollbackIndex(undefined);
            },
        });
    }

    /** The ref of one picked edge, warning when its tracked id went missing. */
    private captureRef(picked: VisualShapeData): EdgeRef {
        const edgeId = this.host.edgeIdAt(picked.indexes[0]);
        if (edgeId === undefined) {
            reportSilentIdLoss(this.host, "edge", "a re-picked fillet/chamfer edge has no tracked id");
        }
        return captureEdgeRef(picked.shape as unknown as IEdge, edgeId, this.host.edgeIdIsShared(edgeId));
    }

    private clearPreview(): void {
        if (this._preview === undefined) return;
        this.host.document.visual.context.removeMesh(this._preview);
        this._preview = undefined;
    }

    /**
     * Live preview while re-picking: applies the selected edges to the feature and
     * displays the fully evaluated chain as a temporary opaque mesh (temp meshes are not
     * pickable, so the session is unaffected). The rolled-back cache is still current,
     * so the captured refs match what the confirm path will store.
     */
    private previewSelection(
        original: FeatureData[],
        featureIndex: number,
        selected: VisualShapeData[],
    ): void {
        this.clearPreview();
        const edges = this.selectedEdgeRefs(selected);
        if (edges.length > 0) {
            const preview = original.map((x, i) => (i === featureIndex ? { ...x, edges } : x));
            const shape = evaluateChainSnapshot(this.host, preview);
            if (shape.isOk) this._preview = this.displayPreviewMesh(shape.value);
        }
        this.host.document.visual.update();
    }

    /** The refs of the selected shapes that are this host's edges. */
    private selectedEdgeRefs(selected: VisualShapeData[]): EdgeRef[] {
        // Upcast for the identity test: `owner.node` is a `VisualNode`, the host a
        // narrower interface — both are `INode`, which is what identity means here.
        return selected
            .filter((x) => (x.owner.node as INode) === this.host && x.shape.shapeType === ShapeTypes.edge)
            .map((x) => this.captureRef(x));
    }

    /**
     * Displays `shape` as a temporary mesh and returns its id, or undefined when it carries no
     * mesh data. The temp mesh renders in world space; the chain evaluates locally.
     */
    private displayPreviewMesh(shape: IShape): number | undefined {
        let previewShape = shape;
        const transform = this.host.worldTransform();
        if (!transform.equals(Matrix4.identity())) {
            previewShape = shape.transformedMul(transform);
        }
        try {
            const { faces, edges } = previewShape.mesh;
            const datas = [faces, edges].filter((x) => x !== undefined);
            return datas.length > 0 ? this.host.document.visual.context.displayMesh(datas) : undefined;
        } finally {
            previewShape.dispose();
            if (previewShape !== shape) shape.dispose();
        }
    }

    /** Selects the edges the feature currently references so the pick starts from them. */
    private preselect(feature: FilletFeatureData | ChamferFeatureData): void {
        const shape = this.host.shape;
        if (!shape.isOk) return;
        // A failed match is a common reason to re-pick; then there is nothing to preselect.
        const indexes = matchEdgeIndexes(shape.value, feature.edges);
        if (!indexes.isOk) return;
        // Mesh ranges enumerate edges in the same order as findSubShapes (both use
        // TopExp::MapShapes), so a matched position indexes into the ranges directly.
        // The range shapes also carry the sub-edge ids detection produces, which the
        // selection's toggle matching relies on.
        const ranges = shape.value.mesh.edges?.range;
        if (ranges === undefined) return;
        const owner = this.host.document.visual.context.getVisual(this.host) as INodeVisual | undefined;
        if (owner === undefined) return;
        const picked: VisualShapeData[] = indexes.value.map((index) => ({
            owner,
            shape: ranges[index].shape,
            transform: owner.worldTransform(),
            indexes: [index],
        }));
        this.host.document.selection.setSelectedShapes(picked, VisualStates.edgeSelected, false);
    }
}

/**
 * The body a face re-pick runs on and captures against: the host itself when the refs point at
 * its own chain input (a shell's openings, a draft's faces), and the `source` node when the
 * feature names faces of another body (a thicken's, a face-sourced press-pull's).
 *
 * Deliberately narrower than `ReselectHost`: the rollback and the feature-list write go to the
 * host for BOTH cases, so those must not be reachable from here.
 */
export interface FaceCaptureNode extends INode, IBodyTrackingNode {
    readonly document: IDocument;
    readonly shape: Result<IShape>;
    faceIdIsShared(id: string | undefined): boolean;
}

/**
 * The frame a feature's stored `ProfileRef`s are written and matched in: the body's own, or
 * world coordinates. A `source` ref (a thicken's, a face-sourced press-pull's) is matched against
 * the source node's WORLD geometry — see `resolveSourceFaces` — while a shell's and a draft's are
 * matched against `context.input` itself, so the two families need opposite handling at capture.
 */
export type RefFrame = "local" | "world";

/**
 * What a face re-pick needs to know about the feature it is re-picking: where its refs live, and
 * how a replacement set is written back into a copy of it (for the live preview). The session
 * itself stays free of feature shapes — a shell keeps its faces in `faces`, a thicken and a
 * press-pull in `source.profiles`, and only the caller has to know which.
 */
export interface FacePickTarget {
    /** The refs the feature currently carries, for the preselect. */
    readonly refs: readonly ProfileRef[];
    /** The same feature with `refs` replaced. */
    withRefs(feature: FeatureData, refs: ProfileRef[]): FeatureData;
    /**
     * Whether the capture stores the face's outward normal. True for a planar-only source (a
     * press-pull), false where a curved face is legitimate (a thicken, a shell) — the gate would
     * reject a legitimate re-match of one.
     */
    readonly captureNormal: boolean;
    /** Which frame `refs` live in — see `RefFrame`. */
    readonly refFrame: RefFrame;
    /** The body to pick on; defaults to the session's host. */
    readonly captureNode?: FaceCaptureNode;
}

/**
 * Re-picks the FACES a feature names on the body's own chain input — a shell's openings, a
 * thicken's source faces, a press-pull's extrude-from faces — and returns the replacement refs,
 * or undefined when the user cancels or picks nothing.
 *
 * Built like `EdgeReselectSession`, not like the profile one, because the refs point at the
 * feature's INPUT: the faces a shell opened do not exist in the final shape (a press-pull's
 * source face may be interior to the fused solid), so the body is rolled back to just before the
 * feature for the whole pick, and the capture runs while that cache is still current.
 */
export class FaceReselectSession {
    /** Temporary mesh of the live rebuild preview, shown over the rolled-back shape. */
    private _preview: number | undefined;

    constructor(private readonly host: ReselectHost) {}

    async pick(
        featureIndex: number,
        target: FacePickTarget,
        controller: AsyncController,
    ): Promise<ProfileRef[] | undefined> {
        // Where the pick runs and the refs are captured, as against where the feature lives: a
        // `source` feature's faces sit on ANOTHER body, and only that body's ids and frame can
        // name them (see `FaceCaptureNode`). The rollback and the re-selection stay on the host.
        const capture = target.captureNode ?? this.host;
        const original = this.host.features;
        let active = true;
        const preview = debounce((selected: VisualShapeData[]) => {
            if (active) this.previewSelection(original, featureIndex, target, capture, selected);
        }, 20);
        const owner = this.host.document.visual.context.getVisual(capture);
        const shape = capture.shape;
        const shapeType = shape.isOk ? shape.value.shapeType : undefined;

        return runReselectSession(this.host, controller, {
            prompt: "prompt.select.faces",
            shapeType: ShapeTypes.face,
            targetNode: capture,
            // Nothing picked is nothing to re-pick.
            emptyIsCancel: true,
            onEmptyPick: () => PubSub.default.pub("showToast", "toast.select.noSelected"),
            preview,
            setup: () => {
                // Deliberately ignores the boolean, as the edge session does: a failed rollback
                // replay keeps the full chain displayed, so the pick proceeds against it.
                this.host.setRollbackIndex(featureIndex);
                if (owner !== undefined && shapeType !== undefined) {
                    this.host.document.visual.highlighter.addState(
                        owner,
                        VisualStates.faceTransparent,
                        shapeType,
                    );
                }
            },
            preselect: () => this.preselect(target, capture),
            // Captured while the rolled-back cache still describes the shape the user picked from:
            // after the teardown, the face order belongs to the finished shape instead.
            capture: (picked) => picked.map((x) => this.captureRef(x, target, capture)),
            teardown: () => {
                active = false;
                this.clearPreview();
                if (owner !== undefined && shapeType !== undefined) {
                    this.host.document.visual.highlighter.removeState(
                        owner,
                        VisualStates.faceTransparent,
                        shapeType,
                    );
                }
                this.host.setRollbackIndex(undefined);
            },
        });
    }

    /** The ref of one picked face, warning when its tracked id went missing. */
    private captureRef(
        picked: VisualShapeData,
        target: FacePickTarget,
        capture: FaceCaptureNode,
    ): ProfileRef {
        const faceId = capture.faceIdAt(picked.indexes[0]);
        if (faceId === undefined) {
            reportSilentIdLoss(capture, "face", "a re-picked face has no tracked id");
        }
        const shared = capture.faceIdIsShared(faceId);
        // A pick reports the face in its owner's own frame plus the transform that carries it to
        // world, and which of the two the ref wants is the feature's own contract — see `RefFrame`.
        if (target.refFrame === "local") {
            return captureProfileRef(picked.shape as unknown as IFace, faceId, shared, target.captureNormal);
        }
        const world = picked.shape.transformedMul(picked.transform) as IFace;
        try {
            return captureProfileRef(world, faceId, shared, target.captureNormal);
        } finally {
            world.dispose();
        }
    }

    private clearPreview(): void {
        if (this._preview === undefined) return;
        this.host.document.visual.context.removeMesh(this._preview);
        this._preview = undefined;
    }

    /** Live preview while re-picking, the same way the edge session does it. */
    private previewSelection(
        original: FeatureData[],
        featureIndex: number,
        target: FacePickTarget,
        capture: FaceCaptureNode,
        selected: VisualShapeData[],
    ): void {
        this.clearPreview();
        const refs = this.selectedFaceRefs(selected, target, capture);
        if (refs.length > 0) {
            const preview = original.map((x, i) => (i === featureIndex ? target.withRefs(x, refs) : x));
            const shape = evaluateChainSnapshot(this.host, preview);
            if (shape.isOk) this._preview = this.displayPreviewMesh(shape.value);
        }
        this.host.document.visual.update();
    }

    /** The refs of the selected shapes that are the capture body's faces. */
    private selectedFaceRefs(
        selected: VisualShapeData[],
        target: FacePickTarget,
        capture: FaceCaptureNode,
    ): ProfileRef[] {
        // Upcast for the identity test: `owner.node` is a `VisualNode`, the capture body a
        // narrower interface — both are `INode`, which is what identity means here.
        return selected
            .filter((x) => (x.owner.node as INode) === capture && x.shape.shapeType === ShapeTypes.face)
            .map((x) => this.captureRef(x, target, capture));
    }

    /**
     * Displays `shape` as a temporary mesh and returns its id, or undefined when it carries no
     * mesh data. The temp mesh renders in world space; the chain evaluates locally.
     */
    private displayPreviewMesh(shape: IShape): number | undefined {
        let previewShape = shape;
        const transform = this.host.worldTransform();
        if (!transform.equals(Matrix4.identity())) {
            previewShape = shape.transformedMul(transform);
        }
        try {
            const { faces, edges } = previewShape.mesh;
            const datas = [faces, edges].filter((x) => x !== undefined);
            return datas.length > 0 ? this.host.document.visual.context.displayMesh(datas) : undefined;
        } finally {
            previewShape.dispose();
            if (previewShape !== shape) shape.dispose();
        }
    }

    /** Selects the faces the feature currently references so the pick starts from them. */
    private preselect(target: FacePickTarget, capture: FaceCaptureNode): void {
        const shape = capture.shape;
        if (!shape.isOk) return;
        const owner = this.host.document.visual.context.getVisual(capture) as INodeVisual | undefined;
        if (owner === undefined) return;
        const faces = shape.value.findSubShapes(ShapeTypes.face) as IFace[];
        const owned: IFace[] = [];
        try {
            // The refs are matched in the frame they were stored in: a `source` ref is a world
            // fingerprint, so the candidate faces have to be carried there first — the same thing
            // `resolveSourceFaces` does on the evaluate side.
            const matched = matchSourceFaceIndexes(
                this.refFrameFaces(faces, target, owner, owned),
                faces.map((_, index) => capture.faceIdAt(index)),
                [...target.refs],
            );
            // A failed match is a common reason to re-pick; then there is nothing to preselect.
            if (!matched.isOk) return;
            // Mesh ranges enumerate faces in the same order as findSubShapes (both use
            // TopExp::MapShapes), so a matched position indexes into the ranges directly — and the
            // selection wants the LOCAL shape with its transform, whatever frame the match used.
            const ranges = shape.value.mesh.faces?.range;
            if (ranges === undefined) return;
            const picked: VisualShapeData[] = matched.value.indexes.map((index) => ({
                owner,
                shape: ranges[index].shape,
                transform: owner.worldTransform(),
                indexes: [index],
            }));
            this.host.document.selection.setSelectedShapes(picked, VisualStates.faceSelected, false);
        } finally {
            owned.forEach((x) => {
                x.dispose();
            });
        }
    }

    /** `faces` in the frame `target`'s refs are stored in; anything allocated lands in `owned`. */
    private refFrameFaces(
        faces: IFace[],
        target: FacePickTarget,
        owner: INodeVisual,
        owned: IFace[],
    ): IFace[] {
        if (target.refFrame === "local") return faces;
        const transform = owner.worldTransform();
        if (transform.equals(Matrix4.identity())) return faces;
        const world = faces.map((face) => face.transformedMul(transform) as IFace);
        owned.push(...world);
        return world;
    }
}

/**
 * Re-picks the profiles of an extrude or sweep feature and returns the replacement
 * refs, or undefined when the user cancels. An empty confirmation means "use every
 * profile", which the caller stores as no `profiles` at all.
 *
 * No rollback is needed here — unlike edge features, the picked faces live on the
 * sketch, whose shape does not depend on this feature. Every selection change rebuilds
 * the body with the currently selected faces (history disabled), so the result previews
 * live; the original list is restored in `finally`. A FAILED rebuild keeps the last good
 * shape on screen — indistinguishable from "the pick is fine" — but says so itself: the
 * rebuild goes through `ShapeNode.setShape`, whose error surface (`displayError`) reports
 * it.
 */
/**
 * The profile-carrying slice of an extrude or sweep feature — what a profile re-pick
 * identifies (`id`) and reads/previews (`profiles`).
 */
