// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type AsyncController,
    type IEdge,
    type IFace,
    type IVertex,
    isReferenceGeometryNode,
    PubSub,
    ShapeNode,
    ShapeTypes,
    type VisualShapeData,
} from "@chili3d/core";
import { isBodyTrackingNode } from "../features/bodyTracking";
import type { PatternPathSource } from "../features/feature";
import { reportSilentIdLoss } from "../features/idDiagnostics";
import { measuredPath, orderPathEdges } from "../features/patternPath";
import { captureProfileRef, type ProfileRef } from "../features/profileRef";
import { plainVec } from "../features/refGeometry";
import { idIsShared } from "../features/trackedId";
import type { VertexRef } from "../features/vertexRef";
import { capturePatternPathSource } from "./patternSources";
import { allFaceIds, type ReselectHost } from "./reselectShared";

export class PatternPathReselectSession {
    constructor(private readonly host: ReselectHost) {}

    async pick(featureIndex: number, controller: AsyncController): Promise<PatternPathSource | undefined> {
        const document = this.host.document;
        // Deliberately ignores the boolean, as the edge session does: a failed rollback replay
        // keeps the full chain displayed, so the pick simply proceeds against it.
        this.host.setRollbackIndex(featureIndex);
        try {
            document.selection.clearSelection();
            const picked = await document.picker.pickShape("prompt.select.path", controller, {
                shapeType: ShapeTypes.edge,
                multi: true,
                nodeFilter: { allow: (node) => node instanceof ShapeNode && !isReferenceGeometryNode(node) },
            });
            return verifiedPatternPath(picked);
        } finally {
            this.host.setRollbackIndex(undefined);
            document.selection.setSelectedNodes([this.host], false);
        }
    }
}

/**
 * The picked set as a replacement path, or undefined with the reason toasted. Nothing picked is
 * a cancel; anything else must be ONE connected, measurable chain before it replaces the stored
 * path — a bad set would otherwise break the body on the next rebuild, with the old path gone.
 */
function verifiedPatternPath(picked: readonly VisualShapeData[]): PatternPathSource | undefined {
    if (picked.length === 0) return undefined;
    const source = capturePatternPathSource(picked);
    if (source === undefined) {
        PubSub.default.pub("showToast", "error.default:{0}", "Select the path edges on one body");
        return undefined;
    }
    const chained = orderPathEdges(picked.map((shape) => shape.shape as unknown as IEdge));
    if (!chained.isOk) {
        PubSub.default.pub("showToast", "error.default:{0}", chained.error);
        return undefined;
    }
    const measured = measuredPath(chained.value);
    if (!measured.isOk) {
        PubSub.default.pub("showToast", "error.default:{0}", measured.error);
        return undefined;
    }
    return source;
}

/**
 * Re-picks an extrude's up-to-face target — a single face on any body — and returns the
 * replacement reference, or undefined when the user cancels.
 *
 * The body is rolled back to just before the extrude for the whole pick, as with the edge
 * session: a target on the host itself names a face of the extrude's INPUT on every rebuild,
 * and only the rolled-back shape offers exactly that geometry (the final shape also shows the
 * prism the extrude raised, whose faces carry this feature's scoped ids — capturing one of
 * those would store a ref that never resolves).
 *
 * No live preview and no selection bookkeeping, the `DirectionReselectSession` pattern: the
 * pick is a single click on a face.
 */
export class EndFaceReselectSession {
    constructor(private readonly host: ReselectHost) {}

    async pick(
        featureIndex: number,
        controller: AsyncController,
    ): Promise<{ nodeId: string; profile: ProfileRef } | undefined> {
        const document = this.host.document;
        // Deliberately ignores the boolean, as the edge session does: a failed rollback replay
        // keeps the full chain displayed, so the pick simply proceeds against it.
        this.host.setRollbackIndex(featureIndex);
        try {
            document.selection.clearSelection();
            const picked = await document.picker.pickShape("prompt.select.faces", controller, {
                shapeType: ShapeTypes.face,
                nodeFilter: { allow: (node) => node instanceof ShapeNode && !isReferenceGeometryNode(node) },
            });
            const data = picked[0];
            if (data === undefined) return undefined;
            const node = data.owner.node;
            if (!(node instanceof ShapeNode) || isReferenceGeometryNode(node)) return undefined;
            // The press-pull `source` contract: a WORLD-space fingerprint (its normal captured —
            // the parallel-plane exactness check reads it), with the tracked face id when the
            // picked body tracks ids.
            const world = data.shape.transformedMul(data.transform) as IFace;
            try {
                if (!isBodyTrackingNode(node)) {
                    return { nodeId: node.id, profile: captureProfileRef(world, undefined, undefined, true) };
                }
                const faceId = node.faceIdAt(data.indexes[0]);
                if (faceId === undefined) {
                    reportSilentIdLoss(node, "face", "a re-picked extrude end face has no tracked id");
                }
                return {
                    nodeId: node.id,
                    profile: captureProfileRef(world, faceId, idIsShared(allFaceIds(node), faceId), true),
                };
            } finally {
                world.dispose();
            }
        } finally {
            this.host.setRollbackIndex(undefined);
            document.selection.setSelectedNodes([this.host], false);
        }
    }
}

/**
 * Re-picks an extrude's up-to-vertex target — a single vertex on any body — and returns the
 * replacement reference, or undefined when the user cancels.
 *
 * Rolled back like `EndFaceReselectSession`, and the same single-click shape: vertices carry
 * no tracked ids, so the ref is the bare WORLD position (`vertexRef.ts`), re-matched to the
 * nearest vertex on every rebuild.
 */
export class EndVertexReselectSession {
    constructor(private readonly host: ReselectHost) {}

    async pick(
        featureIndex: number,
        controller: AsyncController,
    ): Promise<{ nodeId: string; vertex: VertexRef } | undefined> {
        const document = this.host.document;
        this.host.setRollbackIndex(featureIndex);
        try {
            document.selection.clearSelection();
            const picked = await document.picker.pickShape("prompt.select.vertexes", controller, {
                shapeType: ShapeTypes.vertex,
                nodeFilter: { allow: (node) => node instanceof ShapeNode && !isReferenceGeometryNode(node) },
            });
            const data = picked[0];
            if (data === undefined) return undefined;
            const node = data.owner.node;
            if (!(node instanceof ShapeNode) || isReferenceGeometryNode(node)) return undefined;
            const point = data.transform.ofPoint((data.shape as unknown as IVertex).point());
            return { nodeId: node.id, vertex: { point: plainVec(point) } };
        } finally {
            this.host.setRollbackIndex(undefined);
            document.selection.setSelectedNodes([this.host], false);
        }
    }
}

/**
 * Re-picks the chain edges of a rib and returns the replacement entity ids, or undefined when the
 * user cancels or picks nothing (a rib cannot have an empty chain, so an empty confirmation
 * cancels with a toast).
 *
 * No rollback, same reason as the path session: the picked edges live on the rib's SKETCH, whose
 * shape does not depend on this feature. The chain is named by the sketch's own entity ids, so
 * what is captured is the entity behind each picked edge — never the curve it currently happens
 * to be drawn as (see `ribChain.ts`).
 */
