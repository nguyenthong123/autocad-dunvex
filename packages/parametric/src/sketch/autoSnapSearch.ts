// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Precision } from "@chili3d/core";
import {
    type AutoConstraintOptions,
    type DragSnap,
    hasIncidence,
    mirrorPeers,
    ownPointRefs,
    type SnapCandidate,
    snapConstraint,
    snappablePointIndices,
} from "./autoConstraintBase";
import {
    collapsesOntoSibling,
    contactVisible,
    NO_TARGETS,
    nearestCandidate,
    nearestLineOrAxisSnap,
} from "./autoSnapGeometry";
import { projectPoint } from "./curveEval";
import {
    ConstraintKind,
    entityRadius,
    originRef,
    pointRefKey,
    type SketchConstraintData,
    type SketchEntityData,
    type SketchEntityType,
    type SketchPointRef,
} from "./sketchModel";
import type { SketchSolver } from "./solver";
import { arcStartRef, centerRef, snapTargetEntities } from "./solverEntities";

/**
 * Nearest snap for a dragged point (its own entity excluded), or undefined. The mirror's
 * own targets are off limits here exactly as they are at the settle: the preview must not
 * promise a snap the released pointer would then refuse.
 */
export function findDragSnap(
    solver: SketchSolver,
    ref: SketchPointRef,
    probe: [number, number],
    options: AutoConstraintOptions,
): DragSnap | undefined {
    return findPointSnap(solver, ref, probe, new Set([ref.entityId]), options, mirrorPeers(solver, ref));
}

/**
 * Nearest snap for a point, excluding `excludeEntityIds`, or undefined. Points win
 * over curves, real lines and axes over circles and arcs — the same precedence the
 * drawing feedback shows. Curve snaps also skip the coincident group's entities:
 * the point already lies on those through the coincidence.
 */
export function findPointSnap(
    solver: SketchSolver,
    ref: SketchPointRef,
    probe: [number, number],
    excludeEntityIds: ReadonlySet<number> | undefined,
    options: AutoConstraintOptions,
    offLimits: ReadonlySet<string> = NO_TARGETS,
): DragSnap | undefined {
    // one enumeration per probe (per pointer event during a drag): the helpers
    // below only read the table, and positions are read live via solver.pointOf
    const entities = snapTargetEntities(solver);
    if (options.pointTolerance > 0) {
        const snap = nearestPointSnap(
            solver,
            entities,
            ref,
            probe,
            excludeEntityIds,
            options.pointTolerance,
            offLimits,
        );
        if (snap !== undefined) {
            // fusing the point onto a spot a sibling point of its own entity sits
            // on — directly or through a coincident link — would collapse the
            // entity (a zero-length line, a zero-sweep arc), so no snap applies
            if (collapsesOntoSibling(solver, ownPointRefs(solver, ref), ref, snap.position)) return undefined;
            return { kind: "point", point: snap.ref, position: snap.position };
        }
    }

    const curveTolerance = options.lineTolerance ?? options.pointTolerance;
    if (curveTolerance <= 0 || hasIncidence(solver, ref)) return undefined;
    const excluded = curveSnapExclusions(solver, ref, excludeEntityIds);
    const line = nearestLineOrAxisSnap(solver, entities, excluded, probe, curveTolerance, offLimits);
    if (line !== undefined) return { kind: "line", lineRefs: line.lineRefs, position: line.position };
    return nearestCurveSnap(entities, excluded, probe, curveTolerance);
}

/**
 * Curve-snap exclusions: the caller's excluded entities plus every entity one of
 * the point's coincident-linked points belongs to. The drag moves the whole
 * coincident group, so the probe always sits exactly on those entities — an
 * incidence constraint onto one would only restate the coincidence.
 */
function curveSnapExclusions(
    solver: SketchSolver,
    ref: SketchPointRef,
    excludeEntityIds: ReadonlySet<number> | undefined,
): Set<number> {
    const excluded = new Set(excludeEntityIds);
    for (const member of solver.coincidentGroup(ref)) {
        excluded.add(member.entityId);
    }
    return excluded;
}

