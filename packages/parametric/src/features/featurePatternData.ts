// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { ParameterValue, XYZLike } from "@chili3d/core";
import type { PlaneFaceRef } from "../sketch/planeRef";
import type { EdgeRef } from "./edgeRef";
import type { BooleanOperation, FeatureBase, NeutralPlaneRef } from "./featureData";
import type { ProfileRef } from "./profileRef";

/**
 * Mirror (Onshape's Mirror part): the body's chain input mirrored about a plane — one of the
 * three global datums, or a planar face of a node, named exactly as a draft's neutral plane is
 * (`NeutralPlaneRef`, captured in world coordinates and mapped into the host's frame at
 * evaluation).
 *
 * The mirrored copy is not a referenced body: it is DERIVED from the chain input, so its identity
 * is the input's own. Its sub-shapes are named from the input's tracked ids under the feature's
 * scope (`mirror:<featureId>` — see `mirror.ts`), which is what a reference onto the mirrored
 * half re-matches against after an upstream edit.
 */
export interface MirrorFeatureData extends FeatureBase {
    readonly type: "mirror";
    /** The plane the chain input is mirrored about. */
    readonly plane: NeutralPlaneRef;
    /**
     * Fuse the mirrored copy with the input into one body (the default — Onshape's Merge scope).
     * False keeps the two halves side by side in one compound instead.
     */
    readonly merge?: boolean;
}

/**
 * A direction/axis reference a pattern runs along: a line edge of a node, fingerprinted in that
 * node's LOCAL frame (`edgeRef.ts`) — the revolve `axisSource` contract. The host's own id names
 * an edge of the chain input instead (resolved against `context.input`, the same self-reference
 * rule the revolve documents). When the ref cannot re-match — the node is gone, the edge no
 * longer exists — the stored fingerprint doubles as the frozen fallback geometry (a line ref
 * carries its endpoints), the loss is reported through `ShapeTracking.unresolved`, and the copies
 * keep building from the frozen line until the user re-picks.
 */
export interface PatternLineSource {
    readonly nodeId: string;
    readonly edge: EdgeRef;
}

/**
 * A path reference a curve pattern runs along: the edges of a node, fingerprinted in that node's
 * LOCAL frame — the sweep `path` contract. The edges need not arrive in order (a multi-pick
 * reports the click order); the feature sorts them into one end-to-end chain on every rebuild
 * (`orderPathEdges`), so the same connected geometry always walks the same way.
 */
export interface PatternPathSource {
    readonly nodeId: string;
    readonly edges: EdgeRef[];
}

/** How a curve pattern's copies face along the path (Onshape's Tangent / Locked). */
export type PatternOrientation = "tangent" | "locked";

interface PatternBase extends FeatureBase {
    readonly type: "pattern";
    /**
     * Total instance count INCLUDING the original (Onshape's Instance count): 3 places the
     * original plus two copies. Resolved from the document scope as a unitless whole number.
     */
    readonly count: ParameterValue;
    /**
     * Flattened indexes of the copies to skip — 0 is the FIRST COPY, the original has no index
     * and cannot be skipped. The flattening runs direction-1 first, then direction-2 (a grid's
     * first row, then the next), around the axis in rotation order, and along a curve pattern's
     * path in walk order; the index a copy carries never depends on which OTHER copies are
     * skipped, so editing the list does not rename the survivors. Out-of-range entries skip
     * nothing.
     */
    readonly skip?: number[];
    /**
     * Fuse every copy with the input into one body (the default — Onshape's Merge scope). False
     * keeps the original and the copies side by side in one compound instead.
     */
    readonly merge?: boolean;
}

/** Linear pattern (Onshape's): copies translated along an edge's direction — a grid when a second direction is set. */
export interface LinearPatternFeatureData extends PatternBase {
    readonly mode: "linear";
    /** The edge giving the copies' direction; the spacing runs along it. */
    readonly direction: PatternLineSource;
    /** Distance between consecutive instances along `direction`, in length units. */
    readonly spacing: ParameterValue;
    /**
     * Onshape's Direction 2: a second edge direction the grid grows along. When set, `count2` and
     * `spacing2` are required alongside it — the panel exposes the pair only then.
     */
    readonly direction2?: PatternLineSource;
    readonly count2?: ParameterValue;
    readonly spacing2?: ParameterValue;
}

