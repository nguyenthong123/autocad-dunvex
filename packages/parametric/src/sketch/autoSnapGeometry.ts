// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Precision } from "@chili3d/core";
import type { SnapCandidate } from "./autoConstraintBase";
import { closestCurvePair, intersectCurves, overlappingCurves, sampleEntity } from "./curveEval";
import {
    arcAngles,
    axisLineRefs,
    ConstraintKind,
    datumEntityData,
    entityRadius,
    isDatumEntityId,
    pointRefKey,
    SKETCH_ORIGIN_ID,
    SKETCH_X_AXIS_ID,
    SKETCH_Y_AXIS_ID,
    type SketchConstraintData,
    type SketchEntityData,
    type SketchPointRef,
} from "./sketchModel";
import type { SketchSolver } from "./solver";
import { snapTargetEntities, tangentConstraintFor, tangentKindFor } from "./solverEntities";

interface LineSnap {
    lineRefs: [SketchPointRef, SketchPointRef];
    position: [number, number];
    distance: number;
}

/** Closest line or datum axis within `tolerance` of the probe, real lines winning ties. */
export function nearestLineOrAxisSnap(
    solver: SketchSolver,
    entities: SketchEntityData[],
    excludeEntityIds: ReadonlySet<number> | undefined,
    probe: [number, number],
    tolerance: number,
    offLimits: ReadonlySet<string> = NO_TARGETS,
): LineSnap | undefined {
    const line = nearestLineSnap(solver, entities, excludeEntityIds, probe, tolerance, offLimits);
    const axis = nearestAxisSnap(probe, tolerance, offLimits);
    if (axis === undefined) return line;
    if (line === undefined) return axis;
    return line.distance <= axis.distance ? line : axis;
}

/** Closest line (real or external) whose segment passes within `tolerance` of the probe, or undefined. */
function nearestLineSnap(
    solver: SketchSolver,
    entities: SketchEntityData[],
    excludeEntityIds: ReadonlySet<number> | undefined,
    [u, v]: [number, number],
    tolerance: number,
    offLimits: ReadonlySet<string> = NO_TARGETS,
): LineSnap | undefined {
    let nearest: LineSnap | undefined;
    for (const entity of entities) {
        if (excludeEntityIds?.has(entity.id) || entity.type !== "line") continue;
        const lineRefs: [SketchPointRef, SketchPointRef] = [
            { entityId: entity.id, pointIndex: 0 },
            { entityId: entity.id, pointIndex: 1 },
        ];
        if (isOffLimits(lineRefs, offLimits)) continue;
        const [x1, y1] = solver.pointOf(lineRefs[0]);
        const [x2, y2] = solver.pointOf(lineRefs[1]);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const lengthSq = dx * dx + dy * dy;
        if (lengthSq < 1e-12) continue;
        const t = Math.max(0, Math.min(1, ((u - x1) * dx + (v - y1) * dy) / lengthSq));
        const position: [number, number] = [x1 + t * dx, y1 + t * dy];
        const distance = Math.hypot(u - position[0], v - position[1]);
        if (distance < tolerance && (nearest === undefined || distance < nearest.distance)) {
            nearest = { lineRefs, position, distance };
        }
    }
    return nearest;
}

/** Targets no snap may take: what the default arguments of the snap helpers mean. */
export const NO_TARGETS: ReadonlySet<string> = new Set();

/**
 * Whether every ref of a snap target is one the drag must keep off (see `mirrorPeers`).
 * All of them, not any: a line with one end inside the mirror is still a line the user
 * aimed at from outside it.
 */
function isOffLimits(refs: readonly SketchPointRef[], offLimits: ReadonlySet<string>): boolean {
    return refs.length > 0 && refs.every((ref) => offLimits.has(pointRefKey(ref)));
}

