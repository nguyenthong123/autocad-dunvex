// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { type Plane, Precision, VisualConfig, type XYZ } from "@chili3d/core";
import type { SketchPointRef } from "./sketchModelConstraint";
import type { ExternalRefData, SketchData } from "./sketchModelData";
import type { SketchEntityData, SketchEntityType } from "./sketchModelEntity";
// one entity = one edge is every entity but the text's: its id repeats per contour
// segment, which only a reader of the sidecar can count
import { textEdgeCount } from "./sketchText";

/**
 * Reserved entity ids for the sketch datum: the origin point and the X/Y axis
 * lines. Real entity ids are allocated monotonically from 1 (`entityIdSeq` in the
 * solver, persisted as `SketchData.entityIdSeq`; constraint ids count up the same
 * way from `SketchData.constraintIdSeq`), so negatives never clash. Datum entities
 * live only in the solver — never serialized as entities, never rendered as sketch
 * geometry — but constraints may reference them and are serialized as ordinary
 * `SketchConstraintData`.
 */
export const SKETCH_ORIGIN_ID = -1;
export const SKETCH_X_AXIS_ID = -2;
export const SKETCH_Y_AXIS_ID = -3;

export function isDatumEntityId(id: number): boolean {
    return id === SKETCH_ORIGIN_ID || id === SKETCH_X_AXIS_ID || id === SKETCH_Y_AXIS_ID;
}

/**
 * Reserved entity ids for external references start at -100 and count down, so
 * they never collide with the datum ids (-1..-3) or real entity ids (1+). Ids are
 * allocated monotonically downward via `SketchData.externalIdSeq` and never
 * reused (a stale `ProfileRef` entity-id set must not hit a new, unrelated ref).
 * Like the datum, external entities live only in the solver (never serialized as
 * entities); their persistent state is `SketchData.externalRefs`.
 */
export const FIRST_EXTERNAL_ENTITY_ID = -100;

export function isExternalEntityId(id: number): boolean {
    return id <= FIRST_EXTERNAL_ENTITY_ID;
}

/**
 * External refs that participate in profile building: every profile-role ref,
 * including dangling ones — a ref whose source edge is (temporarily) gone keeps
 * contributing its last-known `snapshot`, so the sketch degrades to frozen
 * geometry (drawn red in the editor) instead of failing dependent features with
 * "not closed" errors. A later rebuild that re-matches the edge clears `dangling`
 * and the profile follows the freshened snapshot.
 */
export function profileExternalRefs(data: SketchData): ExternalRefData[] {
    return (data.externalRefs ?? []).filter((ref) => ref.role === "profile");
}

/**
 * The sketch's own entities that participate in profile building: every
 * non-construction entity except a standalone point. Construction entities stay
 * constraint/snap targets in the solver but never enter `generateShape`, so a
 * region they help bound does not close into a profile — the same rule
 * reference-role external refs follow. A point is not construction geometry — it
 * constrains and is constrained like anything drawn — but it has no curve, so it
 * builds no edge and bounds no region either.
 */
export function profileEntities(data: SketchData): SketchEntityData[] {
    return data.entities.filter((entity) => entity.construction !== true && entity.type !== "point");
}

/**
 * Entity ids parallel to the edges `SketchNode.generateShape` emits: the sketch's
 * own non-construction entities first, then the profile-role external refs.
 * `sketchProfiles` maps the kernel's source edge indexes through this list on the
 * crossing path.
 *
 * The list is per *edge*, not per entity: every other entity builds one edge and lists
 * its id once, while a text entity builds one edge per stored contour segment and so
 * lists its id that many times (`textEdgeCount`), contours in stored order. That keeps
 * the list index-for-index with `buildEdges` — which is the whole contract.
 */
export function shapeEntityIds(data: SketchData): number[] {
    return [
        ...profileEntities(data).flatMap((entity) =>
            entity.type === "text" ? new Array<number>(textEdgeCount(entity)).fill(entity.id) : [entity.id],
        ),
        ...profileExternalRefs(data).map((r) => r.entityId),
    ];
}

