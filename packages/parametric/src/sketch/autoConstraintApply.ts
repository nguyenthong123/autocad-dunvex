// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type AutoConstraintOptions,
    DEFAULT_ANGLE_TOLERANCE_DEG,
    type DragSnap,
    type DragSnapResult,
    mirrorPeers,
    snapConstraint,
    snappablePointIndices,
    type TentativeEntity,
} from "./autoConstraintBase";
import {
    alignToAxis,
    collapsesOntoShapePoint,
    nearestCandidate,
    nearestLineOrAxisSnap,
    nearestTangency,
    snapToTangency,
} from "./autoSnapGeometry";
import {
    findDragSnap,
    findPointSnap,
    nearestCurveSnap,
    snapCandidates,
    snapToExistingCurves,
    snapToExistingLines,
    snapToExistingPoints,
} from "./autoSnapSearch";
import { ConstraintKind, type SketchConstraintData, type SketchPointRef } from "./sketchModel";
import type { SketchSolver } from "./solver";
import { coincidenceRefusal, snapTargetEntities, subsumedIncidenceIds } from "./solverEntities";

/**
 * Applies automatic constraints to a freshly created entity:
 * - every point it exposes (line endpoints, circle center, arc center/start/end)
 *   near the origin or an existing point is snapped onto it and coincident-linked;
 * - a point not so snapped that sits near an existing line, circle, arc or the
 *   sketch axes is snapped onto it with the matching incidence constraint;
 * - near-horizontal / near-vertical lines get a Horizontal / Vertical constraint;
 * - an entity already (near-)tangent to a line, circle, arc or axis gets the
 *   matching tangent constraint.
 * `pointIndices` narrows that to the points listed — a command whose entity has points the
 * *tool* derived (a projected probe) passes the ones the user actually placed, so no snap can
 * pull a derived point off the shape the derivation just put it on.
 *
 * Returns the added constraints. Call `solve` afterwards.
 */
export function applyAutoConstraints(
    solver: SketchSolver,
    entityId: number,
    options: AutoConstraintOptions,
    pointIndices?: readonly number[],
): Omit<SketchConstraintData, "id">[] {
    const added: Omit<SketchConstraintData, "id">[] = [];
    const entity = solver.entities().find((x) => x.id === entityId);
    if (entity === undefined) return added;

    const refs: SketchPointRef[] = (pointIndices ?? snappablePointIndices(entity)).map((pointIndex) => ({
        entityId,
        pointIndex,
    }));

    const curveTolerance = options.lineTolerance ?? options.pointTolerance;
    snapToExistingPoints(solver, refs, options.pointTolerance, added);
    snapToExistingLines(solver, refs, curveTolerance, added);
    snapToExistingCurves(solver, refs, curveTolerance, added);
    if (entity.type === "line") {
        alignToAxis(
            solver,
            refs as [SketchPointRef, SketchPointRef],
            options.angleToleranceDeg ?? DEFAULT_ANGLE_TOLERANCE_DEG,
            added,
        );
    }
    snapToTangency(solver, entityId, options.pointTolerance, added);
    return added;
}

/**
 * Magnetic snap probe for a point dragged to `target`: the nearest existing point,
 * line/axis or circle/arc within tolerance. Purely positional — no constraint is
 * added; pass `position` to `dragTo` for live feedback, use `snap` to highlight
 * the target, and call `applyDragAutoConstraints` once the drag settles to make
 * the snap stick.
 */
export function dragSnapPosition(
    solver: SketchSolver,
    ref: SketchPointRef,
    target: [number, number],
    options: AutoConstraintOptions,
): DragSnapResult {
    const snap = findDragSnap(solver, ref, target, options);
    return snap === undefined ? { position: target } : { position: snap.position, snap };
}

/**
 * Snaps an arbitrary probe position (a point being drawn) to the nearest existing
 * point/origin, line/axis or circle/arc. `tentative` hands over the entity the
 * probe would complete, which is judged for tangency: `tangentKind` comes back set
 * when that entity would be given a tangent constraint, for the hint to show the
 * tangent icon in place of the snap's own. Used by the drawing commands' point
 * step for live snap feedback before the entity is committed.
 */
