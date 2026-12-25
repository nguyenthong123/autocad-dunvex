// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Precision, Result } from "@chili3d/core";
import {
    entityDomain,
    entityPeriod,
    entityTangentAt,
    evaluateEntity,
    isClosedCurveType,
    offsetSideSign,
    projectSupport,
    segmentCrossing,
} from "./curveEval";
import { entityEndIndices } from "./curveGeometry";
import type { OffsetGeometry } from "./offsetShared";
import {
    entityRadius,
    type SketchEntityData,
    type SketchEntityType,
    type SketchPointRef,
} from "./sketchModel";

export type EntityParams = Pick<SketchEntityData, "type" | "params">;

/**
 * Endpoints taking part in a chain: the two ends of anything *open* — a line's, an arc's, an
 * ellipseArc's, and the numeric families' own first and last control points. A closed curve
 * (a circle, an ellipse) has none, so it never chains: there is no end of it for a
 * neighbour to meet.
 */
export function endpointIndices(entity: EntityParams): readonly number[] {
    return entityEndIndices(entity) ?? [];
}

/** The endpoint an entity's own direction starts from (an arc's centre is point 0). */
export function startPointIndex(entity: EntityParams): number {
    return entityEndIndices(entity)?.[0] ?? 0;
}

/** Every endpoint ref of `entity` that a chain can hang off. */
export function endpointRefs(entity: SketchEntityData): SketchPointRef[] {
    return endpointIndices(entity).map((pointIndex) => ({ entityId: entity.id, pointIndex }));
}

/**
 * The params a copy of `entity` gets at offset `d`, in the entity's own frame: positive
 * is *to the left of the direction the entity is stored in*, which is what makes one
 * sign mean one side of a whole chain.
 *
 * A line's is its left normal. An arc's direction is the counter-clockwise sweep from
 * its start to its end, and travelling that way the left side is the one toward the
 * centre — an arc offset outwards is a *negative* distance here, and it has to be: a
 * fillet arc sits between its two lines, and only "left" puts its copy on the same side
 * of the chain as theirs. A circle has no direction to be left of (`pointIndex 0` is its
 * centre and nothing else), so its positive is outward, the reading a lone circle ought
 * to have.
 *
 * What counts as too short or too small to offset is the sketch's own scale
 * (`Precision.Distance`), never a screen-relative tolerance: that one answers "are these
 * two endpoints the same corner?", and a zoomed-out view must not be able to turn real
 * geometry into degenerate geometry the tool then refuses.
 */
export function offsetParams(entity: SketchEntityData, d: number): Result<OffsetGeometry> {
    if (entity.type === "line") {
        const [x1, y1, x2, y2] = entity.params;
        const length = Math.hypot(x2 - x1, y2 - y1);
        if (length <= Precision.Distance) return Result.err("The picked line is too short to offset");
        const nx = -(y2 - y1) / length;
        const ny = (x2 - x1) / length;
        return Result.ok({ type: "line", params: [x1 + d * nx, y1 + d * ny, x2 + d * nx, y2 + d * ny] });
    }
    if (entity.type === "circle" || entity.type === "arc") {
        const [cx, cy] = entity.params;
        const radius = entityRadius(entity);
        if (radius <= Precision.Distance) return Result.err("The picked circle has no radius to offset");
        const shifted = entity.type === "circle" ? radius + d : radius - d;
        if (shifted <= Precision.Distance) return Result.err("The offset distance is more than the radius");
        if (entity.type === "circle") return Result.ok({ type: "circle", params: [cx, cy, shifted] });

        // an arc keeps its angular span: both ends ride the radius out
        const scale = shifted / radius;
        return Result.ok({
            type: "arc",
            params: [
                cx,
                cy,
                cx + (entity.params[2] - cx) * scale,
                cy + (entity.params[3] - cy) * scale,
                cx + (entity.params[4] - cx) * scale,
                cy + (entity.params[5] - cy) * scale,
            ],
        });
    }
    return offsetCurveGeometry(entity, d);
}

/** Above which the offset is sampled to find the crossings inside it. */
export const OFFSET_PROBE_SAMPLES = 64;

/**
 * The share of an offset copy's probes that has to land on the same existing entity for the copy
 * to be that entity over again. A copy lying along another curve puts *every* probe on it; a copy
 * merely crossing one puts the one or two probes nearest the crossing there, and no more.
 */
export const OFFSET_LANDS_FRACTION = 0.9;