/**
 * The colour a sketch entity draws in while the sketch editor is open — its line and its
 * own point markers alike: the default edge colour once the constraints pin every one of
 * its parameters, the free colour until then. `pinned` is undefined outside a colouring
 * session, where nothing is pinned and so everything draws free.
 */
export function sketchConstraintColor(pinned: ReadonlySet<number> | undefined, entityId: number): number {
    return pinned?.has(entityId) ? VisualConfig.defaultEdgeColor : VisualConfig.sketchFreeColor;
}

/** Point ref of the sketch origin (0, 0). */
export function originRef(): SketchPointRef {
    return { entityId: SKETCH_ORIGIN_ID, pointIndex: 0 };
}

/** The two point refs addressing a datum axis as a line (pointIndex 0/1). */
export function axisLineRefs(axisId: number): [SketchPointRef, SketchPointRef] {
    return [
        { entityId: axisId, pointIndex: 0 },
        { entityId: axisId, pointIndex: 1 },
    ];
}

/** Fixed (u, v) coordinates of a datum point ref. */
export function datumPoint(ref: SketchPointRef): [number, number] {
    if (ref.entityId === SKETCH_ORIGIN_ID) return [0, 0];
    if (ref.entityId === SKETCH_X_AXIS_ID) return ref.pointIndex === 0 ? [0, 0] : [1, 0];
    if (ref.entityId === SKETCH_Y_AXIS_ID) return ref.pointIndex === 0 ? [0, 0] : [0, 1];
    throw new Error(`Not a datum entity: ${ref.entityId}`);
}

/** Synthetic entity data of a datum axis line, for meshes and type checks. */
export function datumEntityData(id: number): SketchEntityData {
    if (id === SKETCH_X_AXIS_ID) return { id, type: "line", params: [0, 0, 1, 0] };
    if (id === SKETCH_Y_AXIS_ID) return { id, type: "line", params: [0, 0, 0, 1] };
    throw new Error(`Not a datum axis: ${id}`);
}

/** Stable string key of a point ref, for grouping/dedup. */
export function pointRefKey(ref: SketchPointRef): string {
    return `${ref.entityId}:${ref.pointIndex}`;
}

export function cloneSketchData(data: SketchData): SketchData {
    return JSON.parse(JSON.stringify(data)) as SketchData;
}

/**
 * Raw counter-clockwise sweep of an arc entity's params [cx, cy, sx, sy, ex, ey],
 * un-normalized, in (−2π, 2π): zero when start and end share a ray, negative when
 * the end ray sits clockwise of the start ray (a near-full-circle arc).
 * `arcAngles` normalizes this into (0, 2π].
 */
export function rawArcSweep(params: number[]): number {
    const [cx, cy, sx, sy, ex, ey] = params;
    return (Math.atan2(ey - cy, ex - cx) - Math.atan2(sy - cy, sx - cx)) % (Math.PI * 2);
}

/**
 * Start angle and counter-clockwise sweep (normalized to (0, 2π]) of an arc
 * entity's params [cx, cy, sx, sy, ex, ey]; the end point only fixes the angle,
 * the radius is always ‖s−c‖.
 */
export function arcAngles(params: number[]): [number, number] {
    const [cx, cy, sx, sy] = params;
    const a0 = Math.atan2(sy - cy, sx - cx);
    const sweep = rawArcSweep(params);
    return [a0, sweep > Precision.Angle ? sweep : sweep + Math.PI * 2];
}

/** Radius of a circle (params[2]) or arc (‖start−center‖) entity. */
export function entityRadius(entity: SketchEntityData): number {
    if (entity.type === "circle") return entity.params[2];
    if (entity.type === "arc") {
        return Math.hypot(entity.params[2] - entity.params[0], entity.params[3] - entity.params[1]);
    }
    throw new Error(`Entity ${entity.id} has no radius`);
}

