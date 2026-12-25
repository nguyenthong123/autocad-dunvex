// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { ParameterValue } from "@chili3d/core";
import type { EdgeRef } from "../features/edgeRef";
import type { SketchConstraintData, SketchDimensionAnchor, SketchPointRef } from "./sketchModelConstraint";
import type { SketchEntityData, SketchEntityType } from "./sketchModelEntity";

/**
 * An edge of another node projected onto the sketch plane as construction
 * geometry. The edge is re-matched on the source node's current shape via the
 * stored `EdgeRef` fingerprint (exact `edgeId` hit when the source tracks
 * edges); the last successfully resolved geometry is kept in `snapshot` (sketch
 * UV params in the layout of `type`), so constraints keep solving against stale
 * geometry when resolution fails (`dangling`). Constraints reference external
 * entities as ordinary `{ entityId, pointIndex }` refs — no format change.
 */
export interface ExternalRefData {
    /** Reserved negative id, allocated from `FIRST_EXTERNAL_ENTITY_ID` downward. */
    entityId: number;
    /** Source node (the part) the edge lives on. */
    nodeId: string;
    /** Edge fingerprint, with the kernel edgeId when the source provides one. */
    edge: EdgeRef;
    /** "profile" externals join profile building; "reference" ones never do. */
    role: "reference" | "profile";
    /**
     * Set by an explicit profile-role choice: the profile role option when
     * projecting edges, and every `sketch.toggleExternal` flip. Auto-derivation
     * never overrides a pinned ref (see `syncExternalRoles`). An explicit REFERENCE
     * pick (the default role option) stays unpinned — a promotable default: when a
     * constraint later references the edge, derivation promotes it to profile.
     * That is deliberate: reference-role edges never enter `generateShape`, so
     * promotion is the only way a referenced edge can close loops into faces.
     */
    pinned?: boolean;
    /** Last resolved params in sketch UV (line/circle/arc layout matching `type`). */
    snapshot: number[];
    /** Resolved sketch entity type. */
    type: SketchEntityType;
    /** Resolution failed at the last rebuild; `snapshot` is stale (but still builds profiles). */
    dangling?: boolean;
}

export type SketchArrayType = "linear" | "circular" | "curve";

/** How far one direction of a linear array steps, and how many it lays down. */
export interface SketchArrayAxis {
    /** Instances along this direction, the seed included; 1 lays down none. */
    readonly count: number;
    readonly spacing: ParameterValue;
}

/**
 * Where a circular array turns. A point of the sketch when the user put it on geometry — it
 * then follows that geometry the way a dimension follows what it measures — and a pair of
 * coordinates when they put it on empty space. That is Onshape's own pair: pick a reference,
 * or place a point.
 */
export type SketchArrayCenter =
    | { readonly type: "ref"; readonly ref: SketchPointRef }
    | { readonly type: "at"; readonly u: number; readonly v: number };

/**
 * How an array lays its instances out. Every reference is a *live* one — a point of a
 * real entity, or the origin and the X/Y datum axes — so the instances follow whatever
 * the referenced geometry does, exactly as a dimension follows the entity it measures.
 *
 * `spacing` and `twist` are `ParameterValue`s in display units (lengths in model units,
 * angles in degrees), resolved against the document's parameters by the solver's scope;
 * a literal is converted to solver storage units on the way in, an expression is kept as
 * written so `setScope` can re-resolve it — the same bargain a constraint datum makes
 * (`toDatumSource` / `resolveDatumSource`).
 *
 * Each pattern carries its own counts, and there is no count on the record beside them: a
 * linear pattern's two directions mean two numbers, and a total stored next to them would be
 * a second answer to the same question. `arrayInstanceTotal` is how the total is read.
 */
export type SketchArrayPattern =
    /**
     * Along the sketch's own two axes — the grid every pattern starts from. Each direction
     * has its own count and spacing, and a count of 1 means that direction lays down nothing
     * (which is how a single-direction pattern reads). A negative spacing runs the other way.
     */
    | { readonly type: "linear"; readonly x: SketchArrayAxis; readonly y: SketchArrayAxis }
    /**
     * Around `center` through `twist` — the total turn, counter-clockwise. `equalSpacing`
     * divides it by the count so the last instance lands back on the first (a full turn
     * spread over N); without it the turn is divided over N−1 steps and the last instance
     * lands exactly on `twist`.
     */
    | {
          readonly type: "circular";
          readonly center: SketchArrayCenter;
          readonly count: number;
          readonly twist: ParameterValue;
          readonly equalSpacing: boolean;
      }
    /** Along `curveId`, placed every `spacing` and turned to the curve's tangent there. */
    | {
          readonly type: "curve";
          readonly curveId: number;
          readonly count: number;
          readonly spacing: ParameterValue;
      };