/** Closest datum axis within `tolerance` (the axes are infinite lines), or undefined. */
function nearestAxisSnap(
    [u, v]: [number, number],
    tolerance: number,
    offLimits: ReadonlySet<string>,
): LineSnap | undefined {
    let nearest: LineSnap | undefined;
    const xAxis = axisLineRefs(SKETCH_X_AXIS_ID);
    if (Math.abs(v) < tolerance && !isOffLimits(xAxis, offLimits)) {
        nearest = { lineRefs: xAxis, position: [u, 0], distance: Math.abs(v) };
    }
    const yAxis = axisLineRefs(SKETCH_Y_AXIS_ID);
    if (
        Math.abs(u) < tolerance &&
        !isOffLimits(yAxis, offLimits) &&
        (nearest === undefined || Math.abs(u) < nearest.distance)
    ) {
        nearest = { lineRefs: yAxis, position: [0, v], distance: Math.abs(u) };
    }
    return nearest;
}

/** Closest candidate within `tolerance` of the position, undefined when none qualifies. */
export function nearestCandidate(
    candidates: SnapCandidate[],
    [u, v]: [number, number],
    tolerance: number,
): SnapCandidate | undefined {
    let nearest: SnapCandidate | undefined;
    let nearestDistance = tolerance;
    for (const candidate of candidates) {
        const distance = Math.hypot(candidate.position[0] - u, candidate.position[1] - v);
        if (distance < nearestDistance) {
            nearestDistance = distance;
            nearest = candidate;
        }
    }
    return nearest;
}

/**
 * Snapping a point onto the spot another point of the same entity already
 * occupies would collapse it — a zero-length line, a zero-radius or zero-sweep
 * arc — so the snap is skipped.
 */
export function collapsesOntoSibling(
    solver: SketchSolver,
    refs: SketchPointRef[],
    ref: SketchPointRef,
    target: [number, number],
): boolean {
    for (const other of refs) {
        if (other.pointIndex === ref.pointIndex) continue;
        const [ou, ov] = solver.pointOf(other);
        if (Math.hypot(target[0] - ou, target[1] - ov) < Precision.Distance) return true;
    }
    return false;
}

/**
 * Whether `target` is where another point of the shape being placed already is. The
 * multi-entity twin of `collapsesOntoSibling`: a shape's points belong to different
 * entities, so they are matched by ref rather than by index. Positions are read live,
 * so a point snapped into place earlier in the same pass counts.
 */
export function collapsesOntoShapePoint(
    solver: SketchSolver,
    refs: readonly SketchPointRef[],
    ref: SketchPointRef,
    target: [number, number],
): boolean {
    const key = pointRefKey(ref);
    for (const other of refs) {
        if (pointRefKey(other) === key) continue;
        const [ou, ov] = solver.pointOf(other);
        if (Math.hypot(target[0] - ou, target[1] - ov) < Precision.Distance) return true;
    }
    return false;
}

export function alignToAxis(
    solver: SketchSolver,
    [p1, p2]: [SketchPointRef, SketchPointRef],
    angleToleranceDeg: number,
    added: Omit<SketchConstraintData, "id">[],
): void {
    const kinds = solver.constraintKindsOn(p1.entityId);
    if (kinds.includes(ConstraintKind.Horizontal) || kinds.includes(ConstraintKind.Vertical)) return;
    // both endpoints standing on the same line (or axis) leave the line collinear
    // with it — Horizontal/Vertical would only restate that
    if (pinnedCollinear(solver, p1, p2)) return;

    const [x1, y1] = solver.pointOf(p1);
    const [x2, y2] = solver.pointOf(p2);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.hypot(dx, dy);
    if (length < Precision.Distance) return;

    const sine = Math.sin((angleToleranceDeg * Math.PI) / 180);
    const kind =
        Math.abs(dy) <= length * sine
            ? ConstraintKind.Horizontal
            : Math.abs(dx) <= length * sine
              ? ConstraintKind.Vertical
              : undefined;
    if (kind === undefined) return;

    const constraint = { kind, refs: [p1, p2] };
    solver.addConstraint(constraint);
    added.push(constraint);
}

