// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { Continuity, JoinType, ParameterValue, SweepProfileMode, XYZLike } from "@chili3d/core";
import type { DatumPlaneName, PlaneFaceRef } from "../sketch/planeRef";
import type { EdgeRef } from "./edgeRef";
import type {
    HelixFeatureData,
    HoleFeatureData,
    MirrorFeatureData,
    PatternFeatureData,
    PatternLineSource,
    RemoveFeatureFeatureData,
    RibFeatureData,
    SewFeatureData,
    SplitFeatureData,
} from "./featurePatternData";
import type { ProfileRef } from "./profileRef";
import type { VertexRef } from "./vertexRef";

export interface FeatureBase {
    readonly id: string;
    readonly type: string;
    /** Suppressed features are skipped during evaluation and shown dimmed in the panel. */
    readonly suppressed?: boolean;
    /**
     * Variable-driven suppression: the feature is skipped whenever the named document
     * variable resolves to 0 (or, with `invert`, whenever it resolves to anything but 0).
     * Either this or `suppressed` being active suppresses the feature (logical OR). A
     * variable that is missing or does not resolve to a number suppresses NOTHING and
     * raises a feature-level warning instead — a typo'd name must never silently hide
     * geometry.
     */
    readonly suppressBy?: { readonly variable: string; readonly invert?: boolean };
    /** User-assigned display name, overriding the kind's default in the feature panel. */
    readonly name?: string;
}

/** Union of all feature payloads; grows as new feature kinds are added. */
export type FeatureData =
    | ExtrudeFeatureData
    | RevolveFeatureData
    | PrimitiveFeatureData
    | FilletFeatureData
    | ChamferFeatureData
    | BooleanFeatureData
    | LoftFeatureData
    | SweepFeatureData
    | ThickenFeatureData
    | ShellFeatureData
    | DraftFeatureData
    | RibFeatureData
    | MirrorFeatureData
    | PatternFeatureData
    | HoleFeatureData
    | RemoveFeatureFeatureData
    | SplitFeatureData
    | SewFeatureData
    | OffsetFaceFeatureData
    | HelixFeatureData
    | TransformFeatureData;

/**
 * A rigid placement applied to the whole chain input — how a parametric body "moves".
 *
 * The body's own `transform` stays identity: a transform feature is the only placement
 * that survives a rebuild, because the sketch (and every world-space pick downstream)
 * keeps its own coordinates. The matrix is stored as plain numbers rather than a
 * `Matrix4` so `featuresJson` and the rebuild cache key stay JSON round-trippable.
 *
 * `transformedMul` goes through OCCT's `gp_Trsf`, which represents only similarity
 * transforms (rigid, mirror, uniform scale). A non-uniform scale is silently
 * orthogonalized there, so the handler rejects anything that is not rigid
 * (orthonormal columns, |determinant| = 1); a mirror is allowed.
 */
export interface TransformFeatureData extends FeatureBase {
    readonly type: "transform";
    /** Column-major 4×4 in world space — the body's `transform` is identity. */
    readonly matrix: readonly number[];
}

