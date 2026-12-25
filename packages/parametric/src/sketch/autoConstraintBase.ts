// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    ConstraintKind,
    entityPointCount,
    pointRefKey,
    type SketchConstraintData,
    type SketchEntityData,
    type SketchEntityType,
    type SketchPointRef,
} from "./sketchModel";
import type { SketchSolver } from "./solver";
import { INCIDENCE_KINDS } from "./solverEntities";

export const DEFAULT_ANGLE_TOLERANCE_DEG = 5;

export interface AutoConstraintOptions {
    /** Snap distance (sketch-plane units) for endpoint-on-endpoint coincidence. */
    pointTolerance: number;
    /** Snap distance for point-on-curve (line, axis, circle, arc); defaults to `pointTolerance`. */
    lineTolerance?: number;
    /** A line within this angle of an axis gets a Horizontal/Vertical constraint. */
    angleToleranceDeg?: number;
}

/**
 * Every point key `ref`'s own mirror already speaks for: the points it is mirrored with,
 * the axis they are mirrored about, and whatever that mirror's coincidences join to them —
 * walked outwards until no symmetry or coincidence of the mirror reaches further. A
 * symmetry names both sides, so one hop from `ref` covers the source as well as the copy,
 * and the walk re-enters only through the mirror's own ties.
 *
 * A drag of `ref` must not infer onto any of them. Those relations are the mirror's own,
 * and restating one is exactly how a coincidence folds two symmetric rows into a
 * duplicate: garlic removes a coincidence by substituting its two parameters for one, so
 * tying a pair the symmetry already answers for makes their rows identical.
 *
 * Walking the relations, rather than collecting every symmetry that shares an axis, is
 * what keeps a second mirror about the same line out: it holds no tie this walk reaches,
 * so its points stay ordinary targets. Geometry outside the mirror is left alone for the
 * same reason — dragging mirrored geometry onto something unrelated is still a real
 * inference, and only a mirror's own targets are shut.
 */
export function mirrorPeers(solver: SketchSolver, ref: SketchPointRef): Set<string> {
    const symmetries = solver.toData().constraints.filter((c) => c.kind === ConstraintKind.Symmetric);
    const peers = new Set<string>();
    const work: SketchPointRef[] = [ref, ...solver.coincidentGroup(ref)];
    for (let point = work.pop(); point !== undefined; point = work.pop()) {
        const key = pointRefKey(point);
        if (peers.has(key)) continue;
        peers.add(key);
        for (const symmetry of symmetries) {
            const [first, second, ...axis] = symmetry.refs;
            if (pointRefKey(first) !== key && pointRefKey(second) !== key) continue;
            // the axis is a target but no stepping stone: every mirror about that line
            // names it, so walking through it would gather them all back into one
            for (const axisRef of axis) peers.add(pointRefKey(axisRef));
            work.push(first, second);
        }
        // a mirror ties whole entities, not single points, so one point of a copy puts its
        // siblings in reach — the corner a mirror wrote no symmetry of its own for, and
        // the line/arc/circle the snap would otherwise land on
        work.push(...ownPointRefs(solver, point));
        // a shared corner is one point on the constraint graph but several refs, and a
        // snap can land on any of them
        work.push(...solver.coincidentGroup(point));
    }
    return peers;
}

/**
 * Point refs of an entity that participate in snapping: every point it exposes —
 * line endpoints, circle center, arc center/start/end. The centers snap like any
 * other point, so a circle drawn onto a center is concentric by constraint.
 */
export function snappablePointIndices(entity: Pick<SketchEntityData, "type" | "params">): number[] {
    return Array.from({ length: entityPointCount(entity) }, (_, pointIndex) => pointIndex);
}

/**
 * The rows that already hold a point where it is on geometry outside its own entity.
 * `INCIDENCE_KINDS` is the incidence family, and the midpoint is one of these for this
 * purpose even though the solver files it elsewhere: garlic measures it along the segment
 * between the two ends rather than as a point against a curve (which is why
 * `coincidenceRefusal` asks after it on its own), but a point at a line's middle *is* on that
 * line, so a point-on-line onto the same line says nothing the midpoint does not. Left out, a
 * dragged point the midpoint holds within reach of its own line picks a second row up on every
 * settle — and a silent one: `diagnose` calls that pair neither a conflict nor a redundancy.
 *
 * One such row is as good as another: the guard is per point, not per entity, which is the
 * reading the incidence family already gets — a point already held by an incidence takes no
 * further curve snap either, whichever curve that incidence is on.
 */
