// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    ANGLE_UNITS,
    type DimensionLabel,
    LENGTH_UNITS,
    type ParameterValue,
    Result,
    resolveUnitSpec,
    type Scope,
    UNITLESS,
    type UnitSpec,
} from "@chili3d/core";
import { ConstraintKind } from "../../lib/garlic";
import type { SketchEntityData, SketchEntityType } from "./sketchModelEntity";

/**
 * line: pointIndex 0 = start, 1 = end; circle: pointIndex 0 = center;
 * arc: pointIndex 0 = center, 1 = start, 2 = end;
 * ellipse: pointIndex 0 = center, 1 = major-axis point, 2 = minor-axis point;
 * ellipseArc: the ellipse's 0–2, then 3 = start, 4 = end;
 * conic: pointIndex 0 = start, 1 = control, 2 = end (rho is a scalar, not a point);
 * bezier: pointIndex i = the i-th control pole (all four are points);
 * nurbs: pointIndex i = the i-th control pole — its weights are params too, but they are
 * not addressed as points and have no index here;
 * point: pointIndex 0 = the point itself;
 * text: pointIndex 0 = the anchor.
 */
export interface SketchPointRef {
    entityId: number;
    pointIndex: number;
}

/** Addressable points per fixed-size entity type; a nurbs' count follows its pole count. */
const ENTITY_POINT_COUNTS: Record<Exclude<SketchEntityType, "nurbs">, number> = {
    // an offset curve has no point of its own: it is its source's geometry, moved
    offsetCurve: 0,
    circle: 1,
    point: 1,
    // a text entity's one point is its anchor: the glyphs follow it, they are not points
    text: 1,
    line: 2,
    arc: 3,
    ellipse: 3,
    ellipseArc: 5,
    conic: 3,
    bezier: 4,
};

/** Number of point refs an entity exposes (`pointIndex` runs 0..n−1). */
export function entityPointCount(entity: Pick<SketchEntityData, "type" | "params">): number {
    // a nurbs holds three params per pole — the pole's two coordinates and its weight — and a
    // params list that is not a whole number of them floors, the way `curveEval.nurbsPoleCount`
    // does: the two must agree, or a foreign or hand-edited list reads as a fraction of a pole
    if (entity.type === "nurbs") return Math.floor(entity.params.length / 3);
    return ENTITY_POINT_COUNTS[entity.type];
}

export interface SketchConstraintData {
    id: number;
    kind: ConstraintKind;
    refs: SketchPointRef[];
    /**
     * A literal in solver-storage units, or an expression written in display units
     * that resolves against the document's parameters (`resolveDatumSource`).
     *
     * A side-carrying distance's sign is a side marker rather than part of the value: the
     * dimension reads the magnitude, and the solver keeps the sign on the side the geometry is
     * on (`datumSignIsSide`, `SketchSolver.sideSignedDatum`).
     */
    datum?: ParameterValue;
    /** Datum values for multi-datum kinds (Fix = [x, y]); mutually exclusive with `datum`. */
    datums?: ParameterValue[];
    /**
     * How a radius datum reads: `radius` (absent) or `diameter`. Rides on the constraint
     * rather than on the label anchor because the *solver* is what has to apply the
     * conversion — garlic has no diameter constraint, so the reading is twice the datum
     * it drives, and only this record knows which reading the user wrote.
     */
    display?: RadiusDisplay;
    driven?: boolean;
}

/**
 * Structural constraints are part of the entity, not user constraints — they get no
 * badge and no row in the constraint list, and deleting one would break the entity's
 * geometry. They are: the arc's PointOnArc (keeps the end on the circle of center +
 * start); the ellipseArc's PointOnEllipse (same, for start and end on the ellipse);
 * the ellipse family's Perpendicular (keeps the minor-axis point perpendicular to the
 * major axis — garlic reads the two axis points as perpendicular, so without it the
 * solved curve and the drawn one would diverge).
 *
 * Each names its own entity alone, but so does a *user* pick of an entity's own point: an
 * ellipse's center pinned on its own ellipse, or an arc's center on its own arc, is a
 * constraint of theirs — one that would deform the entity, and so the last one to hide
 * where it cannot be seen or deleted. Each kind is therefore matched against the exact ref
 * pattern `SketchSolver.addStructuralConstraints` writes it as, which is also what has an
 * identical user pick come back a duplicate before it reaches here.
 */