export function snapToExistingPoints(
    solver: SketchSolver,
    refs: SketchPointRef[],
    tolerance: number,
    added: Omit<SketchConstraintData, "id">[],
): void {
    if (tolerance <= 0) return;
    const candidates = snapCandidates(solver, snapTargetEntities(solver), refs[0].entityId);

    for (const ref of refs) {
        const nearest = nearestCandidate(candidates, solver.pointOf(ref), tolerance);
        if (nearest === undefined || collapsesOntoSibling(solver, refs, ref, nearest.position)) continue;

        solver.setPointPosition(ref, nearest.position[0], nearest.position[1]);
        const constraint = { kind: ConstraintKind.P2PCoincident, refs: [ref, nearest.ref] };
        solver.addConstraint(constraint);
        added.push(constraint);
    }
}

export function snapToExistingLines(
    solver: SketchSolver,
    refs: SketchPointRef[],
    tolerance: number,
    added: Omit<SketchConstraintData, "id">[],
): void {
    if (tolerance <= 0) return;
    // the entity set cannot change inside the loop (only point positions move,
    // and those are read live via solver.pointOf), so enumerate it once
    const entities = snapTargetEntities(solver);
    for (const ref of refs) {
        // a point snap (or an existing incidence) already anchors this point
        if (
            solver.constraintKindsOnPoint(ref).includes(ConstraintKind.P2PCoincident) ||
            hasIncidence(solver, ref)
        ) {
            continue;
        }
        const snap = nearestLineOrAxisSnap(
            solver,
            entities,
            new Set([ref.entityId]),
            solver.pointOf(ref),
            tolerance,
        );
        if (snap === undefined) continue;

        solver.setPointPosition(ref, snap.position[0], snap.position[1]);
        const constraint = { kind: ConstraintKind.PointOnLine, refs: [ref, ...snap.lineRefs] };
        solver.addConstraint(constraint);
        added.push(constraint);
    }
}

/** Snaps a point near an existing circle or arc onto its curve with a point-on-circle/arc constraint. */
export function snapToExistingCurves(
    solver: SketchSolver,
    refs: SketchPointRef[],
    tolerance: number,
    added: Omit<SketchConstraintData, "id">[],
): void {
    if (tolerance <= 0) return;
    const entities = snapTargetEntities(solver);
    for (const ref of refs) {
        // a point snap (or an existing incidence) already anchors this point
        if (
            solver.constraintKindsOnPoint(ref).includes(ConstraintKind.P2PCoincident) ||
            hasIncidence(solver, ref)
        ) {
            continue;
        }
        const snap = nearestCurveSnap(entities, new Set([ref.entityId]), solver.pointOf(ref), tolerance);
        // a point landing where a sibling point already sits would collapse the entity
        if (snap === undefined || collapsesOntoSibling(solver, refs, ref, snap.position)) continue;

        solver.setPointPosition(ref, snap.position[0], snap.position[1]);
        const constraint = snapConstraint(ref, snap);
        solver.addConstraint(constraint);
        added.push(constraint);
    }
}

/**
 * Closest circle or arc (real or external) whose curve passes within `tolerance`
 * of the probe, or undefined. An arc only counts where it is actually drawn: a
 * probe beside its circle outside the sweep snaps to nothing.
 */
export function nearestCurveSnap(
    entities: SketchEntityData[],
    excludeEntityIds: ReadonlySet<number> | undefined,
    probe: [number, number],
    tolerance: number,
): DragSnap | undefined {
    let nearest: { distance: number; snap: DragSnap } | undefined;
    for (const entity of entities) {
        // a line snaps to its ends rather than its span, and a text snaps only at its
        // anchor — neither has a curve a probe would land on here
        if (excludeEntityIds?.has(entity.id) || entity.type === "line" || entity.type === "text") continue;
        const projection = projectOntoEntity(entity, probe);
        if (projection === undefined || projection.distance >= tolerance) continue;
        if (nearest !== undefined && projection.distance >= nearest.distance) continue;
        const snap = curveSnap(entity, projection.position);
        if (snap === undefined) continue;
        nearest = { distance: projection.distance, snap };
    }
    return nearest?.snap;
}

/**
 * The snap onto `entity`'s curve, with the refs the matching PointOn kind is built from —
 * `undefined` for an entity no curve snap names (a line snaps to its ends, and an offset curve
 * carries no params to snap to). Answering rather than raising keeps a caller that widens its
 * candidate set from turning "nothing to snap to" into a crash.
 */