export function snapPosition(
    solver: SketchSolver,
    probe: [number, number],
    options: AutoConstraintOptions,
    tentative?: (position: [number, number]) => TentativeEntity | undefined,
): DragSnapResult {
    // one enumeration per probe: the table is passed down to every snap helper
    const entities = snapTargetEntities(solver);
    let snap: DragSnap | undefined;
    if (options.pointTolerance > 0) {
        const nearest = nearestCandidate(snapCandidates(solver, entities), probe, options.pointTolerance);
        if (nearest !== undefined) snap = { kind: "point", point: nearest.ref, position: nearest.position };
    }

    const lineTolerance = options.lineTolerance ?? options.pointTolerance;
    if (snap === undefined && lineTolerance > 0) {
        const nearest = nearestLineOrAxisSnap(solver, entities, undefined, probe, lineTolerance);
        if (nearest !== undefined)
            snap = { kind: "line", lineRefs: nearest.lineRefs, position: nearest.position };
        else snap = nearestCurveSnap(entities, undefined, probe, lineTolerance);
    }

    const position = snap === undefined ? probe : snap.position;
    const entity = tentative?.(position);
    const tangentKind =
        entity === undefined
            ? undefined
            : nearestTangency(solver, { id: TENTATIVE_ENTITY_ID, ...entity }, options.pointTolerance)?.kind;
    return { position, snap, tangentKind };
}

/**
 * Id of a tentative entity: no real id is ever 0 (they count up from 1, the datum
 * and externals count down), so the candidate list excludes nothing for it.
 */
const TENTATIVE_ENTITY_ID = 0;

/**
 * Settles a just-finished drag: if the point is still near an existing point,
 * line/axis or circle/arc, adds the matching incidence constraint and snaps the
 * point onto it. Snapping onto a point of the very entity an existing incidence
 * pins the point to fuses it there instead: the coincidence replaces the now
 * redundant incidence. Returns the added constraints. Call `solve` afterwards.
 */
export function applyDragAutoConstraints(
    solver: SketchSolver,
    ref: SketchPointRef,
    options: AutoConstraintOptions,
): Omit<SketchConstraintData, "id">[] {
    return applyPointAutoConstraints(solver, [ref], [ref.entityId], options);
}

/**
 * Applies automatic incidence constraints to freshly created points that belong to
 * a shape built from several entities at once (the rectangle's two diagonal
 * corners, the polygon's centre and first vertex). `excludeEntityIds` lists the
 * shape's own entities so its corners never snap onto each other's edges. Returns
 * the added constraints. Call `solve` afterwards.
 */
export function applyPointAutoConstraints(
    solver: SketchSolver,
    refs: SketchPointRef[],
    excludeEntityIds: number[],
    options: AutoConstraintOptions,
): Omit<SketchConstraintData, "id">[] {
    const excluded = new Set(excludeEntityIds);
    const added: Omit<SketchConstraintData, "id">[] = [];
    for (const ref of refs) {
        // Targets the point's own mirror already answers for are off limits: restating
        // one of those relations is what makes the rows the symmetry wrote collapse into
        // each other, which the solver then reports as a redundant constraint.
        const snap = findPointSnap(
            solver,
            ref,
            solver.pointOf(ref),
            excluded,
            options,
            mirrorPeers(solver, ref),
        );
        if (snap === undefined) continue;
        // a point already coincident with the datum origin is re-snapped harmlessly
        if (snap.kind === "point" && solver.hasConstraint(ConstraintKind.P2PCoincident, [ref, snap.point])) {
            continue;
        }
        // The fuse this sketch cannot take is not made either: the row the point already carries
        // says where it stands, and fusing it onto a point the entity's own curve misses — or
        // onto one a midpoint holds it away from — leaves the two contradicting each other, which
        // the solve reads as a guard conflict (`coincidenceRefusal`). The point is left to that
        // row, so the drag springs back instead of landing on a sketch that cannot hold.
        if (snap.kind === "point" && coincidenceRefusal(solver, ref, snap.point) !== undefined) continue;
        // The shape is rigid, so landing one of its points where another of them sits
        // folds it onto itself. `excludeEntityIds` cannot catch every such target: the
        // datum origin is not an entity, and it lies exactly under a polygon drawn at
        // the origin — the very placement that pass exists to pin down.
        if (collapsesOntoShapePoint(solver, refs, ref, snap.position)) continue;

        const constraint = snapConstraint(ref, snap);
        solver.setPointPosition(ref, snap.position[0], snap.position[1]);
        // fusing the point onto a point the entity it stands on owns makes that row
        // redundant — the coincidence replaces it. Partners count as much as the point
        // itself: the snap fuses whoever stands at `ref` onto the entity's own point, so a
        // partner standing there is pinned onto that entity too whatever holds it there —
        // a projected edge's end included, which the drag-reading group drops.
        if (snap.kind === "point") {
            for (const id of subsumedIncidenceIds(solver, ref, snap.point)) solver.removeConstraint(id);
        }
        solver.addConstraint(constraint);
        added.push(constraint);
    }
    return added;
}
