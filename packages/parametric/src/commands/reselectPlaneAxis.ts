// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type AsyncController,
    CurveUtils,
    type IEdge,
    isReferenceGeometryNode,
    LineEdgeFilter,
    ShapeNode,
    ShapeTypes,
} from "@chili3d/core";
import { isBodyTrackingNode } from "../features/bodyTracking";
import { captureEdgeRef, type EdgeRef } from "../features/edgeRef";
import type { NeutralPlaneRef, PatternLineSource, RevolveFeatureData } from "../features/feature";
import { reportSilentIdLoss } from "../features/idDiagnostics";
import { plainVec } from "../features/refGeometry";
import { idIsShared } from "../features/trackedId";
import { captureNeutralPlane, PlanePickHandler } from "../sketch/commands/planePickHandler";
import { bridgedRound } from "./bridgedRound";
import { allEdgeIds, type ReselectHost } from "./reselectShared";

export class PlaneReselectSession {
    constructor(private readonly host: ReselectHost) {}

    async pick(featureIndex: number, controller: AsyncController): Promise<NeutralPlaneRef | undefined> {
        const document = this.host.document;
        // Deliberately ignores the boolean, as the edge session does: a failed rollback replay
        // keeps the full chain displayed, so the pick simply proceeds against it.
        this.host.setRollbackIndex(featureIndex);
        try {
            document.selection.clearSelection();
            const handler = new PlanePickHandler(document, controller);
            await document.picker.pickAsync(
                handler,
                "prompt.select.plane",
                controller,
                "none",
                "select.default",
            );
            const result = handler.result;
            handler.dispose();
            document.selection.clearSelection();
            return result === undefined ? undefined : captureNeutralPlane(document, result)?.ref;
        } finally {
            this.host.setRollbackIndex(undefined);
            document.selection.setSelectedNodes([this.host], false);
        }
    }
}

/**
 * Re-picks a pattern's direction/axis edge — a single line edge on any body, the same pick the
 * pattern commands run — and returns the replacement source, or undefined when the user cancels.
 *
 * The body is rolled back to just before the pattern for the whole pick, as with the edge
 * session: a direction picked on the host itself is re-matched against the pattern's INPUT on
 * every rebuild, and only the rolled-back shape offers exactly that geometry (the final shape
 * also shows the copies, whose edges carry the pattern's scoped ids — capturing one of those
 * would store a ref that never resolves).
 *
 * No live preview and no count bar: the pick is a single click on an edge, so the shared
 * `runReselectSession` scaffold (built around a multi-pick) does not apply.
 */
export class DirectionReselectSession {
    constructor(private readonly host: ReselectHost) {}

    async pick(featureIndex: number, controller: AsyncController): Promise<PatternLineSource | undefined> {
        const document = this.host.document;
        // Deliberately ignores the boolean, as the edge session does: a failed rollback replay
        // keeps the full chain displayed, so the pick simply proceeds against it.
        this.host.setRollbackIndex(featureIndex);
        try {
            document.selection.clearSelection();
            // A per-pick controller: `reselectPatternLines` picks direction and direction2 in
            // sequence off ONE caller controller — see `bridgedRound`.
            const round = bridgedRound(controller);
            const picked = await document.picker.pickShape("prompt.select.lineEdge", round, {
                shapeType: ShapeTypes.edge,
                shapeFilter: new LineEdgeFilter(),
                nodeFilter: { allow: (node) => node instanceof ShapeNode && !isReferenceGeometryNode(node) },
            });
            const data = picked[0];
            if (data === undefined) return undefined;
            const node = data.owner.node;
            if (!(node instanceof ShapeNode) || isReferenceGeometryNode(node)) return undefined;
            const edge = data.shape as unknown as IEdge;
            if (!isBodyTrackingNode(node)) return { nodeId: node.id, edge: captureEdgeRef(edge) };
            const edgeId = node.edgeIdAt(data.indexes[0]);
            if (edgeId === undefined) {
                reportSilentIdLoss(node, "edge", "a re-picked pattern direction edge has no tracked id");
            }
            return {
                nodeId: node.id,
                edge: captureEdgeRef(edge, edgeId, idIsShared(allEdgeIds(node), edgeId)),
            };
        } finally {
            this.host.setRollbackIndex(undefined);
            document.selection.setSelectedNodes([this.host], false);
        }
    }
}

/**
 * Re-picks a revolve's axis — a single line edge on any body, the same pick the revolve
 * command runs — and returns the replacement source, or undefined when the user cancels.
 *
 * The body is rolled back to just before the revolve for the whole pick, as with the
 * direction session: an axis on the host itself names an edge of the revolve's INPUT on
 * every rebuild (`axisFromInput` in features/revolve.ts), and only the rolled-back shape
 * offers exactly that geometry.
 *
 * Beside the live `axisSource` ref the feature keeps a world-space snapshot as its
 * fallback, so the pick answers BOTH — captured from the picked edge exactly as the
 * revolve command captures it at creation. Left stale, deleting the new source would
 * resurrect the axis the user just replaced.
 */
export class AxisReselectSession {
    constructor(private readonly host: ReselectHost) {}

    async pick(
        featureIndex: number,
        controller: AsyncController,
    ): Promise<{ nodeId: string; edge: EdgeRef; axis: RevolveFeatureData["axis"] } | undefined> {
        const document = this.host.document;
        // Deliberately ignores the boolean, as the edge session does: a failed rollback replay
        // keeps the full chain displayed, so the pick simply proceeds against it.
        this.host.setRollbackIndex(featureIndex);
        try {
            document.selection.clearSelection();
            // A per-pick controller: `reselectRevolveRefs` runs the profile pick first, and
            // its confirm settles the caller's controller — see `bridgedRound`.
            const round = bridgedRound(controller);
            const picked = await document.picker.pickShape("prompt.select.axis", round, {
                shapeType: ShapeTypes.edge,
                shapeFilter: new LineEdgeFilter(),
                nodeFilter: { allow: (node) => node instanceof ShapeNode && !isReferenceGeometryNode(node) },
            });
            const data = picked[0];
            if (data === undefined) return undefined;
            const node = data.owner.node;
            if (!(node instanceof ShapeNode) || isReferenceGeometryNode(node)) return undefined;
            const edge = data.shape as unknown as IEdge;
            const basis = edge.curve.basisCurve;
            // The LineEdgeFilter admits nothing else; this narrows the type.
            if (!CurveUtils.isLine(basis)) return undefined;
            const axis = {
                point: plainVec(data.transform.ofPoint(edge.startPoint())),
                direction: plainVec(data.transform.ofVector(basis.direction)),
            };
            if (!isBodyTrackingNode(node)) return { nodeId: node.id, edge: captureEdgeRef(edge), axis };
            const edgeId = node.edgeIdAt(data.indexes[0]);
            if (edgeId === undefined) {
                reportSilentIdLoss(node, "edge", "a re-picked revolve axis edge has no tracked id");
            }
            return {
                nodeId: node.id,
                edge: captureEdgeRef(edge, edgeId, idIsShared(allEdgeIds(node), edgeId)),
                axis,
            };
        } finally {
            this.host.setRollbackIndex(undefined);
            document.selection.setSelectedNodes([this.host], false);
        }
    }
}

/**
 * Re-picks a curve pattern's path — a multi-edge chain on any one body, the same pick the
 * command runs — and returns the replacement source, or undefined when the user cancels.
 *
 * The body is rolled back to just before the pattern for the whole pick, as with the line
 * session: a path picked on the host itself is re-matched against the pattern's INPUT on every
 * rebuild, and only the rolled-back shape offers exactly that geometry.
 */
