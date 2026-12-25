// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { ConstraintKind } from "../../lib/garlic";

export { ConstraintKind };

/** Screen-pixel line width of sketch geometry (entity edges, in and out of the editor). */
export const SKETCH_EDGE_LINE_WIDTH = 2;

export type SketchEntityType =
    | "line"
    | "circle"
    | "arc"
    | "ellipse"
    | "ellipseArc"
    | "conic"
    | "bezier"
    | "nurbs"
    | "point"
    | "offsetCurve"
    | "text";

/**
 * line: params = [x1, y1, x2, y2]; circle: params = [cx, cy, r];
 * arc: params = [cx, cy, sx, sy, ex, ey] (center, start, end; radius = ‖s−c‖,
 * counter-clockwise sweep from start to end);
 * ellipse: params = [cx, cy, mx, my, nx, ny] (center, major-axis point, minor-axis
 * point — garlic reads the two axis points as perpendicular, which the entity's
 * structural Perpendicular constraint keeps true);
 * ellipseArc: the ellipse layout plus [sx, sy, ex, ey] (start, end; both pinned on the
 * ellipse by structural PointOnEllipse constraints, counter-clockwise sweep of the
 * ellipse parameter from start to end);
 * conic: params = [sx, sy, cx, cy, ex, ey, rho] (start, control, end, and the shoulder
 * ratio ρ ∈ (0, 1): a rational quadratic bezier with weights [1, ρ/(1−ρ), 1]);
 * bezier: params = [cp0x, cp0y, …, cp3x, cp3y] (the four control poles of a cubic);
 * nurbs: params = [cp0x, cp0y, …, cp_{n−1}x, cp_{n−1}y, w0, …, w_{n−1}] (n control
 * poles followed by their rational weights, with the degree and knot vector in
 * `nurbs`);
 * point: params = [x, y] (a standalone point — a constraint/drag target like the datum
 * origin, never profile geometry);
 * offsetCurve: params are its *source's*, verbatim, and `offset` says which entity they
 * came from and how far off it this curve runs — the entity has no geometry of its own to
 * lay out, so nothing of it is a solver parameter at all — all in sketch (u, v) coordinates;
 * text: params = [x, y, θ] (the anchor the text is laid out from, and the baseline
 * direction in radians, counter-clockwise from +u; the glyphs themselves are the `text`
 * sidecar's contours, stated relative to the anchor in the UNROTATED local frame —
 * every reader applies θ, so turning a text never re-lays it out).
 */
export interface SketchEntityData {
    id: number;
    type: SketchEntityType;
    params: number[];
    /**
     * A NURBS' construction constants (see `NurbsSpec`). They ride on the entity rather
     * than in `params` because garlic takes them as a separate argument to
     * `add_constraint` — they are not solver parameters, so they are not params at all:
     * the control points and weights beside them are. Present on a nurbs entity only.
     */
    nurbs?: NurbsSpec;
    /**
     * What an `offsetCurve` is the offset *of*: the entity whose geometry it carries in
     * `params`, the kind those params lay out (`params` alone cannot say — an offset of a
     * circle and an offset of a line are laid out differently), and the distance.
     *
     * The source's kind rides here rather than being looked up because the curve math reads
     * an entity on its own — no solver, no other entity — and an offset curve has to be
     * readable the same way. Its own kind is `offsetCurve`; this is the kind underneath.
     */
    offset?: OffsetCurveRef;

    /**
     * What a `text` entity draws: the string, its size and font, and the laid-out glyph
     * contours (`SketchTextData`). They ride on the entity rather than in `params` because
     * none of them is a solver parameter — the anchor point and the baseline rotation are,
     * and the contours are laid out relative to the anchor in the unrotated frame, so a
     * solve that moves the anchor moves the text, and turning it re-reads the same contours.
     *
     * The contours are stored laid out and filtered (every one has at least one segment),
     * so the edge count of a text entity — the sum of the contours' segment counts — reads
     * straight off the data, with no font at hand (`shapeEntityIds`, `SketchNode`). Emitted
     * only when present, so a sketch without text round-trips byte-identical.
     */
    text?: SketchTextData;

    /**
     * Construction geometry: a constraint/snap/drag target like any other entity,
     * but excluded from the shape and therefore from profile building — the
     * native-entity counterpart of a "reference"-role external ref. Emitted only
     * when true, so documents without construction geometry round-trip unchanged.
     */
    construction?: boolean;
}

/**
 * A NURBS curve's construction constants: the degree and the *flat* knot vector (one
 * entry per index, repeats and all, length = poles + degree + 1). garlic's own name for
 * the pair, and the shape its `add_constraint` takes them in; the sketch's default
 * construction is the clamped uniform one (`clampedUniformKnots`), which is what every
 * CAD sketch tool offers and all the user ever gets.
 */
export interface NurbsSpec {
    degree: number;
    knots: number[];
}