/**
 * Whether both endpoints stand on one common line or axis: the new line is then
 * collinear with it by construction.
 */
function pinnedCollinear(solver: SketchSolver, p1: SketchPointRef, p2: SketchPointRef): boolean {
    const targets = lineTargetsOf(solver, p1);
    for (const target of lineTargetsOf(solver, p2)) {
        if (targets.has(target)) return true;
    }
    return false;
}

/** The rows that hold a point on a line: the line itself, or its middle (same refs layout). */
const ON_LINE_KINDS: readonly ConstraintKind[] = [ConstraintKind.PointOnLine, ConstraintKind.Midpoint];

/**
 * Ids of the lines/axes `ref` stands on (see `pinnedCollinear`). The whole coincidence
 * component is read rather than the ref alone: a point fused onto another stands wherever
 * that one does, so a partner that is a line's endpoint, the datum origin, or itself held
 * on a line puts `ref` there too.
 *
 * The rows are read off the solver, not off this pass's `added` list. The snaps are
 * already in it, and so is what the sketch carried before: an endpoint fused onto a point
 * a `PointOnLine` pinned onto a line earlier is on that line — the row sits on the partner,
 * not on the ref, and reading only the new rows misses it, which leaves the exact
 * Horizontal/Vertical this guard exists to withhold (the new line is then collinear by
 * construction, and the row only adds a rank deficiency garlic cannot attribute).
 */
function lineTargetsOf(solver: SketchSolver, ref: SketchPointRef): Set<number> {
    const ids = new Set<number>();
    for (const member of solver.coincidentPeers(ref)) {
        // the point's own entity says nothing here: every point of the new line is on
        // that line, and taking it for a target would suppress every Horizontal/Vertical
        if (member.entityId !== ref.entityId) {
            if (member.entityId === SKETCH_ORIGIN_ID) {
                ids.add(SKETCH_X_AXIS_ID);
                ids.add(SKETCH_Y_AXIS_ID);
                continue;
            }
            // every point a line exposes is on that line — its endpoints are all it has
            if (solver.entity(member.entityId)?.type === "line") ids.add(member.entityId);
        }
        for (const constraint of solver.constraintsOnPoint(member, ON_LINE_KINDS)) {
            ids.add(constraint.refs[1].entityId);
        }
    }
    return ids;
}

/**
 * Adds the tangent constraint for the partner the new entity is already
 * (near-)tangent to. The entity is read back from the solver, so the gaps are
 * measured on whatever geometry the snaps in `applyAutoConstraints` left behind.
 * That geometry is left where it is: the gap is within the tolerance by
 * construction, so the solve only closes a sub-tolerance distance, and garlic
 * reads the tangency branch (which side; internal or external) off the geometry as
 * it stands. One tangent constraint is enough for a tangent pair: the contact
 * point of a smooth curve is not a ref the sketch can address, and where it does
 * land on one — an arc endpoint touching the line, the fillet case — the point
 * snap has already pinned it there.
 */
export function snapToTangency(
    solver: SketchSolver,
    entityId: number,
    tolerance: number,
    added: Omit<SketchConstraintData, "id">[],
): void {
    const entity = solver.entity(entityId);
    if (entity === undefined || tolerance <= 0) return;
    const nearest = nearestTangency(solver, entity, tolerance);
    if (nearest === undefined) return;
    const constraint = tangentConstraintFor(entity.type, entity.id, nearest.target.type, nearest.target.id);
    if (constraint === undefined) return;

    solver.addConstraint(constraint);
    added.push(constraint);
}

/**
 * The closest partner the entity is already (near-)tangent to within `tolerance`,
 * or undefined: the gap between them and the tangency kind relating them. Two
 * lines are never tangent; a tangency whose contact the user cannot see on the
 * drawn geometry does not count either — see `tangencyGap`.
 */