/** Circular pattern (Onshape's): copies rotated about a line edge's axis. */
export interface CircularPatternFeatureData extends PatternBase {
    readonly mode: "circular";
    /** The edge giving the rotation axis (right-hand rule about its start→end direction). */
    readonly axis: PatternLineSource;
    /**
     * Total angle in degrees (default 360). With `equalSpacing` it is the arc the instances are
     * spread across; without it, the angle between the first and last instance.
     */
    readonly angle?: ParameterValue;
    /**
     * Even distribution within `angle` (the default): the step is `angle / count`, so a full
     * turn does not land the last copy on the original. False makes `angle` the first-to-last
     * span instead: the step is `angle / (count - 1)`.
     */
    readonly equalSpacing?: boolean;
}

/**
 * Curve pattern (Onshape's): copies distributed along an edge run, each turned with the path's
 * tangent (the default) or keeping the seed's orientation.
 */
export interface CurvePatternFeatureData extends PatternBase {
    readonly mode: "curve";
    /** The connected edge chain the copies run along. */
    readonly path: PatternPathSource;
    /**
     * Distance between consecutive instances along the path, in length units — read only when
     * `equalSpacing` is false. The path must be long enough for `(count − 1) · spacing`.
     */
    readonly spacing?: ParameterValue;
    /**
     * Evenly spread the instances over the path's whole length (the default): the step is
     * `length / (count − 1)` on an open path, `length / count` on a closed one, so a loop does
     * not land its last copy on the original.
     */
    readonly equalSpacing?: boolean;
    /** Tangent (the default) turns each copy with the path; locked only translates it. */
    readonly orientation?: PatternOrientation;
}

export type PatternFeatureData =
    | LinearPatternFeatureData
    | CircularPatternFeatureData
    | CurvePatternFeatureData;

/** What a hole cuts with: a plain drilled hole, a socket-head's counterbore, or a flat-head's countersink. */
export type HoleStyle = "simple" | "counterbore" | "countersink";

/**
 * Hole centers bound to standalone point entities of ONE sketch, by the sketch's own entity
 * ids. A bound center resolves on every rebuild: the entity's world position is projected
 * along the hole plane's normal onto it (the sketch need not lie on the hole face), so moving
 * or constraining the point moves the hole. A point picked near another sketch's entity once
 * a sketch is pinned degrades to a plain (u, v) center — one sketch keeps the binding's
 * "move the sketch, the pattern follows" reading unambiguous.
 */
export interface HoleSketchPoints {
    readonly sketchId: string;
    readonly entityIds: readonly number[];
}

/**
 * Hole (Onshape's Hole): drilled holes at points picked on a planar face — a material-removal
 * feature, so it always consumes the chain input (there is no standalone hole).
 *
 * The placement is the contract that makes holes FOLLOW the face: the face is a `PlaneFaceRef`
 * (world capture, re-matched on every rebuild — the draft/mirror neutral-plane system), and each
 * center is stored as (u, v) in the face plane's OWN frame rather than as a frozen world point, so
 * an upstream edit that moves the face carries the holes along. The frame is the sketch plane's
 * stable-origin frame (`sketchPlaneOfFace`) computed on the SOURCE-LOCAL face — an origin derived
 * from the world origin would drift when the body is merely moved.
 *
 * Depth convention: a blind `depth` measures from the plane to the drill POINT (the tip apex),
 * the way Fusion's "include drill tip" callout reads; the full-diameter part is therefore
 * `depth − r/tan(φ/2)`. `throughAll` (no `depth`) instead extends the hole solid so the
 * FULL-DIAMETER part clears the input's far side — the tip pokes out like a real drilled
 * through hole, and the removed material is a clean cylinder.
 *
 * Threads are deliberately out of scope: a tapped hole is a modeling-annotation concern (a
 * cosmetic thread plus a drawing callout), not a solid this feature cuts.
 */