export function isStructuralConstraint(constraint: SketchConstraintData): boolean {
    const refs = constraint.refs;
    if (!refs.every((r) => r.entityId === refs[0].entityId)) return false;
    switch (constraint.kind) {
        case ConstraintKind.PointOnArc:
            // the end point (2) on the circle of the center (0) and the start (1)
            return (
                refs.length === 3 &&
                refs[0].pointIndex === 2 &&
                refs[1].pointIndex === 0 &&
                refs[2].pointIndex === 1
            );
        case ConstraintKind.PointOnEllipse:
            // an ellipseArc's rim points — start (3), end (4) — on the ellipse itself
            return (
                refs.length === 2 &&
                (refs[0].pointIndex === 3 || refs[0].pointIndex === 4) &&
                refs[1].pointIndex === 0
            );
        case ConstraintKind.Perpendicular:
            // the minor point's axis on the major one's, through the centre they share: the
            // centre (0) twice, the major point (1), the minor point (2) — `[c, m, c, n]`.
            // Matching this pattern by shape alone (a repeated index plus two others) catches
            // a *user's* perpendicular between two segments of one entity's control net, which
            // would then be dropped, silently, the next time the entity is rebuilt.
            return (
                refs.length === 4 &&
                refs[0].pointIndex === 0 &&
                refs[1].pointIndex === 1 &&
                refs[2].pointIndex === 0 &&
                refs[3].pointIndex === 2
            );
        default:
            return false;
    }
}

/**
 * The unit a dimension of `kind` measures — what an expression driving it must
 * resolve to, and what `toDatumSource`/`resolveDatumSource` convert between.
 */
export function datumUnitSpec(kind: ConstraintKind): UnitSpec {
    if (kind === ConstraintKind.Angle) return ANGLE_UNITS;
    // rho is a ratio — it converts through no unit at all
    if (kind === ConstraintKind.ConicRho) return UNITLESS;
    return LENGTH_UNITS;
}

/**
 * The kinds whose datum carries a *side* rather than a value: which side of the line the point
 * sits on, or which way along the axis the second point is from the first. The dimension reads as
 * the magnitude either way — Onshape's own rule, drawn in its help page as the label staying
 * positive while the input box holds the minus, and written down by SolveSpace as "always shown
 * positive on the sketch; to flip to the other side, enter a negative value".
 *
 * The sign is the solver's, not the user's: `SketchSolver` keeps it attached across edits
 * (`sideSignedDatum`), the way `syncAngleDatumSide` keeps an angle's.
 */
export function datumSignIsSide(kind: ConstraintKind): boolean {
    return (
        kind === ConstraintKind.P2LDistance ||
        kind === ConstraintKind.HorizontalDistance ||
        kind === ConstraintKind.VerticalDistance
    );
}

/**
 * Whether the datum dialogs let a minus through. A side-carrying distance takes one as the flip
 * gesture (`datumSignIsSide`), and a pinned point's coordinates are signed because the sign *is*
 * the value; nothing else has a sign to give. A length, an angle or a radius is a magnitude and
 * can only be one. The datum dialogs ask this to decide whether to refuse a minus sign
 * (`positiveOnly` in `datumPrompt`), so it lives beside `datumUnitSpec` — the other thing about a
 * kind that the editor and the tools both have to agree on, rather than each writing the set of
 * kinds out for itself.
 */
export function datumIsSigned(kind: ConstraintKind): boolean {
    return datumSignIsSide(kind) || kind === ConstraintKind.Fix;
}

/**
 * Whether `kind`'s datum is a *reading* — the number a dimension measures — rather than a pinned
 * point's coordinates. A Fix is the one kind on the other side of that line, and it needs saying:
 * it keeps its coordinates in `datums`, exactly the way a dimension keeps its reading, so every
 * structural test for "has a datum" passes it and garlic accepts it as a reference without
 * complaint — while there is nothing for a reference to measure, and taking it as one does not
 * measure the point but *free* it, silently (the pin's two degrees of freedom come back). Both
 * places that decide whether a constraint may be driven ask this rather than those structural
 * tests, so the rule is written once.
 */
export function datumIsReading(kind: ConstraintKind): boolean {
    return kind !== ConstraintKind.Fix;
}

/**
 * The dimensions: the kinds whose datum is a *reading* of the geometry rather than a
 * geometric relation between two entities. Every one of them goes through a datum param,
 * and they are the kinds that may be driven (`SketchConstraintData.driven`) — the solver
 * measures a driven one instead of asserting it.
 *
 * It is a list rather than a structural test because what makes a kind a dimension is not
 * written on it anywhere: `DATUM_CONSTRAINTS` in the solver is this plus Fix, and a
 * dimension's datum is otherwise indistinguishable from a Fix's two coordinates (see
 * `datumIsReading`).
 */
