// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { type ShapeMeshData, XYZ } from "@chili3d/core";

/**
 * The transform's own cue, in the tone a proposal is drawn in: the moved geometry is not
 * on the sketch yet, so the preview is the only thing saying where it would land.
 */
export const TRANSFORM_PREVIEW_COLOR = 0xfb7185;
export const TRANSFORM_PREVIEW_LINE_WIDTH = 3;

/**
 * The glyphs are white with a dark outline — a drawing-tool look rather than a CAD triad's:
 * the fill matches the viewport's light chrome, the outline is what keeps the glyph readable
 * on the sketch's own geometry underneath. The outline is a uniform edge offset, so it reads
 * as a stroke rather than a shadow.
 */
export const GLYPH_FILL = 0xffffff;

/**
 * The fill a glyph takes while the pointer is on it, or the one the gesture is dragging.
 * Not a pale wash of the accent: the idle fill is white, so a tint of the accent is barely
 * a different white, and the whole job of this colour is to say which of the four handles
 * the gesture has hold of. The accent itself, at full strength, is what does that.
 */
export const GLYPH_FILL_ACTIVE = 0xf97316;

/** The outline every glyph is edged with. */
export const OUTLINE_COLOR = 0x334155;

/** The outline's width, as a fraction of the frame's length — about 2px at the size drawn. */
export const OUTLINE_WIDTH_RATIO = 0.024;

/** How much a glyph grows while the pointer is on it — the hover cue beside the fill wash. */
export const HOVER_GROW = 1.12;

/** The accent the origin disc carries as its heart — the one spot of colour on the frame. */
export const ACCENT_COLOR = GLYPH_FILL_ACTIVE;

/** Where the arrows start, as a multiple of their length: clear of the disc on the origin. */
const HANDLE_GAP_RATIO = 0.46;

/** How long the arrows are drawn, as a fraction of the frame's length — stubby, not sweeping. */
const ARROW_LENGTH_RATIO = 0.62;

/** The origin disc's radius, as a multiple of the arrows' length, and its accent heart's. */
export const ORIGIN_DISC_RADIUS_RATIO = 0.1;
export const ORIGIN_CORE_RATIO = 0.45;

/** How many segments a round glyph part is drawn with. */
export const DISC_SEGMENTS = 32;

/**
 * The arc's stroke, in pixels, and the extra the darker line under it takes on each side. A
 * line is not a face and has no outline of its own, so its "outline" is a second, wider line
 * drawn first — two pixels of it showing past the one on top.
 */
export const ARC_STROKE_WIDTH = 2.5;
export const OUTLINE_LINE_WIDTH = 2;

/** The arc's own sampling — finer than the disc's, since it is a short sweep of a small circle. */
export const ARC_SEGMENTS = 24;

/**
 * The arrow's proportions. The head is the solid triangle a dimension annotation closes with,
 * but fanned wider than one: the annotations draw at `DIMENSION_ARROW_HALF_ANGLE`, and an
 * arrowhead you are meant to *grab* wants more meat on it than one you are meant to read past.
 * The shaft is a straight stem, slim against that head — the head is what the eye finds.
 */
export const ARROW_HEAD_RATIO = 0.34;
export const ARROW_HEAD_HALF_ANGLE = (42 * Math.PI) / 180;
export const ARROW_SHAFT_TO_HEAD = 0.2;

/**
 * The scale handle's mark — a plain triangle pointing the way the drag grows the geometry —
 * as a fraction of the arrows' length: base to tip.
 *
 * Kept well under the arrows' length on purpose. A triangle this size is already the widest
 * thing on the frame across, and being the only glyph that is a solid mass rather than a
 * stroke, it reads heavier than its outline does — at half the arrows' length it took the
 * whole triad over, and a handle is not meant to be the subject.
 */
const SCALE_MARK_RATIO = 0.3;

/**
 * How far out the scale mark sits, as a multiple of the arrows' length — its base, well clear
 * of the origin disc. Further out than the arrows start, because the mark is a shape rather
 * than a direction: crowding it against the origin makes it read as part of the disc instead
 * of as one of the four things to grab.
 */
const SCALE_MARK_GAP_RATIO = 1;

/**
 * The free-move mark: a square on the diagonal, out between the two arrows, dragged any way in
 * the plane at once. It sits where the scale mark used to, since a shape that goes both ways
 * at once belongs nearer the corner the two arrows share and the one that only grows outward
 * belongs past it — but only just past the origin disc, close enough to read as the corner the
 * arrows make rather than as a fourth thing out on its own.
 */