export function nearestTangency(
    solver: SketchSolver,
    entity: SketchEntityData,
    tolerance: number,
): { kind: ConstraintKind; target: SketchEntityData; gap: number } | undefined {
    let nearest: { kind: ConstraintKind; target: SketchEntityData; gap: number } | undefined;
    for (const target of tangencyCandidates(solver, entity)) {
        const kind = tangentKindFor(entity.type, target.type);
        if (kind === undefined) continue;
        const gap = tangencyGap(entity, target, tolerance);
        if (gap === undefined || gap > tolerance) continue;
        if (nearest !== undefined && gap >= nearest.gap) continue;
        nearest = { kind, target, gap };
    }
    return nearest;
}

/**
 * Tangency partners: the constraint targets (real and external, the new entity
 * excluded) plus the two datum axes, which a circle or an arc meets tangentially
 * like any line.
 */
function tangencyCandidates(solver: SketchSolver, entity: SketchEntityData): SketchEntityData[] {
    return [
        ...snapTargetEntities(solver).filter((x) => x.id !== entity.id),
        datumEntityData(SKETCH_X_AXIS_ID),
        datumEntityData(SKETCH_Y_AXIS_ID),
    ];
}

/**
 * How far the pair is from being tangent (sketch units) — the distance it would
 * have to close up along the constraint's direction. `undefined` when the pair
 * cannot be tangent there: two lines; a crossing of the drawn curves (a tangency
 * the user cannot see is never constrained); a contact off the drawn geometry (a
 * line segment's span, an arc's sweep); or a degenerate one (a line through the
 * center, concentric centers), where the relation says nothing.
 */
function tangencyGap(a: SketchEntityData, b: SketchEntityData, tolerance: number): number | undefined {
    if (a.type === "line") return b.type === "line" ? undefined : lineCurveGap(a, b);
    if (b.type === "line") return lineCurveGap(b, a);
    if (isRound(a) && isRound(b)) return roundRoundGap(a, b, tolerance);
    return curvePairGap(a, b);
}

/** The circle/arc families, whose tangency gaps keep their analytic center/radius forms. */
function isRound(entity: SketchEntityData): boolean {
    return entity.type === "circle" || entity.type === "arc";
}

/**
 * Tangency gap of a line and a curve. The circle/arc families keep the analytic
 * |distance(center, line) − radius|; the free curves and the ellipse read the
 * curve's signed normal distance to the line: its local minima sit exactly where
 * the curve's tangent runs parallel to the line, so the smallest one is the gap a
 * tangency would close. Neither a crossing of the drawn curves nor a curve lying
 * along the line is a tangency.
 */
function lineCurveGap(line: SketchEntityData, curve: SketchEntityData): number | undefined {
    if (
        curve.type !== "ellipse" &&
        curve.type !== "ellipseArc" &&
        curve.type !== "conic" &&
        curve.type !== "bezier" &&
        curve.type !== "nurbs"
    ) {
        return lineRoundGap(line, curve);
    }
    const [x1, y1, x2, y2] = line.params;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq < 1e-12) return undefined;
    // the datum axes are infinite lines: their crossings and contacts are read on
    // the support; a drawn segment crosses and grazes only on its span
    const datum = isDatumEntityId(line.id);
    if (intersectCurves(line, curve, datum).length > 0) return undefined;
    // a curve lying along the line has no gap to close either — a bezier drawn straight
    // up the axis is the ordinary way in — and the crossing test no longer answers for it
    if (overlappingCurves(line, curve, datum)) return undefined;

    const length = Math.sqrt(lengthSq);
    let best: { gap: number; contact: [number, number] } | undefined;
    for (const point of sampleEntity(curve, 128)) {
        const gap = Math.abs(dy * (point[0] - x1) - dx * (point[1] - y1)) / length;
        if (best === undefined || gap < best.gap) best = { gap, contact: point };
    }
    if (best === undefined) return undefined;
    if (!datum) {
        const t = ((best.contact[0] - x1) * dx + (best.contact[1] - y1) * dy) / lengthSq;
        if (t < 0 || t > 1) return undefined;
    }
    return best.gap;
}