export const DIMENSION_KINDS: ReadonlySet<ConstraintKind> = new Set([
    ConstraintKind.P2PDistance,
    ConstraintKind.Radius,
    ConstraintKind.P2LDistance,
    ConstraintKind.Angle,
    ConstraintKind.HorizontalDistance,
    ConstraintKind.VerticalDistance,
    ConstraintKind.ConicRho,
]);

export function isDimensionKind(kind: ConstraintKind): boolean {
    return DIMENSION_KINDS.has(kind);
}

/**
 * Datum value shown in the UI: angles store the signed sweep (the sign picks the
 * side of the first line) and display its magnitude in degrees, a side-carrying
 * distance displays its magnitude too — the sign is which side, and the drawing
 * already says that (`datumSignIsSide`) — and a diameter reads as twice the radius
 * garlic holds. Everything else as stored.
 */
export function toDisplayDatum(
    kind: ConstraintKind,
    value: number,
    display: RadiusDisplay = "radius",
): number {
    if (kind === ConstraintKind.Angle) return (Math.abs(value) * 180) / Math.PI;
    if (datumSignIsSide(kind)) return Math.abs(value);
    if (kind === ConstraintKind.Radius && display === "diameter") return value * 2;
    return value;
}

/**
 * Datum value for the solver, from the magnitude the user gave. Angles store radians
 * (the solver re-attaches the side sign before solving — `SketchSolver.syncAngleDatumSide`)
 * and a diameter half the reading, since the constraint underneath is the radius. A
 * side-carrying distance is the magnitude as typed: the sign is the side the dimension
 * already sits on, which the solver attaches (`SketchSolver.sideSignedDatum`) rather than a
 * conversion with no geometry to read guessing at it.
 */
export function toStorageDatum(
    kind: ConstraintKind,
    value: number,
    display: RadiusDisplay = "radius",
): number {
    if (kind === ConstraintKind.Angle) return (value * Math.PI) / 180;
    if (kind === ConstraintKind.Radius && display === "diameter") return value / 2;
    return value;
}

/**
 * The user's input as stored: a literal is converted into storage units right away,
 * an expression is kept verbatim — it is written in display units, and converting it
 * before it resolves would mean re-parsing the conversion on every rebuild.
 */
export function toDatumSource(
    kind: ConstraintKind,
    input: ParameterValue,
    display: RadiusDisplay = "radius",
): ParameterValue {
    return typeof input === "number" ? toStorageDatum(kind, input, display) : input;
}

/**
 * A stored datum as the number the solver takes: a literal is already in storage
 * units, an expression resolves against `scope` (in display units, checked against
 * the kind's unit) and is converted afterwards. The conversion is the same one the
 * literal path takes, so an expression and a literal of the same reading agree.
 */
export function resolveDatumSource(
    kind: ConstraintKind,
    source: ParameterValue,
    scope: Scope,
    display: RadiusDisplay = "radius",
): Result<number> {
    if (typeof source === "number") return Result.ok(source);
    const resolved = resolveUnitSpec(source, scope, datumUnitSpec(kind));
    if (!resolved.isOk) return Result.err(resolved.error);
    return Result.ok(toStorageDatum(kind, resolved.value, display));
}

// The label frame is the planar layout's own input, so it lives beside that layout in
// core; re-exported here because the anchors below are part of the persisted SketchData.
export type { DimensionLabel };

/**
 * How a radius reads: as the radius itself, or as the diameter (Ø) over the same datum.
 * The solver has no diameter constraint — a diameter is a *reading* of a radius, so the
 * stored datum stays r and only what the user sees and types is doubled.
 */
export type RadiusDisplay = "radius" | "diameter";

/**
 * Label vector from the circle center (Radius) or the angle vertex (Angle). Where the
 * label sits is all the anchor holds: how the datum *reads* is the constraint's own
 * (`SketchConstraintData.display`), so dragging the label cannot turn a Ø back into an R.
 */
export type DimensionAnchor =
    /** A label in the measured line's frame — the linear distance kinds. */
    | ({ readonly kind: "offset" } & DimensionLabel)
    | { readonly kind: "vector"; readonly dx: number; readonly dy: number };

/** The reading a radius constraint asks for; anything but an explicit `diameter` is a radius. */
export function radiusDisplayOf(constraint: SketchConstraintData | undefined): RadiusDisplay {
    if (constraint?.kind !== ConstraintKind.Radius) return "radius";
    return constraint.display ?? "radius";
}

/** Datum label anchor bound to a constraint id (ids are stable across sessions). */
export interface SketchDimensionAnchor {
    id: number;
    anchor: DimensionAnchor;
}