const FREE_MARK_GAP_RATIO = 0.62;
/** The square's half-size — its side is twice this. */
export const FREE_MARK_SIZE_RATIO = 0.125;

/**
 * The rotate mark: a short arc with a small round knob riding its middle. Read as a dial — the
 * arc is the track the geometry swings along and the knob is what you take hold of — which
 * needs no arrowhead at all to say "turn".
 *
 * The radius as a fraction of the frame's length *is* the arc's own distance from the pivot,
 * so its circle runs through the origin: the curvature centre sits halfway between the two,
 * and the knob — which is what the hand takes hold of, and so what the frame places — is
 * twice the radius out. The half-angle is how much of that circle is drawn, and the knob's
 * radius is its own.
 *
 * The sweep is centred on the direction *away* from the origin, so the opening faces the pivot
 * and the +along arrow runs into it rather than into the arc.
 */
export const ROTATE_ARC_RADIUS_RATIO = 0.62;
/**
 * How much of that circle is drawn, half either side of the knob. The one number that decides
 * whether the glyph reads as an arc at all: sagitta over chord is `tan(half) / 2` and depends
 * on nothing else, so shrinking the sweep is what flattens the mark — at 32° it came out at
 * 0.143 and read as a slanted line with a bead on it. 45° puts it at 0.207, which is curved
 * enough to see. It also sets how far the arc's ends reach back: at 45° they stop at 1.06L,
 * clear of the +along arrow's head, and the knob sits 6px off that arrow's tip.
 */
export const ROTATE_ARC_SWEEP_HALF = (20 * Math.PI) / 180;
/**
 * The knob's radius. Small against the arc on purpose: the arc is a fifth of a ring and the
 * knob is what says where to take hold of it, so a knob that swallows the sweep stops being a
 * bead riding a track and becomes a ball with two stubs either side of it.
 */
export const ROTATE_ARC_KNOB_RATIO = 0.085;

/** The things the tool's handles grab. The first four are one field each; the square is two. */
export type TransformHandle = "translateU" | "translateV" | "rotate" | "scale" | "free" | "origin";

/** The command's own fields, in the names its inputs carry. */
export type TransformField = "distanceX" | "distanceY" | "angle" | "scale";

/**
 * The two handles dragged by where the pointer lands on the plane rather than by how far it has
 * slid along a line: the square, which moves the geometry, and the origin, which moves the
 * frame the geometry is measured on. Everything else is a projection onto an axis.
 */
export function isPointDrag(handle: TransformHandle): boolean {
    return handle === "free" || handle === "origin";
}

export const HANDLE_FIELDS: Partial<Record<TransformHandle, TransformField>> = {
    translateU: "distanceX",
    translateV: "distanceY",
    rotate: "angle",
    scale: "scale",
};

/**
 * One handle as it sits on screen: the shaft the arrow is drawn along and the segment the
 * pointer has to come near, which for a shaft that straddles its grab point is not the
 * same line.
 *
 * `origin`/`normal` are the *drag axis*, and they are deliberately not the drawn segment.
 * They are what turns a pointer ray into the handle's own unit — see `handleAxis`, where
 * the lengths carry the conversions from a world distance to a ratio and to degrees.
 */
/**
 * The triad's layout on a frame of a given length, in whatever space that frame is in. Called
 * twice over: once on the real frame, for the hit tests and the drag axes, and once on the
 * canonical one for the glyph geometry — see `CANONICAL_FRAME`.
 */