/**
 * The offset of a curve garlic cannot tie, as an entity of its own kind: an `offsetCurve`
 * carries its source's params and says how far off it runs, and the *evaluation* is the
 * parallel curve (`curveEval.offsetAdapter`) — exact, and live, because it reads the source
 * wherever the source has got to.
 *
 * This is OpenCASCADE's answer too: `Geom_OffsetCurve` is a basis curve plus a distance,
 * because the offset of a curve is not a curve of its own kind and approximating one costs
 * control points the user then has to look at. The entity has none to look at — nothing of
 * it is a point — and its distance is the one handle.
 *
 * What the offset *can* still be is not a curve: past the source's own curvature the parallel
 * curve folds through itself. Onshape refuses those and so does this, before an entity exists
 * to hold one.
 */
function offsetCurveGeometry(entity: SketchEntityData, d: number): Result<OffsetGeometry> {
    if (offsetFolds(entity, d)) {
        return Result.err("The offset distance is larger than the geometry it comes from");
    }
    return Result.ok({
        type: "offsetCurve",
        params: [...entity.params],
        ...(entity.nurbs === undefined ? {} : { nurbs: { ...entity.nurbs, knots: [...entity.nurbs.knots] } }),
        offset: {
            sourceId: entity.id,
            // `isOffsettable` has already refused a point — a copy cannot run parallel to one
            sourceType: entity.type as Exclude<SketchEntityType, "offsetCurve" | "point">,
            distance: d,
        },
    });
}

/**
 * Where the offset's handle sits on a curve that has no analytic frame of its own, and which
 * way a positive distance moves it: the curve's own middle, along the very normal
 * `offsetPointAt` offsets by. The command draws its arrow here, so the drag and the op cannot
 * read "the same side" differently — which, for the numeric families, is the only reading of
 * "the side" there is.
 */
export function curveOffsetAnchor(
    entity: SketchEntityData,
): { point: [number, number]; direction: [number, number] } | undefined {
    const [start, end] = entityDomain(entity);
    const middle = (start + end) / 2;
    const point = evaluateEntity(entity, middle);
    const tangent = entityTangentAt(entity, middle);
    const norm = Math.hypot(tangent[0], tangent[1]);
    if (norm < 1e-12) return undefined;
    const nx = -tangent[1] / norm;
    const ny = tangent[0] / norm;
    const side = offsetSideSign(entity, point, nx, ny);
    return { point, direction: [side * nx, side * ny] };
}

/**
 * Where a point near an offset copy sits in the window that copy is drawn over — the source's
 * own parameter, which is what `OffsetCurveRef.window` is read and written in. The copy's
 * parameter *is* its source's (`offsetAdapter`), so this is the point's projection onto the
 * copy's support, Newton-polished rather than sampled: nothing can pin a copy's end, so the
 * number this answers *is* where the end lands.
 *
 * A periodic source **wraps**: the projection hands back a parameter inside one turn of the
 * *source's* origin, not of the copy's own span, so a value a whole period off is the same
 * place as the one meant. Asking which end is being moved cannot tell those apart — a window
 * spanning more than half a turn reads a point just past its origin end as one well inside it
 * — so the turn taken is the one nearest the span's middle, which is right for an end inside
 * the window and for one dragged past it alike.
 */
export function windowParameterAt(copy: SketchEntityData, point: readonly [number, number]): number {
    const [start, end] = entityDomain(copy);
    const at = projectSupport(copy, point).t;
    const period = entityPeriod(copy);
    if (period <= 0) return at;
    return at + Math.round(((start + end) / 2 - at) / period) * period;
}

/** The point at distance `d` off `entity`'s own normal, at the source's parameter `t`. */
function offsetPointAt(entity: SketchEntityData, d: number, t: number): [number, number] {
    const point = evaluateEntity(entity, t);
    const tangent = entityTangentAt(entity, t);
    const norm = Math.hypot(tangent[0], tangent[1]);
    const nx = norm < 1e-12 ? 0 : -tangent[1] / norm;
    const ny = norm < 1e-12 ? 0 : tangent[0] / norm;
    const reach = offsetSideSign(entity, point, nx, ny) * d;
    return [point[0] + reach * nx, point[1] + reach * ny];
}

