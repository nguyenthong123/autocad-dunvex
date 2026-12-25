// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Precision, pointLineSignedDistance, Result } from "@chili3d/core";
import { type CurveEntity, entityDomain, evaluateEntity, intersectCurves, projectPoint } from "./curveEval";
import { entityEndIndices } from "./curveGeometry";
import {
    type EntityParams,
    endpointIndices,
    endpointRefs,
    OFFSET_LANDS_FRACTION,
    OFFSET_PROBE_SAMPLES,
    offsetParams,
    startPointIndex,
} from "./offsetGeometry";
import type { CopyPoint, LineTies, OffsetCopy, OffsetPlan, SourceJoint } from "./offsetShared";
import {
    ConstraintKind,
    pointRefKey,
    type SketchEntityData,
    type SketchEntityType,
    type SketchPointRef,
    sameEntityGeometry,
} from "./sketchModel";
import type { SketchSolver } from "./solver";
import { lineRefs } from "./solverEntities";

function paramOffsetOf(type: SketchEntityType, pointIndex: number): number {
    return type === "arc" ? 2 + (pointIndex - 1) * 2 : pointIndex * 2;
}

/**
 * The point of a *copy* that answers one of its source's — the index a copy's own refs and
 * ties are written with. A line, a circle and an arc are laid out as their source is, so the
 * index carries over; an `offsetCurve` copy is laid out as nothing at all, since its params
 * are its source's and not a parameter of its own.
 */
function copyPointIndex(copy: OffsetCopy, sourceIndex: number): number | undefined {
    // An offset copy has no point at all — nothing of it is a parameter — so a corner through
    // one cannot be stitched, whatever index the source's end had.
    if (copy.offset !== undefined) return undefined;
    return sourceIndex;
}

/** Moves one of a copy's points — its own index, see `copyPointIndex` — onto `at`. */
function moveCopyPoint(copy: OffsetCopy, pointIndex: number, at: readonly [number, number]): void {
    const offset = paramOffsetOf(copy.type, pointIndex);
    copy.params[offset] = at[0];
    copy.params[offset + 1] = at[1];
}

/** An offset curve's carrier: the infinite line, or the whole circle an arc rides. */
type Carrier =
    | { readonly kind: "line"; readonly a: [number, number]; readonly b: [number, number] }
    | { readonly kind: "circle"; readonly center: [number, number]; readonly radius: number };

function carrierOf(type: SketchEntityType, params: readonly number[]): Carrier {
    if (type === "line") {
        return { kind: "line", a: [params[0], params[1]], b: [params[2], params[3]] };
    }
    const radius = type === "circle" ? params[2] : Math.hypot(params[2] - params[0], params[3] - params[1]);
    return { kind: "circle", center: [params[0], params[1]], radius };
}

/** The crossing of two lines, or undefined when they are parallel (or degenerate). */
function lineLineIntersection(
    a1: [number, number],
    a2: [number, number],
    b1: [number, number],
    b2: [number, number],
): [number, number] | undefined {
    const d1 = [a2[0] - a1[0], a2[1] - a1[1]];
    const d2 = [b2[0] - b1[0], b2[1] - b1[1]];
    const denom = d1[0] * d2[1] - d1[1] * d2[0];
    const scale = Math.hypot(d1[0], d1[1]) * Math.hypot(d2[0], d2[1]);
    // a sine below the sketch's own angle tolerance is parallel, and so is a collapsed line
    if (scale <= Precision.Float || Math.abs(denom) <= Precision.Angle * scale) return undefined;
    const t = ((b1[0] - a1[0]) * d2[1] - (b1[1] - a1[1]) * d2[0]) / denom;
    return [a1[0] + t * d1[0], a1[1] + t * d1[1]];
}

