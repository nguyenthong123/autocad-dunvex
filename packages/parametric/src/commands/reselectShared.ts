// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type AsyncController,
    type I18nKeys,
    type IDocument,
    type INode,
    type IShape,
    type Matrix4,
    type Result,
    type ShapeNode,
    type ShapeType,
    ShapeTypes,
    type VisualShapeData,
} from "@chili3d/core";
import { type IBodyTrackingNode, isBodyTrackingNode } from "../features/bodyTracking";
import type { FeatureData } from "../features/feature";
import { bridgedRound } from "./bridgedRound";

/**
 * The re-pick sessions behind `ParametricBodyNode.reselectShapes`: a feature row's
 * "reselect" menu starts `ReselectFeatureCommand`, which drives one of these.
 *
 * Why they live outside the body node: they are interaction, not model. They own the
 * picker, the selection, the highlighter and a temporary preview mesh — the body node
 * is a document-model class and must not reach into any of those. Keeping the sessions
 * here also mirrors the package's other interactive picks (`ValueArrowPickHandler`).
 */

/**
 * The body surface these sessions drive. `ParametricBodyNode` satisfies it
 * structurally; naming the dependency here keeps it explicit and one-directional —
 * this module never imports the node class, so there is no import cycle.
 */
export interface ReselectHost extends INode, IBodyTrackingNode {
    readonly document: IDocument;
    readonly features: FeatureData[];
    readonly shape: Result<IShape>;
    worldTransform(): Matrix4;
    setFeaturesEmitShapeChanged(features: FeatureData[]): void;
    setRollbackIndex(index: number | undefined): boolean;
    /** The persisted rollback-bar position (the session rollback is separate). */
    readonly rollbackBarIndex?: number;
    edgeIdIsShared(id: string | undefined): boolean;
    faceIdIsShared(id: string | undefined): boolean;
}

/**
 * What a re-pick session has to supply; the scaffold around it — selection and history
 * handling, the pick call, the preview subscription and the teardown — is shared (see
 * `runReselectSession`).
 */
export interface ReselectPickSpec<TRef> {
    prompt: I18nKeys;
    shapeType: ShapeType;
    /** The pick is restricted to this node. */
    targetNode: INode;
    /** Session state to open before the pick, ahead of the preview subscription. */
    setup?(): void;
    /** Runs on every selection change while the session is open. */
    preview(selected: VisualShapeData[]): void;
    /** Runs after the preview subscription: a preselect in here previews immediately. */
    preselect?(): void;
    /** Maps what was picked to the refs the caller stores; runs before `teardown`. */
    capture(picked: VisualShapeData[]): TRef[];
    /** Undoes `setup` and drops anything the session displayed. */
    teardown?(): void;
    /**
     * Whether an empty pick cancels. Edges: yes, there is no "no edges" answer. Profiles:
     * no — an empty confirmation means "every profile", which the caller stores as none.
     */
    emptyIsCancel: boolean;
    /**
     * Runs when the user confirms without picking anything and `emptyIsCancel` turns that
     * into a cancel — the place to say why nothing happened. Confirming is reachable with
     * nothing selected (the selection control only counts, it does not gate the button),
     * so this is a real path, not a defensive one.
     */
    onEmptyPick?(): void;
}

/**
 * Drives one re-pick session end to end. The node selection goes first because a selected
 * node tints every edge and would drown the pick highlight; history is disabled for the
 * session so a re-pick does not land in the undo stack on its own.
 *
 * `capture` deliberately runs before `teardown`: the edge session has to read its refs
 * while the rolled-back cache still describes the shape the user picked from.
 */
export async function runReselectSession<TRef>(
    host: ReselectHost,
    controller: AsyncController,
    spec: ReselectPickSpec<TRef>,
): Promise<TRef[] | undefined> {
    const selection = host.document.selection;
    selection.clearSelection();
    const history = host.document.history;
    const historyWasDisabled = history.disabled;
    history.disabled = true;
    let cancelled = false;
    const preview = (selected: VisualShapeData[]) => spec.preview(selected);
    try {
        spec.setup?.();
        selection.onShapeChanged.sub(preview);
        spec.preselect?.();
        // A per-pick controller: two sessions can run off ONE caller controller (the
        // sweep's profile pick, then its path pick) — see `bridgedRound`.
        const round = bridgedRound(controller);
        round.onCancelled(() => (cancelled = true));
        const picked = await host.document.picker.pickShape(spec.prompt, round, {
            shapeType: spec.shapeType,
            multi: true,
            nodeFilter: { allow: (node) => node === spec.targetNode },
        });
        if (cancelled) return undefined;
        if (spec.emptyIsCancel && picked.length === 0) {
            spec.onEmptyPick?.();
            return undefined;
        }
        return spec.capture(picked);
    } finally {
        selection.onShapeChanged.remove(preview);
        spec.teardown?.();
        history.disabled = historyWasDisabled;
        selection.setSelectedNodes([host], false);
    }
}

/**
 * Re-picks the edges of a fillet/chamfer and returns the replacement refs, or undefined when
 * the user cancels or picks nothing.
 *
 * - **Why the body is rolled back** to just before the feature, for the whole pick: the stored
 *   refs were captured from that pre-feature geometry, and the filleted/chamfered edges do not
 *   exist in the final shape.
 * - **The rollback is runtime-only** (the body's `setRollbackIndex`), so the feature list and
 *   the undo history stay untouched.
 * - **Preview.** A live selection change previews the full chain with the newly picked edges as
 *   a temporary mesh, and the body's own faces are made transparent for the session so they do
 *   not fight that mesh — the same treatment the shell command gives its target body.
 */

/** The path node's per-edge tracked ids (findSubShapes order); empty when it does not track. */ export function allEdgeIds(
    pathNode: ShapeNode,
): (string | undefined)[] {
    if (!isBodyTrackingNode(pathNode) || !pathNode.shape.isOk) return [];
    const edges = pathNode.shape.value.findSubShapes(ShapeTypes.edge);
    return edges.map((_, index) => pathNode.edgeIdAt(index));
}

/** The node's per-face tracked ids (findSubShapes order); empty when it does not track. */
export function allFaceIds(node: ShapeNode): (string | undefined)[] {
    if (!isBodyTrackingNode(node) || !node.shape.isOk) return [];
    const faces = node.shape.value.findSubShapes(ShapeTypes.face);
    return faces.map((_, index) => node.faceIdAt(index));
}