export interface ExtrudeFeatureData extends FeatureBase {
    readonly type: "extrude";
    /** Sketch whose profiles are extruded; undefined when `source` faces are used instead. */
    readonly sketchId?: string;
    /**
     * Planar faces of an existing body to extrude from (press-pull), as profile
     * fingerprints captured in world coordinates (`profileRef.ts`). When `nodeId` is
     * the host body itself, the faces are re-matched on the feature's input shape.
     */
    readonly source?: { readonly nodeId: string; readonly profiles: ProfileRef[] };
    readonly depth: ParameterValue;
    /**
     * When true, the profiles are extruded by the forward depth in both directions of the
     * sweep direction. Mutually exclusive with `depth2`: setting BOTH is a rebuild error
     * rather than a silent winner — the user sees the conflict and clears one.
     */
    readonly symmetric?: boolean;
    /**
     * Flips the sweep direction (Onshape's Opposite Direction): a blind `depth` reaches
     * to the other side of the profile plane, a `throughAll` condition measures along
     * the flipped direction, and a press-pull sweeps AGAINST the face's outward normal.
     * An up-to target OUTRANKS the flip: one lying behind the flipped direction
     * auto-reverses the sweep back toward itself (`upToAim` in extrudeEnd.ts), so with a
     * resolved up-to target this flag changes nothing (a lost target's blind fallback
     * still reads it). The flip negates the sweep vectors, never their order: `depth2`
     * still lands on the side opposite the main sweep (so with `reverse` that is the
     * natural side), a `:neg` half keeps its ids, and a draft's narrow end moves with
     * the flip, since the taper's pull direction is the sweep vector itself. A
     * `direction` override's sense flips too; `startOffset` is NOT flipped — it keeps
     * the unflipped direction's sense. The extrude command composes this with the
     * drag's own sign: a backward drag already sweeps the other way, so the stored
     * value is drag-sign XOR the checkbox (both set is no flip at all).
     */
    readonly reverse?: boolean;
    /**
     * How the forward reach is determined (default `blind` — the prism stands `depth`
     * tall). `throughAll` infers a depth that carries the prism past the chain input's
     * far side (a preceding feature is required: standalone geometry has nothing to go
     * through); `upToFace`/`upToVertex` measure the depth from the profile plane to the
     * named target, auto-reversing the sweep toward a target lying behind it. The stored
     * `depth` stays the fallback the feature builds with while an up-to target is missing
     * or lost — the row reports the lost pick (`ShapeTracking.unresolved`) instead of the
     * feature failing.
     */
    readonly endCondition?: ExtrudeEndCondition;
    /**
     * `upToFace` target: a face of a node, as a profile fingerprint captured in WORLD
     * coordinates (`profileRef.ts`, the press-pull `source` contract — a world capture
     * doubles as the frozen fallback when the node is gone, its frame having gone with
     * it). The host's own id names a face of the chain input, matched on
     * `context.input`. A planar target parallel to the profile plane resolves exactly
     * (the end plane coincides with the target's plane). Any other face is capped BY the
     * surface itself when the parameters admit the conforming build (`extrudeToFace.ts`,
     * kernel `prismToFaceTracked`); when they do not, the prism terminates at the face's
     * NEAREST sampled point along the sweep direction (wire vertices plus bounding-box
     * corners): it stops at the face's near side instead of passing through to the far one.
     */
    readonly endFace?: { readonly nodeId: string; readonly profile: ProfileRef };
    /**
     * `upToVertex` target: a vertex of a node, captured in WORLD coordinates
     * (`vertexRef.ts` — a bare position, re-matched to the nearest vertex). Exact: the
     * end plane passes through the point.
     */
    readonly endVertex?: { readonly nodeId: string; readonly vertex: VertexRef };
    /**
     * Offset applied to the depth an up-to condition computed (default 0): positive
     * overshoots the target along the sweep direction, negative stops short of it.
     * Ignored by `blind` and `throughAll`.
     */
    readonly endOffset?: ParameterValue;
    /**
     * A second, independent depth for the direction OPPOSITE the sweep direction
     * (Onshape's second direction). Must be positive. Mutually exclusive with
     * `symmetric` — see there.
     */
    readonly depth2?: ParameterValue;
    /**
     * Sweep direction override: a line edge of a node, fingerprinted in that node's
     * LOCAL frame (the pattern `PatternLineSource` contract — start→end is the forward
     * sense). The host's own id names an edge of the chain input. Absent, the direction
     * is the profile plane's normal. A direction parallel to the profile plane is a
     * rebuild error (the prism would be degenerate). A lost ref builds from the frozen
     * fingerprint and reports through `ShapeTracking.unresolved`.
     */
    readonly direction?: { readonly nodeId: string; readonly edge: EdgeRef };
    /**
     * Distance the extrusion starts away from the profile plane, along the sweep
     * direction (positive moves the start in the direction's sense). Zero keeps the
     * start on the profile plane. The start offset is applied FIRST; an up-to/through
     * depth then measures from the profile plane to the target and subtracts the offset,
     * so the end lands on the target whatever the start offset is.
     */
    readonly startOffset?: ParameterValue;
    /**
     * Mould draft on the swept side faces, in degrees (undefined or 0 keeps the sides
     * straight — the plain prism path, unchanged). Positive narrows the prism toward its
     * end, negative flares it: each side face rotates about its intersection with the
     * sweep's START plane (the profile plane shifted by `startOffset`), so a symmetric or
     * `depth2` sweep tapers both halves off their shared start, parting-line style, and a
     * `throughAll` cut leaves a drafted through-hole. The magnitude must stay strictly
     * below 90°. Caveat: an up-to end sizes the prism's END to its target while the taper
     * rotates about the START, so a tapered up-to cut can stop short of spanning the
     * target face — the boolean stays valid; the opening it leaves is the tapered end.
     * The taper runs on each freshly swept prism before any fuse/boolean, so the tracked
     * ids compose (`extrudeDraft.ts`) instead of being re-matched geometrically afterwards.
     */
    readonly draftAngle?: ParameterValue;
    /**
     * How the prism combines with the preceding feature's shape on the host body —
     * Fusion-style join (fuse) / cut / intersect (common). Undefined creates standalone
     * geometry; set when the extrude command appends the feature to a target body.
     */
    readonly operation?: BooleanOperation;
    /**
     * Fingerprints of the sketch profiles to extrude (`profileRef.ts`); undefined or
     * empty extrudes every closed profile of the sketch.
     */
    readonly profiles?: ProfileRef[];
}