/**
 * Whether two param layouts of the same type describe the same geometry.
 *
 * The line is the awkward one: its params are not ordered, so a line reflected or
 * offset into the opposite direction comes back with its endpoints swapped and reads
 * as a different line until they are compared as a pair. An arc's are ordered — the
 * sweep is directed — so they must match in place; a circle's radius counts as much
 * as its center. An ellipse reads the same however its frame is signed or swapped —
 * (c, u, v) and (c, −u, v) are one curve — the conic and the cubic bezier read the
 * same taken in reverse, which is what a reflection across the curve's own axis of
 * symmetry lands on, and a nurbs does not: its knot vector is what fixes which way
 * round the curve runs, so a reversed one is a genuinely different entity.
 *
 * The mirror uses it to leave out a copy that is already in the sketch, and the
 * offset to refuse one that would land on existing geometry: an overlapping pair
 * pushes profile building onto the kernel path (`needsKernelSplit`).
 */
export function sameEntityGeometry(
    type: SketchEntityType,
    first: readonly number[],
    otherType: SketchEntityType,
    second: readonly number[],
    tolerance: number,
): boolean {
    // Different kinds lay their params out differently: a line's four slots read against an
    // arc's six happen to line up wherever the numbers agree, matching shapes that are not.
    if (type !== otherType) return false;
    switch (type) {
        case "line":
            return sameLine(first, second, tolerance);
        case "circle":
            return nearPoint(first, second, tolerance) && near(first[2], second[2], tolerance);
        case "ellipse":
            return sameEllipseFrame(first, second, tolerance);
        case "ellipseArc":
            return sameEllipseArc(first, second, tolerance);
        case "conic":
            return sameConic(first, second, tolerance);
        case "bezier":
            return sameBezier(first, second, tolerance);
        default:
            // the rest — a nurbs among them, whose knots are not in `params` and so cannot be
            // compared here: a reversed or re-knotted one simply reads as another curve, which
            // costs the duplicate check a match at worst, never a wrong one
            return sameInPlace(first, second, tolerance);
    }
}

/** Whether `a` and `b` are within `tolerance` of each other. */
function near(a: number, b: number, tolerance: number): boolean {
    return Math.abs(a - b) <= tolerance;
}

/** Whether the points two param vectors start with are in the same place. */
function nearPoint(p: readonly number[], q: readonly number[], tolerance: number): boolean {
    return near(p[0], q[0], tolerance) && near(p[1], q[1], tolerance);
}

/** Whether the params agree slot for slot, read in the same direction. */
function sameInPlace(first: readonly number[], second: readonly number[], tolerance: number): boolean {
    return (
        first.length === second.length && first.every((value, index) => near(value, second[index], tolerance))
    );
}

/** Whether two lines draw one segment: their endpoints are unordered, so either way round. */
function sameLine(first: readonly number[], second: readonly number[], tolerance: number): boolean {
    return (
        (nearPoint(first, second, tolerance) && nearPoint(first.slice(2), second.slice(2), tolerance)) ||
        (nearPoint(first, second.slice(2), tolerance) && nearPoint(first.slice(2), second, tolerance))
    );
}

/** Whether two cubics draw one curve: the same poles in order, or poled in reverse. */
function sameBezier(first: readonly number[], second: readonly number[], tolerance: number): boolean {
    // the same cubic poled in reverse: pole i answers pole 3−i
    const reversed =
        first.length === second.length &&
        nearPoint(first, second.slice(6), tolerance) &&
        nearPoint(first.slice(2), second.slice(4), tolerance) &&
        nearPoint(first.slice(4), second.slice(2), tolerance) &&
        nearPoint(first.slice(6), second, tolerance);
    return sameInPlace(first, second, tolerance) || reversed;
}