/**
 * A pattern of sketch entities, held as a *definition* rather than as its result: the
 * instances are ordinary entities the solver derives on every solve (`SketchSolver`'s
 * `refreshArrays`), so editing the seed, the reference or a parameter moves the whole
 * pattern, and a re-opened sketch rebuilds it from this record alone.
 *
 * garlic has no pattern (and no directed-distance) constraint, so there is nothing that
 * could tie an instance to its seed the way a mirror ties its copy by symmetry — the
 * record *is* the tie. That is also why instances are read-only: their params are
 * written back from here on every solve, so a drag or a dimension on one would be
 * overwritten.
 *
 * A single instance *can* be taken out of the pattern, by deleting it (`null` in
 * `instanceEntityIds`): the count is then still the count, and the hole stays a hole —
 * raising it later adds new instances after the last one rather than filling it in. That is
 * Onshape's own rule for a deleted sketch-pattern occurrence, and it is what keeps the
 * count meaning what the tool says it means.
 */
export interface SketchArrayData {
    id: number;
    /** The entities being patterned; the seed itself is instance 0 and is not duplicated. */
    sourceIds: number[];
    /** Everything about how the instances are laid out — the counts included. */
    pattern: SketchArrayPattern;
    /**
     * The generated instances' entity ids, one slot per (instance, source): instance-major,
     * sources in their own order. Ids come from the solver's monotonic allocator and are
     * never reused, which is what keeps a `ProfileRef` fingerprint over a patterned region
     * stable across sessions — and what keeps a slot paired with the same instance for good.
     *
     * A `null` slot is an instance the user took *out* of the pattern (see
     * `SketchArrayData`'s own note): the slot stays, so the instances after it keep their
     * ids. Removing the entry instead would slide every later id one slot back and quietly
     * re-point a region fingerprint at a different hole.
     */
    instanceEntityIds: (number | null)[];
}

export interface SketchData {
    entities: SketchEntityData[];
    constraints: SketchConstraintData[];
    /** Datum label positions chosen by the user; absent when never placed. */
    anchors?: SketchDimensionAnchor[];
    /** Edges of other nodes usable as constraint targets (and optionally profiles). */
    externalRefs?: ExternalRefData[];
    /**
     * Timeline anchor per referenced parametric body (nodeId → feature count when
     * the sketch first referenced it). The sketch editor rolls each such body back
     * to this position for the session (see `computeSketchRollback`), so the plane
     * and external references resolve against the geometry they were captured from
     * and features added later are hidden while editing. Recorded only at capture
     * time (sketch creation on a face, `sketch.projectEdges`), never on the
     * resolution/generateShape path.
     */
    refPositions?: Record<string, number>;
    /**
     * Next real entity id (monotonic, counts up from 1). Entity ids are the primary
     * key of ProfileRef region identity, so a freed id is never reused — a stale
     * fingerprint could otherwise match a geometrically different region. Absent in
     * documents written before the counters; the solver then initializes it from the
     * current max entity id + 1.
     */
    entityIdSeq?: number;
    /**
     * Next external entity id (monotonic, counts down from FIRST_EXTERNAL_ENTITY_ID).
     * Same no-reuse guarantee as `entityIdSeq`; absent in pre-counter documents,
     * where the solver initializes it from the current min external id − 1.
     */
    externalIdSeq?: number;
    /**
     * Next constraint id (monotonic, counts up from 1). Constraint ids key the
     * persisted dimension anchors, so they carry the same no-reuse guarantee as
     * `entityIdSeq`: a freed id inherited by a later constraint would drag that
     * constraint's label to the old one's anchor. Absent in pre-counter documents,
     * where the solver initializes it from the current max constraint id + 1.
     */
    constraintIdSeq?: number;
    /**
     * The sketch's arrays (`SketchArrayData`). Absent when the sketch has none — like the
     * id counters, it is emitted only once it means something, because a no-op session
     * must round-trip `dataJson` byte-identically or exiting a sketch would record a
     * phantom history entry.
     *
     * The instances themselves are ordinary entries of `entities`: they are geometry the
     * profile builder and the mesher must see like any other, and an arc instance carries
     * the same structural `PointOnArc` constraint (`addArc`) that has to round-trip by id.
     * This record is what says which of those entities are derived, and from what.
     */
    arrays?: SketchArrayData[];
}

export function emptySketchData(): SketchData {
    return { entities: [], constraints: [] };
}

/**
 * Derives unpinned external-ref roles from the constraints referencing them: a ref
 * an asserted constraint (of any kind, driving dimensions included) points at is
 * "profile", one nothing asserts against is "reference". Refs with `pinned` keep
 * their stored role — an explicit user choice. Mutates in place; returns whether any
 * role changed. Applied when SketchData is finalized (solver `toData`, `loadData`),
 * never on the resolution/generateShape path.
 *
 * A *reference* dimension is not an assertion: it measures the geometry without
 * holding anything to it, so an edge projected only so that its length could be read
 * back must not be promoted into the profile by the reading — the promotion is what
 * makes an edge join the loops `generateShape` closes into faces.
 */
export function syncExternalRoles(data: Pick<SketchData, "constraints" | "externalRefs">): boolean {
    const refs = data.externalRefs;
    if (refs === undefined || refs.length === 0) return false;
    const referenced = new Set(
        data.constraints.filter((c) => c.driven !== true).flatMap((c) => c.refs.map((r) => r.entityId)),
    );
    let changed = false;
    for (const ref of refs) {
        if (ref.pinned === true) continue;
        const role = referenced.has(ref.entityId) ? "profile" : "reference";
        if (ref.role !== role) {
            ref.role = role;
            changed = true;
        }
    }
    return changed;
}