/** The forward end conditions of an extrude — see `ExtrudeFeatureData.endCondition`. */
export type ExtrudeEndCondition = "blind" | "throughAll" | "upToFace" | "upToVertex";

/** The placed primitives — what each kind builds is `primitive.ts`'s. */
export type PrimitiveKind = "box" | "cylinder" | "sphere" | "cone";

/**
 * Primitive: a box, cylinder, sphere or cone stood up at an explicit origin — no sketch,
 * no pick, the chain's usual starter geometry.
 *
 * Everything about the placement is a parameter (expressions included), so the feature carries
 * no fingerprints of its own except the optional direction override. Every size field is
 * optional: a field the user never typed falls back to the kind's default, so switching
 * `primitive` in the panel never strands the feature on sizes meant for another kind.
 */
export interface PrimitiveFeatureData extends FeatureBase {
    readonly type: "primitive";
    readonly primitive: PrimitiveKind;
    /**
     * Where the primitive stands, in world coordinates: a box's CORNER (the base rectangle
     * grows to the construction frame's +x/+y from it, and the box rises along the frame's
     * normal), a cylinder's and cone's BASE CENTER, a sphere's center. Components default to 0.
     */
    readonly origin?: { readonly x: ParameterValue; readonly y: ParameterValue; readonly z: ParameterValue };
    /** Box side lengths along the construction frame's x / y / normal; each defaults to 10. */
    readonly dx?: ParameterValue;
    readonly dy?: ParameterValue;
    readonly dz?: ParameterValue;
    /**
     * Cylinder and sphere radius; a cone's BASE radius (its top radius is `radius2`,
     * default 2 — 0 makes a pointed cone). Defaults to 5.
     */
    readonly radius?: ParameterValue;
    readonly radius2?: ParameterValue;
    /** Cylinder and cone height along the axis; defaults to 10. */
    readonly height?: ParameterValue;
    /**
     * Axis direction override: a line edge of a node, fingerprinted in that node's LOCAL
     * frame (the `PatternLineSource` contract — start→end is the sense, resolved like the
     * extrude's `direction`). Wins over `axis` when both are set. Meaningless for a sphere
     * and ignored there. A lost ref builds from the frozen fingerprint and reports through
     * `ShapeTracking.unresolved`.
     */
    readonly direction?: PatternLineSource;
    /**
     * The axis as a plain direction vector — what an interactive placement stores (the pick
     * plane's normal), where a live `direction` reference is more than the drag meant.
     * Normalized at resolve time; a degenerate vector is treated as absent. The axis falls
     * back to +Z only when BOTH this and `direction` are absent, and a sphere reads neither.
     */
    readonly axis?: XYZLike;
    /**
     * How the primitive combines with the preceding feature's shape on the host body —
     * Fusion-style join (fuse) / cut / intersect (common). Undefined creates standalone
     * geometry; a primitive that opens a chain carries none, and one asked to combine with
     * nothing is a rebuild error rather than a silent standalone.
     */
    readonly operation?: BooleanOperation;
}