/** Whether two conics draw one arc: the same poles in order, or the same arc read end for start. */
function sameConic(first: readonly number[], second: readonly number[], tolerance: number): boolean {
    // the same arc read end-for-start: poles swap places, rho keeps its own
    const reversed =
        nearPoint(first, second.slice(4), tolerance) &&
        nearPoint(first.slice(2), second.slice(2), tolerance) &&
        nearPoint(first.slice(4), second, tolerance) &&
        near(first[6], second[6], tolerance);
    return sameInPlace(first, second, tolerance) || reversed;
}

/** Whether two ellipseArcs draw one curve: one frame, one rim pair, swept the same way round. */
function sameEllipseArc(first: readonly number[], second: readonly number[], tolerance: number): boolean {
    // frame and rim tell an arc from its complement only with the sweep's middle —
    // the two share the frame and the rim point pair
    const rimSame =
        (nearPoint(first.slice(6), second.slice(6), tolerance) &&
            nearPoint(first.slice(8), second.slice(8), tolerance)) ||
        (nearPoint(first.slice(6), second.slice(8), tolerance) &&
            nearPoint(first.slice(8), second.slice(6), tolerance));
    return (
        sameEllipseFrame(first, second, tolerance) &&
        rimSame &&
        nearPoint(ellipseArcMiddle(first), ellipseArcMiddle(second), tolerance)
    );
}

/**
 * Whether two ellipse frames draw one curve: same center, and the axis vectors agreeing
 * up to sign and order — (c, u, v), (c, −u, v) and (c, v, u) all parametrize the same
 * ellipse.
 */
function sameEllipseFrame(first: readonly number[], second: readonly number[], tolerance: number): boolean {
    if (!nearPoint(first, second, tolerance)) return false;
    const u = [first[2] - first[0], first[3] - first[1]];
    const v = [first[4] - first[0], first[5] - first[1]];
    const u2 = [second[2] - second[0], second[3] - second[1]];
    const v2 = [second[4] - second[0], second[5] - second[1]];
    // an axis vector matches up to its sign: the frame point may sit on either end of the axis
    const match = (a: number[], b: number[]) =>
        (near(a[0], b[0], tolerance) && near(a[1], b[1], tolerance)) ||
        (near(a[0], -b[0], tolerance) && near(a[1], -b[1], tolerance));
    return (match(u, u2) && match(v, v2)) || (match(u, v2) && match(v, u2));
}

/**
 * The point an ellipseArc's sweep passes through at its middle. The axes are perpendicular
 * (the structural constraint), so a point's frame angle reads off the axis projections,
 * and the sweep runs counter-clockwise in the frame from the start's angle.
 */
function ellipseArcMiddle(params: readonly number[]): [number, number] {
    const [cx, cy, mx, my, nx, ny, sx, sy, ex, ey] = params;
    const u = [mx - cx, my - cy];
    const v = [nx - cx, ny - cy];
    const angleOf = (x: number, y: number) => {
        const dx = x - cx;
        const dy = y - cy;
        return Math.atan2(
            (dx * v[0] + dy * v[1]) / (v[0] * v[0] + v[1] * v[1]),
            (dx * u[0] + dy * u[1]) / (u[0] * u[0] + u[1] * u[1]),
        );
    };
    const start = angleOf(sx, sy);
    const sweep = (angleOf(ex, ey) - start + Math.PI * 4) % (Math.PI * 2);
    const middle = start + sweep / 2;
    return [
        cx + u[0] * Math.cos(middle) + v[0] * Math.sin(middle),
        cy + u[1] * Math.cos(middle) + v[1] * Math.sin(middle),
    ];
}

/** Sketch (u, v) → world: origin + xvec * u + yvec * v. */
export function toWorld(plane: Plane, u: number, v: number): XYZ {
    return plane.origin.add(plane.xvec.multiply(u)).add(plane.yvec.multiply(v));
}

/**
 * World point → sketch (u, v): project onto the plane, then dot with xvec / yvec.
 */
export function toUV(plane: Plane, point: XYZ): [number, number] {
    const vector = plane.project(point).sub(plane.origin);
    return [vector.dot(plane.xvec), vector.dot(plane.yvec)];
}