export interface HoleFeatureData extends FeatureBase {
    readonly type: "hole";
    /**
     * The planar face the holes start from, captured in world coordinates (`planeRef.ts`).
     * Usually a face of the host's chain input; a face of another node resolves the same way a
     * mirror's plane does. A lost face builds from the frozen normal+offset fingerprint and
     * reports through `ShapeTracking.unresolved`.
     */
    readonly face: PlaneFaceRef;
    /**
     * Hole centers as (u, v) coordinates in the face plane's frame — see the type doc.
     * Picked directly on the face; `sketchPoints` carries the bound ones. The two lists
     * union at evaluation: raw centers keep slots 0..n−1 and bound ones
     * n..n+m−1, so a lost bound point leaves its slot EMPTY (reported through
     * `ShapeTracking.unresolved`) instead of shifting the survivors' sub-shape ids.
     */
    readonly points: [number, number][];
    /** Centers bound to sketch point entities — resolved and projected per rebuild. */
    readonly sketchPoints?: HoleSketchPoints;
    readonly style: HoleStyle;
    /** Drill diameter. */
    readonly diameter: ParameterValue;
    /** Blind depth INCLUDING the drill tip; absent drills through all (see the type doc). */
    readonly depth?: ParameterValue;
    /** Drill tip included angle in degrees (default 118, the general-purpose point). */
    readonly drillAngle?: ParameterValue;
    /** Socket-head recess; required when `style` is `counterbore`. */
    readonly counterbore?: { readonly diameter: ParameterValue; readonly depth: ParameterValue };
    /** Flat-head recess; required when `style` is `countersink` (angle defaults to 90°). */
    readonly countersink?: { readonly diameter: ParameterValue; readonly angle: ParameterValue };
}

/**
 * Rib (SolidWorks' and Onshape's): a thin fin standing on an OPEN sketch polyline, filling the
 * corner that polyline is drawn across. The material grows IN the sketch plane, from the chain out
 * until it lands on the body; the thickness stands it OFF the plane.
 *
 * The chain is the one reference in this module that names OPEN geometry. `ProfileRef` cannot
 * express it — every profile the sketch layer hands out is a closed region, and an open entity
 * group is dropped outright (`profileBuilder.ts` skips a wire that does not close) — so the
 * chain reuses the sweep path's contract instead: an edge run re-matched against its source
 * node on every rebuild. Unlike a sweep path, the chain lives in a sketch and therefore in
 * world coordinates, and the entity ids carry its identity (`SketchData`'s own ids, never
 * reused — see `shapeEntityIds`).
 */
export interface RibFeatureData extends FeatureBase {
    readonly type: "rib";
    /** The sketch whose open entities form the chain. */
    readonly sketchId: string;
    /**
     * The chain as the sketch's own entity ids (`shapeEntityIds`), in any order — the kernel
     * chains them. Editing an entity's endpoints moves the rib, which is the whole point of
     * naming the entity rather than the curve it happened to be drawn as.
     *
     * There is NO geometric fallback beside these, unlike a `ProfileRef`'s fingerprints: the
     * ids are allocated monotonically by the sketch and never reused, so a miss means the
     * entity was deleted. Re-matching *some other* curve by fingerprint would then silently
     * build a rib the user never drew — the feature fails instead.
     */
    readonly entityIds: number[];
    /**
     * How thin the fin is, measured along the sketch plane's NORMAL — the rib's thin axis, not
     * its in-plane width (that comes from what the corner the chain is drawn across measures).
     */
    readonly thickness: ParameterValue;
    /**
     * Onshape's "Extend profiles to part": push each free end of the chain out along its own
     * tangent until it meets the body, so a centerline drawn short of the walls still spans
     * them. Re-derived every rebuild (nothing about the stubs is stored), and a no-op on an end
     * that already reaches — it meets the wall at parameter zero.
     */
    readonly extend?: boolean;
    /**
     * How the rib combines with the preceding feature's shape on the host body. A rib is a
     * stiffener, so the command always sets one — "fuse" unless the user asked otherwise.
     */
    readonly operation?: BooleanOperation;
}

/**
 * Remove feature (Fusion's Delete Face with heal, Onshape's Delete face): delete the named
 * faces of the chain input and let the kernel close the wound — removing a fillet's face
 * un-fillets the corner, removing a hole's wall faces plugs the hole.
 *
 * The faces are named and resolved exactly as a shell's are (`ProfileRef` fingerprints matched
 * against `context.input` itself, never through a world-space transform — the kernel matches
 * them by identity). The kernel offers no tracked variant of the operation, so the result's
 * sub-shape ids fall back to geometric matching (`trackedIds`): a reference anchored across a
 * removeFeature re-matches by fingerprint.
 */