export interface RevolveFeatureData extends FeatureBase {
    readonly type: "revolve";
    readonly sketchId: string;
    /**
     * Rotation axis in world space — a snapshot taken at creation time. When
     * `axisSource` is set it is re-derived from the referenced edge on every rebuild
     * and this only serves as a fallback (e.g. the source node was deleted).
     */
    readonly axis: { point: XYZLike; direction: XYZLike };
    /**
     * The axis as a reference: a line-edge fingerprint (`edgeRef.ts`) on another node,
     * re-matched against that node's current shape when it changes — moving the picked
     * axis line moves the revolve, like the axis reference in mainstream parametric CAD.
     */
    readonly axisSource?: { readonly nodeId: string; readonly edge: EdgeRef };
    /** In degrees. The forward angle when `angle2` is also set. */
    readonly angle: ParameterValue;
    /**
     * When true, `angle` is the TOTAL angle, swept half to each side of the profile
     * plane. Mutually exclusive with `angle2`: setting BOTH is a rebuild error rather
     * than a silent winner — the user sees the conflict and clears one.
     */
    readonly symmetric?: boolean;
    /**
     * A second, independent angle in degrees for the direction OPPOSITE the axis's
     * right-hand sense (Onshape's second direction). Must be positive.
     */
    readonly angle2?: ParameterValue;
    /**
     * Fingerprints of the sketch profiles to revolve (`profileRef.ts`); undefined or
     * empty revolves every closed profile of the sketch.
     */
    readonly profiles?: ProfileRef[];
    /**
     * How the revolved shape combines with the preceding feature's shape on the host
     * body — Fusion-style join (fuse) / cut / intersect (common). Undefined creates
     * standalone geometry; set when the revolve command appends the feature to a
     * target body.
     */
    readonly operation?: BooleanOperation;
}

export interface FilletFeatureData extends FeatureBase {
    readonly type: "fillet";
    readonly radius: ParameterValue;
    readonly edges: EdgeRef[];
    /**
     * The radius at every edge's END vertex when set — `radius` is the start vertex's, and
     * the kernel interpolates linearly along each edge (OCCT's two-radius fillet). Absent,
     * or equal to `radius`, is a constant-radius fillet and takes the plain kernel path.
     */
    readonly radius2?: ParameterValue;
}

/** The chamfer's distance convention — see `distance2`/`angle` for the asymmetric modes. */
export type ChamferMode = "equal" | "twoDistance" | "distanceAngle";

export interface ChamferFeatureData extends FeatureBase {
    readonly type: "chamfer";
    readonly distance: ParameterValue;
    readonly edges: EdgeRef[];
    /**
     * How the chamfer's two offsets are set: `equal` (default) puts `distance` on both
     * faces; `twoDistance` puts `distance` on the reference face and `distance2` on the
     * edge's other face; `distanceAngle` puts `distance` on the reference face and
     * `distance · tan(angle)` on the other (`angle` in degrees, 0 < angle < 90).
     */
    readonly mode?: ChamferMode;
    /** Second offset of a `twoDistance` chamfer — required by that mode, ignored otherwise. */
    readonly distance2?: ParameterValue;
    /** Slope angle of a `distanceAngle` chamfer, degrees — required by that mode. */
    readonly angle?: ParameterValue;
    /**
     * Swaps the face `distance` is measured on in the asymmetric modes: the reference face
     * defaults to the edge's first adjacent face, `flip` takes the second. Ignored by `equal`.
     */
    readonly flip?: boolean;
}

export type BooleanOperation = "fuse" | "cut" | "common";

export interface BooleanFeatureData extends FeatureBase {
    readonly type: "boolean";
    readonly operation: BooleanOperation;
    /** Node ids of the tool bodies; the body watches them for changes. */
    readonly toolIds: string[];
    /**
     * When true (the default), tool nodes become children of the body — hidden from
     * the scene, still listed and editable under the body in the model tree.
     */
    readonly consumeTools?: boolean;
}