/** Where a line's carrier crosses a circle's. */
function lineCircleIntersections(
    a: [number, number],
    b: [number, number],
    center: [number, number],
    radius: number,
): [number, number][] {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const length = Math.hypot(dx, dy);
    if (length <= Precision.Float) return [];
    const t = ((center[0] - a[0]) * dx + (center[1] - a[1]) * dy) / (length * length);
    const foot: [number, number] = [a[0] + t * dx, a[1] + t * dy];
    const h2 = radius * radius - (foot[0] - center[0]) ** 2 - (foot[1] - center[1]) ** 2;
    if (h2 < 0) return [];
    const h = Math.sqrt(h2);
    const nx = -dy / length;
    const ny = dx / length;
    return h <= Precision.Float
        ? [foot]
        : [
              [foot[0] + nx * h, foot[1] + ny * h],
              [foot[0] - nx * h, foot[1] - ny * h],
          ];
}

/** Where two circles' carriers cross; concentric circles cross nowhere. */
function circleCircleIntersections(
    first: [number, number],
    firstRadius: number,
    second: [number, number],
    secondRadius: number,
): [number, number][] {
    const dx = second[0] - first[0];
    const dy = second[1] - first[1];
    const distance = Math.hypot(dx, dy);
    if (distance <= Precision.Float) return [];
    if (distance > firstRadius + secondRadius || distance < Math.abs(firstRadius - secondRadius)) {
        return [];
    }
    const along =
        (firstRadius * firstRadius - secondRadius * secondRadius + distance * distance) / (2 * distance);
    const h2 = firstRadius * firstRadius - along * along;
    const h = h2 <= 0 ? 0 : Math.sqrt(h2);
    const mid: [number, number] = [first[0] + (along * dx) / distance, first[1] + (along * dy) / distance];
    if (h === 0) return [mid];
    return [
        [mid[0] - (h * dy) / distance, mid[1] + (h * dx) / distance],
        [mid[0] + (h * dy) / distance, mid[1] - (h * dx) / distance],
    ];
}

/** Every crossing of two carriers. */
function carrierIntersections(first: Carrier, second: Carrier): [number, number][] {
    if (first.kind === "line" && second.kind === "line") {
        const crossing = lineLineIntersection(first.a, first.b, second.a, second.b);
        return crossing === undefined ? [] : [crossing];
    }
    if (first.kind === "line" && second.kind === "circle") {
        return lineCircleIntersections(first.a, first.b, second.center, second.radius);
    }
    if (first.kind === "circle" && second.kind === "line") {
        return lineCircleIntersections(second.a, second.b, first.center, first.radius);
    }
    if (first.kind === "circle" && second.kind === "circle") {
        return circleCircleIntersections(first.center, first.radius, second.center, second.radius);
    }
    return [];
}

/**
 * The crossing the joined corner takes: the one nearest the corner the sources shared.
 * An offset pair can cross twice where the offset pushed one curve past another (two
 * arcs, say), and the far crossing is the wrong corner of the chain.
 */
function nearestCrossing(
    crossings: readonly [number, number][],
    near: readonly [number, number],
): [number, number] | undefined {
    let best: [number, number] | undefined;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const crossing of crossings) {
        const distance = Math.hypot(crossing[0] - near[0], crossing[1] - near[1]);
        if (distance < bestDistance) {
            bestDistance = distance;
            best = crossing;
        }
    }
    return best;
}

/** Whether a copy of this kind has an analytic carrier to intersect (`carrierOf`). */
function hasCarrier(type: SketchEntityType): boolean {
    return type === "line" || type === "circle" || type === "arc";
}

/** A copy as the curve math reads it, for the crossing search below. */
function copyCurve(copy: OffsetCopy): CurveEntity {
    return { type: copy.type, params: copy.params, nurbs: copy.nurbs, offset: copy.offset };
}

// ------------------------------------------------------------------ Chain analysis

/** Position of a point ref, as the sketch's own (u, v). */
function pointAt(solver: SketchSolver, ref: SketchPointRef): [number, number] {
    return solver.pointOf(ref);
}