/**
 * Whether the offset stops being a curve somewhere — the offset running off what the geometry
 * can carry. Onshape refuses such an offset rather than trimming the loop out, the same answer
 * this tool gives, and there are two ways to see one coming.
 *
 * **Curvature.** Offsetting a stretch by more than its local radius of curvature folds it
 * through itself. Travelling along the offset, `1 − ρκ` is what is left of the curve's own
 * speed — ρ the reach along the left normal, κ the signed curvature — so where that reaches
 * zero the offset has a cusp, and past it the curve runs backwards.
 *
 * **Crossing.** The offset polyline may still run into itself somewhere the curvature never
 * folds, a long offset closing a narrow gap. Two of its segments that do not share an end may
 * not cross; a closed source's first and last samples are the same point, so its seam is not
 * one, and no other pair of neighbours is ever tested.
 */
export function offsetFolds(entity: SketchEntityData, d: number): boolean {
    const geometry = offsetProbeGeometry(entity, d);
    return exceedsCurvature(geometry) || crossesItself(geometry.points, isClosedCurveType(entity.type));
}

/** One probe of the offset: where its points are, and what the curve is doing there. */
interface OffsetProbe {
    readonly points: [number, number][];
    readonly tangents: [number, number][];
    /** The signed reach along the left normal at each probe — `d` the way the offset goes. */
    readonly reaches: number[];
    /** The source's own parameters, in order. */
    readonly parameters: number[];
}

/** The offset, probed evenly over the source's parameter for the two fold tests above. */
function offsetProbeGeometry(entity: SketchEntityData, d: number): OffsetProbe {
    const [start, end] = entityDomain(entity);
    const points: [number, number][] = [];
    const tangents: [number, number][] = [];
    const reaches: number[] = [];
    const parameters: number[] = [];
    for (let i = 0; i < OFFSET_PROBE_SAMPLES; i++) {
        const t = start + ((end - start) * i) / (OFFSET_PROBE_SAMPLES - 1);
        const point = evaluateEntity(entity, t);
        const tangent = entityTangentAt(entity, t);
        const norm = Math.hypot(tangent[0], tangent[1]);
        points.push(offsetPointAt(entity, d, t));
        tangents.push(tangent);
        reaches.push(offsetSideSign(entity, point, -tangent[1] / norm, tangent[0] / norm) * d);
        parameters.push(t);
    }
    return { points, tangents, reaches, parameters };
}

/** Whether the offset has a cusp inside the probed stretch (see `offsetFolds`). */
function exceedsCurvature(probe: OffsetProbe): boolean {
    const angles = unwrappedAngles(probe.tangents);
    for (let i = 1; i < angles.length - 1; i++) {
        const step = probe.parameters[i + 1] - probe.parameters[i - 1];
        const speed = Math.hypot(probe.tangents[i][0], probe.tangents[i][1]);
        if (step === 0 || speed < 1e-12) continue;
        // κ = dθ/ds, the turn per unit of length rather than per unit of parameter
        const curvature = (angles[i + 1] - angles[i - 1]) / step / speed;
        if (1 - probe.reaches[i] * curvature <= OFFSET_FOLD_EPSILON) return true;
    }
    return false;
}

/** The tangent angles, unwrapped so a turn through ±π does not read as a jump backwards. */
function unwrappedAngles(tangents: readonly [number, number][]): number[] {
    const full = Math.PI * 2;
    const angles: number[] = [];
    let previous = 0;
    for (const [index, tangent] of tangents.entries()) {
        const angle = Math.atan2(tangent[1], tangent[0]);
        if (index === 0) {
            previous = angle;
        } else {
            const turn = ((((angle - previous + Math.PI) % full) + full) % full) - Math.PI;
            previous += turn;
        }
        angles.push(previous);
    }
    return angles;
}

/** How close to a cusp the curvature test lets an offset come before it refuses. */
const OFFSET_FOLD_EPSILON = 1e-6;

/** Whether the probed offset polyline crosses itself (see `offsetFolds`). */
function crossesItself(points: readonly [number, number][], closed: boolean): boolean {
    for (let first = 1; first < points.length; first++) {
        for (let second = first + 2; second < points.length; second++) {
            if (closed && first === 1 && second === points.length - 1) continue;
            const crossing = segmentCrossing(
                points[first - 1],
                points[first],
                points[second - 1],
                points[second],
            );
            if (crossing !== undefined) return true;
        }
    }
    return false;
}

/**
 * Where a point sits in an entity's params (`pointIndex` → param offset). Only an arc is
 * out of step: its centre leads the layout, so point 1 (its start) is params 2..3. Every
 * other family — the line, the ellipseArc, the numeric curves whose point *i* is control
 * point *i* — lays its points out from param 0.
 */