/**
 * One ordered loft section:
 * - `profile` — a sketch profile (raw sketch-space fingerprint, `profileRef.ts`) or a
 *   solid face's outer wire (world-space fingerprint + the face's tracked id, the
 *   press-pull `source` contract); the node type decides which.
 * - `edge` — a single closed edge of a body, fingerprinted in the body's LOCAL space
 *   (it re-matches through `matchEdgesAnchored` on the node's own shape).
 * - `vertex` — a point section, allowed only as the first or last section; vertices
 *   carry no tracked ids, so the ref is a bare position (`vertexRef.ts`).
 */
export type LoftSectionData =
    | { readonly kind: "profile"; readonly nodeId: string; readonly profile: ProfileRef }
    | { readonly kind: "edge"; readonly nodeId: string; readonly edge: EdgeRef }
    | { readonly kind: "vertex"; readonly nodeId: string; readonly vertex: VertexRef };

export interface LoftFeatureData extends FeatureBase {
    readonly type: "loft";
    /** The sections to loft through, in order — at least two, at least one of them a wire. */
    readonly sections: LoftSectionData[];
    readonly isSolid: boolean;
    readonly isRuled: boolean;
    /** Smoothness of the transitions between sections; ignored when `isRuled`. */
    readonly continuity: Continuity;
    /**
     * How the lofted shape combines with the preceding feature's shape on the host
     * body — Fusion-style join (fuse) / cut / intersect (common). Undefined creates
     * standalone geometry; set when the loft command appends the feature to a target
     * body. A shell has no volume to combine with, so a shell loft (`isSolid: false`)
     * carrying one fails to build rather than ignoring it.
     */
    readonly operation?: BooleanOperation;
}

export interface SweepFeatureData extends FeatureBase {
    readonly type: "sweep";
    /** Sketch whose profiles are swept; undefined when `source` faces are used instead. */
    readonly sketchId?: string;
    /**
     * Planar faces of an existing body to sweep along the path (the press-pull
     * `source` contract — see `ExtrudeFeatureData`), as profile fingerprints
     * captured in world coordinates (`profileRef.ts`). When `nodeId` is the host
     * body itself, the faces are re-matched on the feature's input shape.
     */
    readonly source?: { readonly nodeId: string; readonly profiles: ProfileRef[] };
    /**
     * Fingerprints of the sketch profiles to sweep (`profileRef.ts`); undefined or
     * empty sweeps every closed profile of the sketch.
     */
    readonly profiles?: ProfileRef[];
    /**
     * The sweep path: edge fingerprints (`edgeRef.ts`) in the source node's LOCAL space,
     * re-matched against that node's current shape on every rebuild — editing the path
     * edges moves the sweep. The edges must connect into a single wire.
     */
    readonly path: { readonly nodeId: string; readonly edges: EdgeRef[] };
    /**
     * Transition mode at path corners (kernel `BRepBuilderAPI_RoundCorner` when true,
     * `RightCorner` otherwise).
     */
    readonly isRoundCorner?: boolean;
    /**
     * How the profile is oriented along the path (`SweepProfileMode`): `frenet` (default)
     * rotates it with the path's Frenet frame — what every sweep before this field ran;
     * `correctedFrenet` smooths frame discontinuities; `fixed` keeps the profile upright,
     * holding its in-plane up direction (world +Z projected into the profile plane) as a
     * constant binormal.
     */
    readonly profileControl?: SweepProfileMode;
    /**
     * How the swept shape combines with the preceding feature's shape on the host body —
     * Fusion-style join (fuse) / cut / intersect (common). Undefined creates standalone
     * geometry; set when the sweep command appends the feature to a target body.
     */
    readonly operation?: BooleanOperation;
}