/**
 * The joints among the picked entities: endpoints that meet. The coincidence constraint
 * is what normally says so, but a corner can also be merely *drawn* coincident (trimmed
 * geometry, an imported sketch), so a positional comparison backs it up — the same pair
 * of tests `cornerOps.cornerBetween` makes for a fillet's corner.
 *
 * The coincidences are read straight off the constraints rather than through
 * `coincidentGroup`: an arc's structural `PointOnArc` ties its centre to its own ends,
 * so that walk hands back the whole arc and two arcs that merely *meet* would each come
 * back as one group of three or more — a branch that is not there.
 */
function findJoints(
    solver: SketchSolver,
    sources: readonly SketchEntityData[],
    tolerance: number,
): SourceJoint[] {
    return endpointGroups(solver, sources, tolerance)
        .filter((group) => group.length >= 2)
        .map((group) => ({
            refs: group,
            at: pointAt(solver, group[0]),
            branched: group.length > 2,
        }));
}

/** The picked entities' endpoints, grouped by which ones meet (see `findJoints`). */
function endpointGroups(
    solver: SketchSolver,
    sources: readonly SketchEntityData[],
    tolerance: number,
): SketchPointRef[][] {
    const refs = sources.flatMap(endpointRefs);
    const indexOf = new Map(refs.map((ref, index) => [pointRefKey(ref), index]));
    const finder = unionFind(refs);

    // coincidence first: it names the two endpoints exactly
    for (const constraint of solver.toData().constraints) {
        if (constraint.kind !== ConstraintKind.P2PCoincident || constraint.refs.length !== 2) continue;
        const first = indexOf.get(pointRefKey(constraint.refs[0]));
        const second = indexOf.get(pointRefKey(constraint.refs[1]));
        if (first !== undefined && second !== undefined) finder.union(first, second);
    }
    // then position: a corner can also be merely *drawn* coincident
    for (let i = 0; i < refs.length; i++) {
        for (let j = i + 1; j < refs.length; j++) {
            const [a, b] = [pointAt(solver, refs[i]), pointAt(solver, refs[j])];
            if (Math.hypot(a[0] - b[0], a[1] - b[1]) <= tolerance) finder.union(i, j);
        }
    }
    return finder.groups();
}

/**
 * The union-find the endpoint grouping runs on. Two endpoints of the *same* entity never
 * join: an entity meeting itself is not a corner, and letting its ends merge would make a
 * whole arc one joint.
 */
function unionFind(refs: readonly SketchPointRef[]): {
    union(a: number, b: number): void;
    groups(): SketchPointRef[][];
} {
    const parent = refs.map((_, index) => index);
    const root = (index: number): number => {
        let current = index;
        while (parent[current] !== current) current = parent[current];
        return current;
    };
    return {
        union(a: number, b: number): void {
            if (refs[a].entityId === refs[b].entityId) return;
            const [ra, rb] = [root(a), root(b)];
            if (ra !== rb) parent[rb] = ra;
        },
        groups(): SketchPointRef[][] {
            const grouped = new Map<number, SketchPointRef[]>();
            refs.forEach((ref, index) => {
                const group = grouped.get(root(index)) ?? [];
                group.push(ref);
                grouped.set(root(index), group);
            });
            return [...grouped.values()];
        },
    };
}

/**
 * The traversal sign of every picked entity: +1 when the entity's own direction is the
 * direction the chain is walked in, −1 when it is walked backwards. A chain is walked
 * from the anchor — the first picked entity, in its own direction — and each neighbour
 * continues from the endpoint it meets, so every entity of one component agrees on which
 * side "left" is. Components the anchor is not in are walked from their own first
 * entity, which is what keeps the second loop of a two-loop pick from mixing its sides.
 *
 * Entities at a branched joint stay on their own direction and are not followed: there
 * is no single "the" other side to continue from.
 */
function orientEntities(
    sources: readonly SketchEntityData[],
    joints: readonly SourceJoint[],
): Map<number, number> {
    const byId = new Map(sources.map((source) => [source.id, source]));
    const jointAt = new Map<string, SourceJoint>();
    for (const joint of joints) {
        if (joint.branched) continue;
        for (const ref of joint.refs) jointAt.set(pointRefKey(ref), joint);
    }

    const signOf = new Map<number, number>();
    for (const anchor of sources) {
        if (signOf.has(anchor.id)) continue;
        walkChain(anchor, signOf, byId, jointAt);
    }
    return signOf;
}