export interface RemoveFeatureFeatureData extends FeatureBase {
    readonly type: "removeFeature";
    /** Faces of the body's chain input to delete, as face fingerprints in that input's LOCAL space. */
    readonly faces: ProfileRef[];
}

/**
 * Split: cut the chain input with a plane, keeping both halves (one compound) or only the
 * piece on one side of it.
 *
 * The tool is a NEUTRAL PLANE (`NeutralPlaneRef` — a global datum or a planar face of a node),
 * resolved exactly as a draft's is. A planar tool only, deliberately: the kernel entry used
 * here (`IShape.split`, a BOPAlgo splitter) has no tracked variant, so the pieces' ids fall
 * back to geometric matching (`trackedIds`), and a planar cut's pieces re-match stably under
 * that fallback in a way a curved tool's would not. A non-planar face is rejected at pick
 * time; one hand-written into a file is a rebuild error.
 */
export interface SplitFeatureData extends FeatureBase {
    readonly type: "split";
    /** The plane to cut with. */
    readonly tool: NeutralPlaneRef;
    /**
     * Which side of the tool to keep: `both` (the default) keeps every piece as one compound;
     * `positive` keeps the piece(s) on the side the plane's normal points to, `negative` the
     * opposite ones. A side whose pieces vanished (the plane misses the input) is an error,
     * never a silent empty.
     */
    readonly keepSide?: "both" | "positive" | "negative";
}

/**
 * Sew (minimal): stitch the chain input — loose faces, shells, or a compound of those — into
 * one shell, the way the app's Sew command does (a `repairShape` pass follows the kernel sew).
 *
 * The semantic boundary is deliberately narrow: the input must contain only faces and shells.
 * A SOLID is rejected outright — there is nothing to sew, and the kernel returning it
 * unchanged would pretend one happened. Cross-node sewing is NOT supported; the feature
 * consumes the chain input only.
 */
export interface SewFeatureData extends FeatureBase {
    readonly type: "sew";
    /**
     * Sewing tolerance in length units; undefined uses the kernel's own default. Pairs of
     * edges further apart than this stay unsewn.
     */
    readonly tolerance?: ParameterValue;
}

/**
 * Helix: a helix WIRE (a spring's centreline) standing alone as the body's whole chain —
 * no preceding feature, consumed as the path of a later sweep (its `path` edge reference
 * points at this body).
 *
 * The coil is defined by `radius` plus TWO of {`length`, `pitch`, `turns`} — the third is
 * derived (`length = pitch·turns`, `pitch = length/turns`, `turns = length/pitch`). When all
 * three are stored, `length` and `pitch` are authoritative and `turns` is re-derived (the
 * app's Helix command takes height and pitch, so they win the tie). Fewer than two is a
 * rebuild error. The kernel call gets `pitch` and the swept angle (`turns·360°`).
 */
export interface HelixFeatureData extends FeatureBase {
    readonly type: "helix";
    /**
     * Where the coil starts (its base centre), in world coordinates; components default to
     * 0 — the primitive feature's `origin` contract.
     */
    readonly origin?: { readonly x: ParameterValue; readonly y: ParameterValue; readonly z: ParameterValue };
    readonly radius: ParameterValue;
    /** Total height climbed along the axis, in length units. */
    readonly length?: ParameterValue;
    /** Height climbed per full turn, in length units. */
    readonly pitch?: ParameterValue;
    /** Full turns swept. */
    readonly turns?: ParameterValue;
    /**
     * Axis direction override: a line edge of a node, fingerprinted in that node's LOCAL frame
     * (the `PatternLineSource` contract a primitive's `direction` keeps). Wins over `axis` when
     * both are set. A lost ref builds from the frozen fingerprint and reports through
     * `ShapeTracking.unresolved`.
     */
    readonly direction?: PatternLineSource;
    /**
     * The axis as a plain direction vector — what an interactive placement stores (the pick
     * plane's normal, reversed when the height drag went against it), where a live `direction`
     * reference is more than the drag meant. Normalized at resolve time; a degenerate vector is
     * treated as absent. The axis falls back to +Z only when BOTH this and `direction` are
     * absent.
     */
    readonly axis?: XYZLike;
}