export function layoutHandles(
    frame: { origin: XYZ; along: XYZ; across: XYZ },
    length: number,
): HandleGeometry[] {
    const { origin, along, across } = frame;
    const gap = length * HANDLE_GAP_RATIO;
    const arrowLength = length * ARROW_LENGTH_RATIO;
    const diagonal = (a: XYZ, b: XYZ) => a.add(b).normalize() ?? a;
    // the knob, which is twice the arc's radius out — the curvature centre is halfway
    const ringRadius = length * ROTATE_ARC_RADIUS_RATIO * 2;

    // the square takes the corner the two arrows make, the scale mark sits out past it, and the
    // dial sits out along +along past that arrow — all measured on the frame, so the whole triad
    // is one rigid figure rather than five handles that happen to share a base
    const scaleDirection = diagonal(along, across);
    const rotateMark = origin.add(along.multiply(ringRadius));
    const uStart = origin.add(along.multiply(gap));
    const vStart = origin.add(across.multiply(gap));
    const scaleSize = length * SCALE_MARK_RATIO;
    const scaleCentre = origin.add(scaleDirection.multiply(length * SCALE_MARK_GAP_RATIO + scaleSize / 2));
    const freeCentre = origin.add(scaleDirection.multiply(length * FREE_MARK_GAP_RATIO));

    return [
        {
            role: "translateU",
            start: uStart,
            end: uStart.add(along.multiply(arrowLength)),
            origin,
            normal: along,
        },
        {
            role: "translateV",
            start: vStart,
            end: vStart.add(across.multiply(arrowLength)),
            origin,
            normal: across,
        },
        {
            role: "scale",
            // the grab segment runs through the mark along the way it is dragged, so the hit
            // test is the mark's own middle rather than a line beside it
            start: scaleCentre.sub(scaleDirection.multiply(scaleSize / 2)),
            end: scaleCentre.add(scaleDirection.multiply(scaleSize / 2)),
            origin,
            normal: scaleDirection.multiply(1 / length),
        },
        {
            role: "rotate",
            // the dial is a shape rather than a direction, so it is one point rather than a
            // segment: the arc it rides says which way the drag goes, and the tangent where the
            // knob sits is the frame's +y
            start: rotateMark,
            end: rotateMark,
            origin,
            normal: across.multiply(180 / (Math.PI * ringRadius)),
        },
        {
            role: "free",
            // no axis at all: this one is dragged by where the pointer lands on the plane rather
            // than by how far it has slid along a line. `normal` is still a unit direction off
            // the diagonal so the base can size the frame from it — it is never projected onto.
            start: freeCentre,
            end: freeCentre,
            origin,
            normal: scaleDirection,
        },
    ];
}

/**
 * The origin's own handle: the place the transform is about, which is dragged to move the triad
 * off the selection's centre and onto a point of the user's choosing. Onshape's ball point.
 */
export function originHandle(frame: { origin: XYZ; along: XYZ; across: XYZ }): HandleGeometry {
    return {
        role: "origin",
        start: frame.origin,
        end: frame.origin,
        origin: frame.origin,
        normal: frame.along,
    };
}

/**
 * The frame the glyphs are meshed on: the plane's own axes at its origin, one arrow long. Every
 * glyph is built here and then `placeMesh`d onto the frame it is actually drawn on, which is
 * what makes one mesh serve every position, heading and zoom.
 */
export const CANONICAL_FRAME = { origin: XYZ.zero, along: XYZ.unitX, across: XYZ.unitY };

/**
 * A glyph meshed on the canonical frame, drawn on the one it is wanted on: each vertex goes
 * through one map — the scale that carries ARROW_LENGTH to the frame's own length, and the two
 * axes that say where that frame is and which way it faces.
 *
 * The normals go through it too, as the frame's own normal. The meshes are drawn unlit today, so
 * nothing would notice if they did not, but a normal left pointing up out of the world's XY
 * plane would be a lie the day that changes. A line mesh carries none, and its `lineWidth` is in
 * screen pixels rather than in the world, so it is the one thing that does not scale — which is
 * what makes the stroke the same weight at every zoom.
 */
export function placeMesh(
    mesh: ShapeMeshData,
    origin: XYZ,
    along: XYZ,
    across: XYZ,
    scale: number,
): ShapeMeshData {
    const normal = along.cross(across).normalize() ?? XYZ.unitZ;
    const source = mesh.position;
    const position = new Float32Array(source.length);
    for (let i = 0; i < source.length; i += 3) {
        const x = source[i] * scale;
        const y = source[i + 1] * scale;
        position[i] = origin.x + along.x * x + across.x * y;
        position[i + 1] = origin.y + along.y * x + across.y * y;
        position[i + 2] = origin.z + along.z * x + across.z * y;
    }
    return { ...mesh, position, ...placeNormals(mesh, normal) };
}

/** A face mesh's normals, turned from the canonical plane's to the frame's. */
function placeNormals(mesh: ShapeMeshData, normal: XYZ): { normal?: Float32Array } {
    const source = (mesh as { normal?: Float32Array }).normal;
    if (source === undefined) return {};
    const mapped = new Float32Array(source.length);
    for (let i = 0; i < source.length; i += 3) {
        const z = source[i + 2];
        mapped[i] = normal.x * z;
        mapped[i + 1] = normal.y * z;
        mapped[i + 2] = normal.z * z;
    }
    return { normal: mapped };
}

export interface HandleGeometry {
    readonly role: TransformHandle;
    readonly start: XYZ;
    readonly end: XYZ;
    readonly origin: XYZ;
    readonly normal: XYZ;
}

/** The values the panel may already hold when the session opens, so the handles start in sync. */
export interface TransformFields {
    readonly distanceX: number;
    readonly distanceY: number;
    readonly angle: number;
    readonly scale: number;
}