/**
 * Walks the chain `anchor` belongs to, in the anchor's own direction, writing a sign for
 * every entity it reaches. Breadth-first over a growing array rather than a queue: the
 * walk is short and the order only has to be deterministic.
 */
function walkChain(
    anchor: SketchEntityData,
    signOf: Map<number, number>,
    byId: ReadonlyMap<number, SketchEntityData>,
    jointAt: ReadonlyMap<string, SourceJoint>,
): void {
    signOf.set(anchor.id, 1);
    const queue = [anchor.id];
    for (let head = 0; head < queue.length; head++) {
        const entity = byId.get(queue[head]);
        if (entity === undefined) continue;
        const sign = signOf.get(entity.id) ?? 1;
        // the endpoint the walk leaves by: an entity walked backwards is left at the
        // end it would otherwise have started from
        const exit = sign === 1 ? otherEndIndex(entity) : startPointIndex(entity);
        const joint = jointAt.get(pointRefKey({ entityId: entity.id, pointIndex: exit }));
        if (joint === undefined) continue;
        for (const ref of joint.refs) {
            const neighbour = byId.get(ref.entityId);
            if (neighbour === undefined || signOf.has(neighbour.id)) continue;
            signOf.set(neighbour.id, ref.pointIndex === startPointIndex(neighbour) ? 1 : -1);
            queue.push(neighbour.id);
        }
    }
}

/** The endpoint opposite `pointIndex` on an entity with two of them. */
function otherEndIndex(entity: EntityParams): number {
    return entityEndIndices(entity)?.[1] ?? 0;
}

// ------------------------------------------------------------------ Planning

/** Key of a copy's endpoint, for "was this end joined?" bookkeeping. */
function copyPointKey(point: CopyPoint): string {
    return `${point.copyIndex}:${point.pointIndex}`;
}

/**
 * A picked entity the offset can copy: any real curve geometry — every curve kind has an
 * offset. A point has no curve to run parallel to, so it is silently not a source, the way
 * a datum or external id is not — and a text is not one either: its contours are many
 * curves, not the one an offset copy reads its geometry through.
 */
function isOffsettable(entity: SketchEntityData | undefined): entity is SketchEntityData {
    return entity !== undefined && entity.type !== "point" && entity.type !== "text";
}

/**
 * Everything the offset would do, worked out before the solver is touched: the copies
 * with their final (joined) params, the constraints to tie them, and what could not be
 * done. Pure geometry and `solver` reads — the preview draws exactly this.
 */
export function planOffset(
    solver: SketchSolver,
    sourceIds: readonly number[],
    distance: number,
    tolerance: number,
): Result<OffsetPlan> {
    const sources = offsettableSources(solver, sourceIds);
    if (sources.length === 0) return Result.err("Nothing to offset");

    const joints = findJoints(solver, sources, tolerance);
    const copies = plannedCopies(solver, sources, orientEntities(sources, joints), distance);
    if (!copies.isOk) return Result.err(copies.error);

    const corners = joinCorners(copies.value, joints);
    for (const copy of copies.value) {
        const problem = validateCopy(copy);
        if (problem !== undefined) return Result.err(problem);
    }
    const duplicate = findDuplicate(copies.value, solver);
    if (duplicate !== undefined) return Result.err(duplicate);

    return Result.ok({
        copies: copies.value,
        joints: corners.joints,
        lines: lineTies(copies.value, corners.joined),
        branched: corners.branched,
        noJoin: corners.noJoin,
    });
}

/** The picked entities an offset can copy: real geometry of a kind that has an offset. */
function offsettableSources(solver: SketchSolver, sourceIds: readonly number[]): SketchEntityData[] {
    return [...new Set(sourceIds)]
        .filter((id) => !solver.isFixed(id))
        .map((id) => solver.entity(id))
        .filter(isOffsettable);
}