/**
 * Thicken (Onshape's Thicken): offset a face — or a connected set of them, or a shell body's
 * whole surface — by a thickness into a solid.
 *
 * The faces are named by the press-pull `source` contract in `ExtrudeFeatureData`, and are
 * re-matched against the source body's rebuilt geometry the same way; a thicken is that feature's
 * sibling in everything but the kernel call it ends in (a sweep there, an offset here).
 */
export interface ThickenFeatureData extends FeatureBase {
    readonly type: "thicken";
    /** Faces of an existing body (or the host body itself) to thicken, as face fingerprints. */
    readonly source: { readonly nodeId: string; readonly profiles: ProfileRef[] };
    /** How far the solid reaches from the face on its own normal side. */
    readonly thickness: ParameterValue;
    /**
     * How far it reaches on the OPPOSITE side as well (Onshape's second thickness direction).
     * Absent means the solid stands on one side of the face only.
     */
    readonly thickness2?: ParameterValue;
    /**
     * Whether the thickness straddles the face — `thickness` becomes the TOTAL width, half of it
     * on each side (Onshape's Midplane). `thickness2` is ignored when set.
     */
    readonly midplane?: boolean;
    /** Flips which side `thickness` reaches to (Onshape's Opposite Direction). */
    readonly reverse?: boolean;
    /**
     * How the thickened solid combines with the preceding feature's shape on the host body —
     * Fusion-style join (fuse) / cut / intersect (common). Undefined creates standalone geometry.
     * A face is what a thicken is built from, so the solid it makes need not touch the body: a
     * `cut` takes it out of the input wherever it passes. A shell has no volume to combine with,
     * so a source with no enclosed space carrying one fails to build rather than ignoring it.
     */
    readonly operation?: BooleanOperation;
}

/**
 * Shell (Onshape's Shell): hollow the body's chain input to a wall thickness, leaving the picked
 * faces open.
 *
 * Unlike a thicken — which offsets faces it names from anywhere — a shell consumes the shape the
 * chain has built so far, so its faces are named by the press-pull `source` contract's fingerprint
 * type (`ProfileRef`) but resolved against `context.input` itself, and are re-matched there on
 * every rebuild. It is the edge features' sibling in that sense: a fillet names edges of the same
 * `context.input`, a shell names faces of it.
 */
export interface ShellFeatureData extends FeatureBase {
    readonly type: "shell";
    /**
     * Faces of the body's chain input to leave open, as face fingerprints in that input's LOCAL
     * space. The faces are real sub-shapes of the input, so no frame mapping is involved — and
     * must not be: the kernel matches them by identity.
     */
    readonly faces: ProfileRef[];
    /** Wall thickness, measured from the input's surface. */
    readonly thickness: ParameterValue;
    /**
     * Hollow outward instead of inward — the wall is added outside the input's boundary rather
     * than carved out of it (Onshape's negative thickness, Fusion's outside direction).
     */
    readonly outward?: boolean;
    /**
     * How the inner corners are built: rounded (`arc`, the default — each side is trimmed away
     * from the corner and its end sections stay arcs) or sharp (`intersection`). A styling choice
     * only: it never changes which sub-shapes exist, and the shell's ids do not depend on it.
     */
    readonly joinType?: JoinType;
}

/**
 * Offset Face (Fusion's and Onshape's Move Face › Offset): move the named faces along their own
 * outward normals, the faces that run smoothly into them following — a flat face grows or sinks
 * like a pad, a curved wall changes its radius, which is how a cylinder or a hole is resized.
 *
 * Named and resolved exactly as a shell's faces are: `ProfileRef` fingerprints matched against
 * `context.input` itself, never through a world-space transform, because the kernel matches a
 * face by identity and a transformed copy is a new TShape.
 *
 * A distance of 0 is an error rather than a no-op — there is no other reading of it. The sign is
 * the DIRECTION, and negative is not a lesser case: positive moves a face OUT (the body grows
 * there, a hole's wall closes in), so pulling a wall in is the same feature as pushing it out by
 * a negative distance.
 */