/**
 * A text entity beside its anchor: what it says and what that looks like laid out. The
 * contours — not the font — are what is kept: laying out needs the font (async), while
 * building the shape, drawing the mesh and counting the edges all read the contours
 * synchronously, and a re-opened document has no font to ask again.
 */
export interface SketchTextData {
    /** The string as the user wrote it. */
    text: string;
    /** Em height in sketch units (mm). */
    size: number;
    fontName: string;
    /** Empty for a font the user picked from a local file — it has no address. */
    fontUrl: string;
    /**
     * The laid-out glyph contours as a JSON `Contour2D[]`, in the text's local frame:
     * anchor-relative sketch (u, v) units, unrotated, the baseline running along +x from
     * the anchor. The rotation lives in the entity's `params[2]`, not in here — turning a
     * text re-reads these same contours through the angle, never re-lays them out. Laid out
     * filtered (`usableContours`), so every stored contour has at least one segment, and
     * merged (`fusedTextContours`): a glyph's crossing strokes are fused into their union
     * at layout time, so the sketch never sees the stroke crossings as geometry.
     */
    contours: string;
}

/**
 * What an `offsetCurve` runs parallel to. The distance is in sketch units and signed by the
 * source's own reading of "one side" (see `offsetOps`): a claim about the *pair*, so it is
 * kept with the pair rather than in the offset's own params — which are the source's.
 */
export interface OffsetCurveRef {
    /** The entity whose geometry this curve carries, and which it follows as it changes. */
    sourceId: number;
    /** How that entity's params lay out — the array of positions this curve sits off. */
    sourceType: Exclude<SketchEntityType, "offsetCurve" | "point">;
    distance: number;
    /**
     * The stretch of the source this copy runs over, when it has been trimmed — absent is the
     * whole of it. A window rather than new geometry: an offset curve is only the parallel
     * curve of what it reads, so cutting it is cutting the source's range, and the copy stays
     * exact — and stays following its source — afterwards.
     *
     * Both numbers are in the **source's own parameter** — the absolute angle for the ellipse
     * families, the knots for a NURBS, [0, 1] for a bezier or conic. That is what keeps a
     * copy's ends exact: nothing can pin them (a copy has no point of its own), so the window
     * is the whole of where they are, and a length read off a polyline would bake its own
     * error in. On a periodic source (the ellipse) the second may run past the first by up to
     * a turn, which is how a piece straddling the source's seam is named; on any other it
     * cannot, and a window is clamped into the source it has.
     *
     * It can only be a window *of the source*: off the ends of the source there is no parallel
     * curve at all, which is why extending a copy past its source's end extends the source.
     */
    window?: [number, number];
}

/**
 * The degree the sketch gives a NURBS of `poleCount` control poles: cubic, or one less
 * than the pole count when there are not enough poles to be cubic (garlic's own bound is
 * degree ≤ poles − 1). Two poles come out degree 1 — a straight line, which is what the
 * tool draws before the third pick — and a lone pole degree 0, which is not a curve at all:
 * that is what a tool's first pick is before the probe reaches its second, and what keeps
 * the knot vector the evaluation reads consistent with the poles it has.
 */
export function defaultNurbsDegree(poleCount: number): number {
    // floored: a malformed entity reads as a *fraction* of a pole when its params are not
    // three per pole (`nurbsPoleCount`), and a fractional degree is not a curve — it is
    // `new Array(degree + 1)` throwing out of a rebuild
    return Math.max(0, Math.min(3, Math.floor(poleCount) - 1));
}

/**
 * A NURBS' params from its control points alone: control points, then one weight each — the
 * layout the entity stores (`SketchEntityData`). A tool drawing the curve it is still picking
 * has the points and nothing else to give, and the entity it commits carries the unit weights
 * this fills in. Point pairs *without* the weights are not a layout the evaluation can read
 * (three params per pole is), which is how a spline being drawn came to be read as a curve of
 * a fractional degree.
 */
export function nurbsParams(poles: readonly number[]): number[] {
    return [...poles, ...new Array<number>(Math.floor(poles.length / 2)).fill(1)];
}

/**
 * garlic's clamped uniform knot vector (`nurbs.rs::clamped_uniform`), n = `poleCount`:
 * the first and last knots carry multiplicity degree + 1, so the curve is clamped at both
 * ends, and the interior knots are the integers between them. The curve's domain is
 * [knots[degree], knots[poleCount]] — which is what `curveEval` reads.
 */
export function clampedUniformKnots(poleCount: number, degree: number): number[] {
    const knots = new Array<number>(degree + 1).fill(0);
    for (let i = 1; i < poleCount - degree; i++) knots.push(i);
    for (let i = 0; i <= degree; i++) knots.push(poleCount - degree);
    return knots;
}

/** The NurbsSpec a sketch NURBS of `poleCount` control poles is built with. */
export function defaultNurbsSpec(poleCount: number): NurbsSpec {
    const degree = defaultNurbsDegree(poleCount);
    return { degree, knots: clampedUniformKnots(poleCount, degree) };
}