/** The copy of every source, shifted `distance` to its own left (see `offsetParams`). */
function plannedCopies(
    solver: SketchSolver,
    sources: readonly SketchEntityData[],
    signOf: ReadonlyMap<number, number>,
    distance: number,
): Result<OffsetCopy[]> {
    const copies: OffsetCopy[] = [];
    for (const source of sources) {
        const geometry = offsetParams(source, (signOf.get(source.id) ?? 1) * distance);
        if (!geometry.isOk) return Result.err(geometry.error);
        copies.push({
            source,
            construction: solver.isConstruction(source.id),
            type: geometry.value.type,
            params: geometry.value.params,
            ...(geometry.value.nurbs === undefined ? {} : { nurbs: geometry.value.nurbs }),
            ...(geometry.value.offset === undefined ? {} : { offset: geometry.value.offset }),
        });
    }
    return Result.ok(copies);
}

/** What joining the corners did: the stitches to add, and what could not be joined. */
interface JoinedCorners {
    readonly joints: [CopyPoint, CopyPoint][];
    /** The copy endpoints a corner pinned — the others are free to tie to their source's. */
    readonly joined: ReadonlySet<string>;
    readonly branched: number;
    readonly noJoin: number;
}

/**
 * Moves every pair of joined copies onto the crossing of their carriers (see the module
 * header), leaving the stitch to be added with the other constraints. The pairs that
 * cannot be joined are counted rather than guessed at.
 */
function joinCorners(copies: OffsetCopy[], joints: readonly SourceJoint[]): JoinedCorners {
    const copyIndexOf = new Map(copies.map((copy, index) => [copy.source.id, index]));
    const joined = new Set<string>();
    const crossings: [CopyPoint, CopyPoint][] = [];
    let branched = 0;
    let noJoin = 0;
    for (const joint of joints) {
        if (joint.branched) {
            branched++;
            continue;
        }
        const pair = cornerPair(joint, copyIndexOf, copies);
        const crossing = pair === undefined ? undefined : cornerCrossing(copies, pair, joint.at);
        // Three things a missing pair can mean, and only one of them is a corner left
        // unjoined: a joint whose copies are not both here is not the join's to make; a copy
        // with no point to stitch (an offset copy) is one it cannot make at all; and a pair
        // whose offset carriers stay apart is one it set out to make and could not.
        if (pair === undefined) {
            if (joint.refs.every((ref) => copyIndexOf.has(ref.entityId))) noJoin++;
            continue;
        }
        if (crossing === undefined) {
            noJoin++;
            continue;
        }
        const [first, second] = pair;
        moveCopyPoint(copies[first.copyIndex], first.pointIndex, crossing);
        moveCopyPoint(copies[second.copyIndex], second.pointIndex, crossing);
        joined.add(copyPointKey(first));
        joined.add(copyPointKey(second));
        crossings.push([first, second]);
    }
    return { joints: crossings, joined, branched, noJoin };
}

/**
 * Where two offset copies meet, near the corner their sources shared. The crossing is
 * taken from the copies' *carriers* — the whole line, the whole circle — never from the
 * trimmed curves (see the module header). The carriers of offset neighbours stay apart
 * only when the sources were parallel or concentric there; the raw offset endpoints meet
 * in that case, so the corner holds either way.
 *
 * An `offsetCurve` copy has no carrier either — it is a parallel curve of no analytic kind, and
 * its own params are its source's — so a pair involving one is met through the curves' own
 * *support* crossings instead, which is the same reading: a line as its infinite extension, an
 * ellipseArc as its whole ellipse, a NURBS as its end span carried on.
 */
function cornerCrossing(
    copies: readonly OffsetCopy[],
    pair: readonly [CopyPoint, CopyPoint],
    at: readonly [number, number],
): [number, number] | undefined {
    const [first, second] = pair;
    const one = copies[first.copyIndex];
    const other = copies[second.copyIndex];
    const crossings =
        hasCarrier(one.type) && hasCarrier(other.type)
            ? carrierIntersections(carrierOf(one.type, one.params), carrierOf(other.type, other.params))
            : intersectCurves(copyCurve(one), copyCurve(other), true).map((crossing) => crossing.point);
    return nearestCrossing(crossings, at);
}