const HELD_ON_GEOMETRY_KINDS: readonly ConstraintKind[] = [...INCIDENCE_KINDS, ConstraintKind.Midpoint];

/**
 * Whether `ref` is already pinned to a curve by such a row. The arc's own structural
 * PointOnArc does not count — it pins the point to nothing but the arc it already belongs to.
 */
export function hasIncidence(solver: SketchSolver, ref: SketchPointRef): boolean {
    return solver.hasIncidenceOn(ref, HELD_ON_GEOMETRY_KINDS);
}

/**
 * A magnetic snap target for a dragged point: the geometry the position resolves
 * onto, with the point refs the matching incidence constraint is built from. The
 * `curve` variant covers the ellipse and the free curves: their PointOn kinds
 * read the curve's entity id alone (`refs[1]`), so one ref carries them all.
 */
export type DragSnap =
    | { kind: "point"; point: SketchPointRef; position: [number, number] }
    | { kind: "line"; lineRefs: [SketchPointRef, SketchPointRef]; position: [number, number] }
    | { kind: "circle"; circleRef: SketchPointRef; position: [number, number] }
    | { kind: "arc"; arcRefs: [SketchPointRef, SketchPointRef]; position: [number, number] }
    | { kind: "curve"; constraintKind: ConstraintKind; curveRef: SketchPointRef; position: [number, number] };

/** Result of a magnetic snap probe: the position to resolve to, plus the target for feedback. */
export interface DragSnapResult {
    position: [number, number];
    /** The snap target, undefined when nothing snapped. */
    snap?: DragSnap;
    /**
     * Tangency the probe's own entity would be given — the hint shows this icon in
     * place of the snap's, see `snapPosition`.
     */
    tangentKind?: ConstraintKind;
}

/** The constraint a snapped point would add, refs in garlic's layout. */
export function snapConstraint(ref: SketchPointRef, snap: DragSnap): Omit<SketchConstraintData, "id"> {
    const kind = snapConstraintKind(snap);
    switch (snap.kind) {
        case "point":
            return { kind, refs: [ref, snap.point] };
        case "line":
            return { kind, refs: [ref, ...snap.lineRefs] };
        case "circle":
            return { kind, refs: [ref, snap.circleRef] };
        case "arc":
            return { kind, refs: [ref, ...snap.arcRefs] };
        case "curve":
            return { kind, refs: [ref, snap.curveRef] };
    }
}

/** The constraint kind a snap adds — what the feedback badge shows. */
export function snapConstraintKind(snap: DragSnap): ConstraintKind {
    return snap.kind === "curve" ? snap.constraintKind : SNAP_KINDS[snap.kind];
}

const SNAP_KINDS: Record<Exclude<DragSnap["kind"], "curve">, ConstraintKind> = {
    point: ConstraintKind.P2PCoincident,
    line: ConstraintKind.PointOnLine,
    circle: ConstraintKind.PointOnCircle,
    arc: ConstraintKind.PointOnArc,
};

/**
 * The entity a snap highlights, or undefined for a snapped point: it marks the
 * spot itself rather than the geometry it lands on.
 */
export function snapTargetEntityId(snap: DragSnap): number | undefined {
    switch (snap.kind) {
        case "point":
            return undefined;
        case "line":
            return snap.lineRefs[0].entityId;
        case "circle":
            return snap.circleRef.entityId;
        case "arc":
            return snap.arcRefs[0].entityId;
        case "curve":
            return snap.curveRef.entityId;
    }
}

/**
 * The entity a probe would complete, in sketch uv — the subject of the drawing
 * hint's tangency check. It has no id: nothing of it exists in the solver yet.
 */
export interface TentativeEntity {
    type: SketchEntityType;
    params: number[];
}

/** Every point ref of `ref`'s own entity — the sibling set the collapse guard checks. */
export function ownPointRefs(solver: SketchSolver, ref: SketchPointRef): SketchPointRef[] {
    const entity = solver.entity(ref.entityId);
    if (entity === undefined) return [ref];
    return snappablePointIndices(entity).map((pointIndex) => ({ entityId: ref.entityId, pointIndex }));
}

export interface SnapCandidate {
    ref: SketchPointRef;
    position: [number, number];
}