/**
 * Tangency gap of two curves when at least one is an ellipse or a free curve:
 * the distance between their nearest points. The nearest pair's connector is
 * perpendicular to both curves, which a tangent contact satisfies with distance
 * zero — so this is the gap the constraint would close. A crossing of the drawn
 * curves reads as no tangency at all, and so does one curve running along the other:
 * their nearest distance is zero too, but "tangent" is not what two curves lying on
 * each other are, and the crossing test has stopped answering for them.
 */
function curvePairGap(a: SketchEntityData, b: SketchEntityData): number | undefined {
    if (intersectCurves(a, b, false).length > 0) return undefined;
    if (overlappingCurves(a, b, false)) return undefined;
    return closestCurvePair(a, b).distance;
}

/** Tangency gap of a line and a circle/arc: |distance(center, line) − radius|. */
function lineRoundGap(line: SketchEntityData, round: SketchEntityData): number | undefined {
    const [x1, y1, x2, y2] = line.params;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq < 1e-12) return undefined;

    const [cx, cy] = round.params;
    const t = ((cx - x1) * dx + (cy - y1) * dy) / lengthSq;
    // a drawn line is a segment, so only a contact on its span is visible; the
    // datum axes are infinite and graze on regardless of where the contact lands
    if (!isDatumEntityId(line.id) && (t < 0 || t > 1)) return undefined;
    const contact: [number, number] = [x1 + t * dx, y1 + t * dy];
    if (!contactVisible(round, contact)) return undefined;

    const centerDistance = Math.hypot(cx - contact[0], cy - contact[1]);
    // a line through the center cuts the circle instead of grazing it, and its
    // endpoint may well be pinned to that center — tangent there means nothing
    if (centerDistance < Precision.Distance) return undefined;
    return Math.abs(centerDistance - entityRadius(round));
}

/**
 * Tangency gap of two round entities: the closer of the external (centers
 * r1 + r2 apart) and the internal (r1 − r2 apart) tangency.
 */
function roundRoundGap(a: SketchEntityData, b: SketchEntityData, tolerance: number): number | undefined {
    const [ax, ay] = a.params;
    const [bx, by] = b.params;
    const centerDistance = Math.hypot(bx - ax, by - ay);
    if (centerDistance < Precision.Distance) return undefined;

    const radiusA = entityRadius(a);
    const radiusB = entityRadius(b);
    const external = Math.abs(centerDistance - (radiusA + radiusB));
    const radiusGap = Math.abs(radiusA - radiusB);
    const internal = Math.abs(centerDistance - radiusGap);
    // an internal tangency needs an annulus wider than the snap tolerance: below
    // it the centers are within coincidence range of each other, so the tangency
    // would only fight the coincidence the point snap just made
    const useInternal = radiusGap > tolerance && internal <= external;
    // the contact sits on the line through the centers, one radius from a: on the
    // far side of a's center when a encloses b, on the near side otherwise
    const sign = useInternal && radiusA < radiusB ? -1 : 1;
    const ux = ((bx - ax) / centerDistance) * sign;
    const uy = ((by - ay) / centerDistance) * sign;
    const contact: [number, number] = [ax + ux * radiusA, ay + uy * radiusA];
    if (!contactVisible(a, contact) || !contactVisible(b, contact)) return undefined;

    return useInternal ? internal : external;
}

/** Whether a contact point lying on the entity's circle is on the drawn entity. */
export function contactVisible(entity: SketchEntityData, point: [number, number]): boolean {
    return entity.type !== "arc" || onArcSweep(entity.params, point);
}

/** Whether (u, v) — a point on the arc's circle — lies within its counter-clockwise sweep. */
function onArcSweep(params: number[], [u, v]: [number, number]): boolean {
    const [startAngle, sweep] = arcAngles(params);
    const offset = (Math.atan2(v - params[1], u - params[0]) - startAngle + Math.PI * 2) % (Math.PI * 2);
    return offset <= sweep;
}