/** The two copy endpoints a joint pins — the copies of the entities it joins. */
function cornerPair(
    joint: SourceJoint,
    copyIndexOf: ReadonlyMap<number, number>,
    copies: readonly OffsetCopy[],
): [CopyPoint, CopyPoint] | undefined {
    const [refA, refB] = joint.refs;
    const copyA = copyIndexOf.get(refA.entityId);
    const copyB = copyIndexOf.get(refB.entityId);
    if (copyA === undefined || copyB === undefined) return undefined;
    const [firstIndex, secondIndex] = [
        copyPointIndex(copies[copyA], refA.pointIndex),
        copyPointIndex(copies[copyB], refB.pointIndex),
    ];
    if (firstIndex === undefined || secondIndex === undefined) return undefined;
    return [
        { copyIndex: copyA, pointIndex: firstIndex },
        { copyIndex: copyB, pointIndex: secondIndex },
    ];
}

/** A line copy's ties: where to measure from, and which of its ends no corner pinned. */
export function lineTies(copies: readonly OffsetCopy[], joined: ReadonlySet<string>): LineTies[] {
    return copies.flatMap((copy, copyIndex) =>
        copy.source.type === "line"
            ? [
                  {
                      copyIndex,
                      source: copy.source,
                      freePoints: endpointIndices(copy.source).filter(
                          (pointIndex) => !joined.has(copyPointKey({ copyIndex, pointIndex })),
                      ),
                  },
              ]
            : [],
    );
}

/**
 * Whether a joined copy still reads as an offset of its source. Joining a corner can
 * push a segment past its neighbour when the distance is larger than the geometry the
 * corner turns through — the offset then runs backwards, which is not a shape.
 */
function validateCopy(copy: OffsetCopy): string | undefined {
    if (copy.source.type === "line") {
        const [x1, y1, x2, y2] = copy.source.params;
        const [a1, b1, a2, b2] = copy.params;
        const dot = (x2 - x1) * (a2 - a1) + (y2 - y1) * (b2 - b1);
        if (dot <= 0) return "The offset distance is larger than the geometry it comes from";
        return undefined;
    }
    if (copy.source.type === "arc") {
        // an arc's start and end at the same point is the one degenerate join: the
        // offset circle is smaller, so the two ends can meet and leave no span at all
        // (an arc always sweeps counter-clockwise, so a negative raw sweep is not one)
        const [, , sx, sy, ex, ey] = copy.params;
        if (Math.hypot(ex - sx, ey - sy) <= Precision.Float) {
            return "The offset distance is larger than the geometry it comes from";
        }
    }
    return undefined;
}

/**
 * A copy landing on geometry the sketch already has — its own source when the distance
 * is nothing, a neighbour it happens to line up with, another copy. Overlapping edges
 * send profile building down the kernel path (`needsKernelSplit`), so this is refused
 * rather than left to surface later as a shape that will not build.
 *
 * The comparison is `sameEntityGeometry`, which returns false the moment two entities are of
 * different kinds — and an `offsetCurve` copy is of a kind no other curve is, so it is never
 * seen landing on anything by that route. Its own geometry is read instead (`landsOnGeometry`),
 * which is what catches the overwhelmingly common case: a copy lying on the geometry it came
 * from.
 */