function curveSnap(entity: SketchEntityData, position: [number, number]): DragSnap | undefined {
    switch (entity.type) {
        case "circle":
            return { kind: "circle", circleRef: centerRef(entity.id), position };
        case "arc":
            return { kind: "arc", arcRefs: [centerRef(entity.id), arcStartRef(entity.id)], position };
        case "ellipse":
        case "ellipseArc":
        case "conic":
        case "bezier":
        case "nurbs":
            return {
                kind: "curve",
                constraintKind: POINT_ON_KINDS[entity.type],
                curveRef: { entityId: entity.id, pointIndex: 0 },
                position,
            };
        default:
            // the caller reads this as "no snap here" rather than an error
            return undefined;
    }
}

/** The PointOn kind pinning a point onto each non-line curve family's curve. */
const POINT_ON_KINDS: Record<
    Exclude<SketchEntityType, "line" | "circle" | "arc" | "point" | "offsetCurve" | "text">,
    ConstraintKind
> = {
    ellipse: ConstraintKind.PointOnEllipse,
    ellipseArc: ConstraintKind.PointOnEllipse,
    conic: ConstraintKind.PointOnConic,
    bezier: ConstraintKind.PointOnBezier,
    nurbs: ConstraintKind.PointOnNurbs,
};

/**
 * Nearest point of an entity's drawn curve to the probe. A circle/arc keeps its
 * radial projection — undefined at the center (no radial direction) and off an
 * arc's sweep; the numeric families read `curveEval`'s projection, whose clamp to
 * the drawn domain plays the sweep rule for them.
 */
function projectOntoEntity(
    entity: SketchEntityData,
    [u, v]: [number, number],
): { position: [number, number]; distance: number } | undefined {
    // a text has no single curve to project onto — its anchor is the only snap it carries
    if (entity.type === "text") return undefined;
    if (entity.type !== "circle" && entity.type !== "arc") {
        const projection = projectPoint(entity, [u, v]);
        return { position: projection.point, distance: projection.distance };
    }
    const [cx, cy] = entity.params;
    const dx = u - cx;
    const dy = v - cy;
    const centerDistance = Math.hypot(dx, dy);
    if (centerDistance < Precision.Distance) return undefined;

    const radius = entityRadius(entity);
    const position: [number, number] = [
        cx + (dx / centerDistance) * radius,
        cy + (dy / centerDistance) * radius,
    ];
    if (!contactVisible(entity, position)) return undefined;
    return { position, distance: Math.abs(centerDistance - radius) };
}

/**
 * Snap targets: every snappable point of the other entities (real and external),
 * plus the origin (last, so a real point wins ties).
 */
export function snapCandidates(
    solver: SketchSolver,
    entities: SketchEntityData[],
    excludeEntityId?: number,
): SnapCandidate[] {
    const candidates: SnapCandidate[] = entities
        .filter((e) => excludeEntityId === undefined || e.id !== excludeEntityId)
        .flatMap((e) =>
            snappablePointIndices(e).map((pointIndex) => {
                const ref = { entityId: e.id, pointIndex };
                return { ref, position: solver.pointOf(ref) };
            }),
        );
    candidates.push({ ref: originRef(), position: [0, 0] });
    return candidates;
}

/**
 * Snap targets for a dragged point: other entities' points (real and external)
 * plus the origin, minus excluded entities and the coincident group.
 */
function nearestPointSnap(
    solver: SketchSolver,
    entities: SketchEntityData[],
    ref: SketchPointRef,
    target: [number, number],
    excludeEntityIds: ReadonlySet<number> | undefined,
    tolerance: number,
    offLimits: ReadonlySet<string> = NO_TARGETS,
): SnapCandidate | undefined {
    const excluded = new Set(solver.coincidentGroup(ref).map(pointRefKey));
    excluded.add(pointRefKey(ref));
    for (const key of offLimits) excluded.add(key);

    const candidates: SnapCandidate[] = [];
    for (const entity of entities) {
        if (excludeEntityIds?.has(entity.id)) continue;
        for (const pointIndex of snappablePointIndices(entity)) {
            const candidateRef = { entityId: entity.id, pointIndex };
            if (excluded.has(pointRefKey(candidateRef))) continue;
            candidates.push({ ref: candidateRef, position: solver.pointOf(candidateRef) });
        }
    }
    candidates.push({ ref: originRef(), position: [0, 0] });
    return nearestCandidate(candidates, target, tolerance);
}
