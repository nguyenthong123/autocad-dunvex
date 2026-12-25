// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type {
    NurbsSpec,
    OffsetCurveRef,
    SketchEntityData,
    SketchEntityType,
    SketchPointRef,
} from "./sketchModel";

/** A point of a copy — its id only exists once the copy has been created. */
export interface CopyPoint {
    readonly copyIndex: number;
    readonly pointIndex: number;
}

/** One copy worked out ahead of the solver mutation: the source, and the final geometry. */
export interface OffsetCopy {
    readonly source: SketchEntityData;
    /** Read off the solver: `entity()` does not carry the flag, `entities()` does. */
    readonly construction: boolean;
    /**
     * The copy's own kind: the source's for the families garlic can tie — a line, a circle, an
     * arc — and `offsetCurve` for the five whose parallel curve is not a curve of their own kind.
     */
    readonly type: SketchEntityType;
    params: number[];
    /** An `offsetCurve` copy's source and distance; its construction constants are the source's. */
    readonly offset?: OffsetCurveRef;
    /** An `offsetCurve` copy of a NURBS source carries the source's spec, its params need it. */
    readonly nurbs?: NurbsSpec;
}

/** The geometry a copy gets: its kind, its params, and the spec a `nurbs` source is read with. */
export interface OffsetGeometry {
    readonly type: SketchEntityType;
    readonly params: number[];
    readonly nurbs?: NurbsSpec;
    readonly offset?: OffsetCurveRef;
}

/**
 * A line copy's ties. `Parallel` and the distance hold the copy on its source's left at
 * the offset distance, but leave its two ends free to slide along that line — so every
 * end no corner pins is tied to the source's own end instead: the segment from the
 * source's end to the copy's is `Perpendicular` to the source, which is what makes it
 * the offset vector rather than a slide. With the copy's carrier already the offset
 * line, that perpendicular meets it in exactly one point.
 *
 * Perpendicular rather than a distance between the two ends: the two would be *tangent*
 * there (the end of a perpendicular offset is the foot), and garlic's Jacobian is
 * singular at a tangency — the solve then stalls or reports a conflict depending on
 * where it started. The perpendicular states the same thing with no degeneracy, and
 * without a datum, so a free end costs no extra dimension label.
 *
 * The ends a corner *did* pin take no such tie: the join moved them to the corner's
 * intersection, which is generally not the source end's perpendicular foot (an open
 * chain's first segment is trimmed by the join, not translated).
 */
export interface LineTies {
    readonly copyIndex: number;
    readonly source: SketchEntityData;
    /** Point indices of the copy's ends that no corner pins. */
    readonly freePoints: readonly number[];
}

/** A joint between two picked entities: the endpoints that meet, and where. */
export interface SourceJoint {
    readonly refs: readonly SketchPointRef[];
    readonly at: [number, number];
    readonly branched: boolean;
}

/** Everything the offset decided, in terms of copy indices rather than entity ids. */
export interface OffsetPlan {
    readonly copies: OffsetCopy[];
    /** Coincidences stitching adjacent copies: one endpoint on each copy. */
    readonly joints: [CopyPoint, CopyPoint][];
    /** One entry per line copy: what holds it to its source. */
    readonly lines: readonly LineTies[];
    /** Joints left unjoined because three or more picked edges meet there. */
    readonly branched: number;
    /**
     * Joints whose offset carriers do not meet — two offset curves that stay apart
     * (parallel, concentric). Their raw offset endpoints already meet, so nothing is lost.
     */
    readonly noJoin: number;
}

export interface OffsetOutcome {
    /** Ids of the copies, in source order. */
    readonly createdEntityIds: number[];
    /**
     * The distance dimension each line copy landed as — the constraint id, plus the refs
     * the caller needs to place its label (`pointLineFoot` + `labelOnSegment`). The refs
     * are ordered so the dimension reads positive (see `distanceRefs`).
     */
    readonly dimensions: {
        readonly constraintId: number;
        readonly point: SketchPointRef;
        readonly line: [SketchPointRef, SketchPointRef];
    }[];
    readonly branched: number;
    readonly noJoin: number;
}

// ------------------------------------------------------------------ Geometry

/** What the endpoint and param readings need of an entity: its kind, and how its params lay out. */