function findDuplicate(copies: readonly OffsetCopy[], solver: SketchSolver): string | undefined {
    // a text is left out: it is no single curve, so neither the params comparison nor the
    // probe-landing walk could read it — and a copy landing on a glyph is no duplicate anyway
    const present: CurveEntity[] = solver
        .entities()
        .filter((entity) => entity.type !== "text")
        .map((entity) => ({
            type: entity.type,
            params: entity.params,
            nurbs: entity.nurbs,
            offset: entity.offset,
        }));
    for (const copy of copies) {
        // An offset copy's params are its *source's*, so the params comparison below cannot
        // read it: it would match the source itself, which is the one thing the copy is
        // certainly not on. Its geometry is read instead.
        const duplicate =
            copy.offset === undefined
                ? present.some((other) =>
                      sameEntityGeometry(
                          other.type,
                          other.params,
                          copy.source.type,
                          copy.params,
                          Precision.Distance,
                      ),
                  )
                : landsOnGeometry(copy, present);
        if (duplicate) return "The offset lands on existing geometry";
        if (copy.offset === undefined) {
            present.push({ type: copy.source.type, params: copy.params, nurbs: copy.nurbs });
        } else {
            present.push({ type: copy.type, params: copy.params, nurbs: copy.nurbs, offset: copy.offset });
        }
    }
    return undefined;
}

/**
 * Whether the curve an offset copy draws already lies along something the sketch has.
 *
 * The copy is read at `OFFSET_PROBE_SAMPLES + 1` points, and an existing entity answers for it
 * only when it is *on* the copy for nearly all of them. Touching is not lying along: a curve
 * crossing the copy runs into it at one point, and a copy of a profile crosses the profile's own
 * centreline somewhere and nothing else — reading any single probe as "the copy is already
 * there" refuses that copy, which is the ordinary case rather than the degenerate one.
 *
 * Offset copies are the only ones read this way. A line's, circle's or arc's copy carries the
 * kind it copies, so `sameEntityGeometry` compares it slot by slot and needs no sampling; an
 * `offsetCurve` carries its *source's* params, which match the source itself.
 */
function landsOnGeometry(copy: OffsetCopy, present: readonly CurveEntity[]): boolean {
    const curve: CurveEntity = {
        type: copy.type,
        params: copy.params,
        nurbs: copy.nurbs,
        offset: copy.offset,
    };
    const [start, end] = entityDomain(curve);
    let lands = 0;
    const probes = OFFSET_PROBE_SAMPLES + 1;
    for (let index = 0; index < probes; index++) {
        const point = evaluateEntity(curve, start + ((end - start) * index) / OFFSET_PROBE_SAMPLES);
        if (present.some((other) => projectPoint(other, point).distance <= Precision.Distance)) {
            lands += 1;
        }
    }
    return lands / probes >= OFFSET_LANDS_FRACTION;
}

/**
 * The two endpoints of the source line, ordered so the point sits to the left of the direction
 * they give — the sign is a side marker on the datum (`datumSignIsSide`), and fixing which side
 * it is makes the offset's stored number a function of the geometry alone rather than of the way
 * the source line happened to be drawn. Swapping the endpoints is free: the line is the same line.
 */
export function distanceRefs(
    solver: SketchSolver,
    point: SketchPointRef,
    source: SketchEntityData,
): [SketchPointRef, SketchPointRef] {
    const [first, second] = lineRefs(source.id);
    const signed = pointLineSignedDistance(
        solver.pointOf(point),
        solver.pointOf(first),
        solver.pointOf(second),
    );
    return signed < 0 ? [second, first] : [first, second];
}

// ------------------------------------------------------------------ The op

/**
 * Offsets `sourceIds` by `distance` (sketch units, signed: positive is to the left of
 * each entity's own direction, which is outward for a circle and toward the centre for
 * an arc — see `offsetParams`) and ties the copies to their sources. `tolerance` is in
 * sketch units and decides both what counts as a shared corner and how short a line may
 * be, so the caller passes its screen tolerance, floored, as the corner commands do.
 *
 * It is *not* what decides whether the distance is an offset at all: that is the
 * sketch's own coincidence scale (`Precision.Distance`), since a copy closer than that
 * is the geometry it came from. Judging it by the screen instead would make the tool
 * refuse a real distance just because the view was zoomed out.
 *
 * The caller solves and commits: this op solves once itself, only so that a copy the
 * solver cannot hold is rolled back here rather than left half-applied in the sketch.
 */