export interface OffsetFaceFeatureData extends FeatureBase {
    readonly type: "offsetFace";
    /** Faces of the body's chain input to move, as face fingerprints in that input's LOCAL space. */
    readonly faces: ProfileRef[];
    /** How far to move them along each face's own outward normal. A curved face's radius changes
     * by this much. 0 is rejected; the sign says which way. */
    readonly distance: ParameterValue;
    /**
     * Keep the radius of the rounds of a fillet that run into a moved face: they are taken off and
     * made again at their own radius, so moving a wall neither re-radiuses them nor drags the
     * faces past them along (Fusion's behavior, and what an imported `.f3d` expects).
     *
     * A REQUIREMENT, not a best effort. When the rounds beside a moving face cannot be re-made the
     * offset is REFUSED (kernel status 7), the feature's error is worded, and the body keeps the
     * shape it had — OCCT's own re-radiused body is never used as a silent fallback. A distance
     * that is itself impossible keeps its own answer (too far, with the bound) instead.
     *
     * ABSENT MEANS OFF, and that is deliberate rather than a defaulted-on convenience: an offset
     * saved before this option existed has no field, and reading it as ON would recompute it into a
     * different shape than the one it was saved as. A new offset written by the command sets it to
     * whatever the panel shows (on, unless turned off). This makes `true` a hard requirement for
     * documents written AFTER the option existed: one that used to re-evaluate into a re-radiused
     * body now fails instead. That is a deliberate, accepted behavior change.
     */
    readonly keepRounds?: boolean;
}

/**
 * The plane a draft rotates its faces about: one of the three global datums, a planar face
 * of a node, or another user-created datum plane (a `PlaneNode`). Deliberately built on the
 * SKETCH's plane reference (`PlaneFaceRef`, `planeRef.ts`) rather than a re-invention — it is
 * what the viewport plane picker produces, and it already carries both the tracked `faceId`
 * (precise re-match) and the `normal`+`offset` fingerprint (geometric fallback) that a
 * rebuild needs.
 *
 * The name and nothing else is stored for a datum: the three never move, so there is nothing to
 * re-match. A face ref is captured in WORLD coordinates (as a sketch's is) and mapped into the
 * host's own frame when the feature evaluates. A plane node is named by id and resolves through
 * its own definition, so editing that datum carries every user of it along.
 */
export type NeutralPlaneRef =
    | { readonly kind: "face"; readonly ref: PlaneFaceRef }
    | { readonly kind: "datum"; readonly name: DatumPlaneName }
    /** Another user-created datum plane, named by node: editing its definition moves this plane's users. */
    | { readonly kind: "planeNode"; readonly nodeId: string };

/** The node a plane ref lives on, or undefined for a global datum (which names no node). */
export function planeRefNodeId(ref: NeutralPlaneRef): string | undefined {
    if (ref.kind === "datum") return undefined;
    return ref.kind === "face" ? ref.ref.nodeId : ref.nodeId;
}

/**
 * Draft (Onshape's / Fusion's Draft): taper the named faces about their intersection with a
 * neutral plane, so a part can leave its mould.
 *
 * The faces are named and resolved exactly as a shell's are — `ProfileRef` fingerprints matched
 * against `context.input` itself, never through a world-space transform, because the kernel
 * matches them by identity and a transformed copy is a new TShape. The neutral plane is the one
 * thing resolved the other way round: it names geometry that may live on another node (or
 * nothing at all, for a datum), so it is captured and re-matched in world coordinates and then
 * mapped into the host's frame.
 */
export interface DraftFeatureData extends FeatureBase {
    readonly type: "draft";
    /** Faces of the body's chain input to taper, as face fingerprints in that input's LOCAL space. */
    readonly faces: ProfileRef[];
    /** The plane the tapers rotate about. */
    readonly neutralPlane: NeutralPlaneRef;
    /**
     * Taper angle in degrees (Onshape's and Fusion's unit). A negative angle keeps OCCT's
     * meaning — material added on the pull direction's side rather than removed — so it is not
     * clamped.
     */
    readonly angle: ParameterValue;
    /**
     * Flip the pull direction, which defaults to the neutral plane's normal (Fusion's Flip Pull
     * Direction / Onshape's angle-direction toggle). Which side material is taken from is the
     * only thing that changes: the taper's magnitude is the same either way.
     */
    readonly reverse?: boolean;
}
