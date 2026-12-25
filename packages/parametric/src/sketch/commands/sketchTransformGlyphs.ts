// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { type EdgeMeshData, MeshDataUtils, Precision, type ShapeMeshData, XYZ } from "@chili3d/core";
import {
    ACCENT_COLOR,
    ARC_SEGMENTS,
    ARC_STROKE_WIDTH,
    ARROW_HEAD_HALF_ANGLE,
    ARROW_HEAD_RATIO,
    ARROW_SHAFT_TO_HEAD,
    DISC_SEGMENTS,
    FREE_MARK_SIZE_RATIO,
    GLYPH_FILL,
    GLYPH_FILL_ACTIVE,
    type HandleGeometry,
    HOVER_GROW,
    ORIGIN_CORE_RATIO,
    ORIGIN_DISC_RADIUS_RATIO,
    OUTLINE_COLOR,
    OUTLINE_LINE_WIDTH,
    OUTLINE_WIDTH_RATIO,
    ROTATE_ARC_KNOB_RATIO,
    ROTATE_ARC_RADIUS_RATIO,
    ROTATE_ARC_SWEEP_HALF,
} from "./sketchTransformShared";

/** One handle's glyph: its dark outline with the white fill on top, grown while the pointer is on it. */
export function handleGlyphMeshes(
    handle: HandleGeometry,
    length: number,
    right: XYZ,
    up: XYZ,
    lit: boolean,
): ShapeMeshData[] {
    switch (handle.role) {
        case "rotate":
            return arcMarkMeshes(handle, length, right, up, lit);
        case "scale":
            return triangleMarkMeshes(handle, length, right, up, lit);
        case "free":
            return squareMarkMeshes(handle, length, right, up, lit);
        default:
            return arrowGlyphMeshes(handle, length, right, up, lit);
    }
}

/** A translation arrow: the annotation's arrowhead on a straight stem, filled and outlined. */
function arrowGlyphMeshes(
    handle: HandleGeometry,
    length: number,
    right: XYZ,
    up: XYZ,
    lit: boolean,
): ShapeMeshData[] {
    const direction = handle.end.sub(handle.start).normalize();
    const normal = right.cross(up).normalize();
    // the plane's own axes rather than a basis off `direction`: an arrow lying in the plane can
    // only be widened along the plane, and which way that is must not depend on where it points
    const across = direction === undefined ? undefined : normal?.cross(direction).normalize();
    if (direction === undefined || normal === undefined || across === undefined) return [];

    // drawn as long as its own grab segment, which runs shorter than the frame's length
    const points = scaledPoints(
        arrowPoints(handle.start, direction, across, handle.end.distanceTo(handle.start)),
        lit ? HOVER_GROW : 1,
    );
    return outlinedMeshes(points, normal, length * OUTLINE_WIDTH_RATIO, lit);
}

/**
 * The scale handle's mark: a plain triangle pointing the way the drag grows the geometry —
 * a shape, not a direction, so it carries no stem.
 */
function triangleMarkMeshes(
    handle: HandleGeometry,
    length: number,
    right: XYZ,
    up: XYZ,
    lit: boolean,
): ShapeMeshData[] {
    const centre = handle.start.add(handle.end).multiply(0.5);
    const direction = handle.end.sub(handle.start).normalize();
    const normal = right.cross(up).normalize();
    const across = direction === undefined ? undefined : normal?.cross(direction).normalize();
    if (direction === undefined || normal === undefined || across === undefined) return [];

    // an equilateral silhouette: half the base is the height over √3
    const size = handle.end.distanceTo(handle.start);
    const at = (along: number, side: number) =>
        centre.add(direction.multiply(along)).add(across.multiply(side));
    const points = scaledPoints(
        [at(size / 2, 0), at(-size / 2, size / Math.sqrt(3)), at(-size / 2, -size / Math.sqrt(3))],
        lit ? HOVER_GROW : 1,
    );
    return outlinedMeshes(points, normal, length * OUTLINE_WIDTH_RATIO, lit);
}

/**
 * The free-move handle's mark: a plain square on the diagonal, the one glyph on the frame with
 * no direction in it — which is what it is for. Every other mark says *which way* along some
 * axis it drags; this one drags whichever way the pointer goes, so a shape with no axis in it
 * is the honest drawing of it.
 */
function squareMarkMeshes(
    handle: HandleGeometry,
    length: number,
    right: XYZ,
    up: XYZ,
    lit: boolean,
): ShapeMeshData[] {
    const normal = right.cross(up).normalize();
    if (normal === undefined) return [];

    const half = length * FREE_MARK_SIZE_RATIO;
    const at = (along: number, side: number) =>
        handle.start.add(right.multiply(along)).add(up.multiply(side));
    const points = scaledPoints(
        [at(-half, -half), at(half, -half), at(half, half), at(-half, half)],
        lit ? HOVER_GROW : 1,
    );
    return outlinedMeshes(points, normal, length * OUTLINE_WIDTH_RATIO, lit);
}

/**
 * The rotate handle's mark: a short arc about the pivot with a small round knob riding its
 * middle — the dial below. The arc is drawn as a line rather than a filled band, since a band
 * this thin was only ever a stroke wearing a fill; the knob stays solid, being what the hand
 * takes hold of.
 */
function arcMarkMeshes(
    handle: HandleGeometry,
    length: number,
    right: XYZ,
    up: XYZ,
    lit: boolean,
): ShapeMeshData[] {
    const normal = right.cross(up).normalize();
    const facing = handle.origin.sub(handle.start).normalize();
    if (normal === undefined || facing === undefined) return [];

    const centre = arcCentreOf(handle);
    const knob = arcKnobCentre(centre, facing, right, up, length);
    const line = arcMidlinePoints(centre, facing, right, up, length);
    const color = lit ? GLYPH_FILL_ACTIVE : GLYPH_FILL;
    return [
        // The stroke is the same two-pass the filled glyphs get from `outlinedMeshes`: a line
        // has no room for an outline, so it is laid twice, the darker one wider underneath. One
        // line alone would be a white thread, which on the light theme is no thread at all.
        ...arcLineMeshes(line, OUTLINE_COLOR, ARC_STROKE_WIDTH + OUTLINE_LINE_WIDTH),
        ...arcLineMeshes(line, color, ARC_STROKE_WIDTH),
        ...outlinedMeshes(
            discPoints(knob, length * ROTATE_ARC_KNOB_RATIO, right, up),
            normal,
            length * OUTLINE_WIDTH_RATIO,
            lit,
        ),
    ];
}

/** A run of points as the one stroked line it draws, or nothing when it has no segments. */
function arcLineMeshes(points: readonly XYZ[], color: number, lineWidth: number): EdgeMeshData[] {
    const meshes: EdgeMeshData[] = [];
    for (let i = 0; i + 1 < points.length; i++) {
        const segment = MeshDataUtils.createEdgeMesh(points[i], points[i + 1], color, "solid");
        segment.lineWidth = lineWidth;
        meshes.push(segment);
    }
    return meshes.length === 0 ? [] : [meshes.reduce((all, one) => MeshDataUtils.mergeEdgeMesh(all, one))];
}

/**
 * Where the arc's circle is centred: halfway between the pivot and the knob. The radius is the
 * arc's distance from the pivot and the knob is twice that, so the two points are the diameter
 * and the middle of it is the centre — which is what puts the circle through the origin.
 */
export function arcCentreOf(handle: HandleGeometry): XYZ {
    return handle.origin.add(handle.start).multiply(0.5);
}

/** Where the knob rides: the middle of the arc, on its own line. */
function arcKnobCentre(centre: XYZ, facing: XYZ, right: XYZ, up: XYZ, length: number): XYZ {
    const { start, end } = arcSweep(facing, right, up);
    const angle = (start + end) / 2;
    const rho = length * ROTATE_ARC_RADIUS_RATIO;
    return centre.add(right.multiply(rho * Math.cos(angle))).add(up.multiply(rho * Math.sin(angle)));
}

/**
 * The arc's two ends in the plane's frame, centred on the direction *away* from the origin —
 * so the opening faces the pivot the handle turns about, and the +along arrow, which comes in
 * from that side, runs into the gap rather than into the band.
 */
function arcSweep(facing: XYZ, right: XYZ, up: XYZ): { start: number; end: number } {
    const away = Math.atan2(-facing.dot(up), -facing.dot(right));
    return { start: away - ROTATE_ARC_SWEEP_HALF, end: away + ROTATE_ARC_SWEEP_HALF };
}

/**
 * The arc's midline — what the hover test measures against, since the mark is grabbed round
 * its sweep rather than at its centre.
 */
export function arcMidlinePoints(centre: XYZ, facing: XYZ, right: XYZ, up: XYZ, length: number): XYZ[] {
    const radius = length * ROTATE_ARC_RADIUS_RATIO;
    const { start, end } = arcSweep(facing, right, up);
    const points: XYZ[] = [];
    for (let i = 0; i <= ARC_SEGMENTS; i++) {
        const angle = start + ((end - start) * i) / ARC_SEGMENTS;
        points.push(
            centre.add(right.multiply(radius * Math.cos(angle))).add(up.multiply(radius * Math.sin(angle))),
        );
    }
    return points;
}

/**
 * The origin marker: a white disc edged in the outline, with the accent as its filled heart.
 * Round because it is the pivot every handle is measured from — and it is taken hold of, being
 * the one thing on the frame that drags the frame itself rather than the geometry, so it lights
 * up like the rest. Its heart inverts while it does: an accent core on an accent disc would
 * simply not be there.
 */
export function originDiscMeshes(
    centre: XYZ,
    length: number,
    right: XYZ,
    up: XYZ,
    lit: boolean,
): ShapeMeshData[] {
    const radius = length * ORIGIN_DISC_RADIUS_RATIO;
    return [
        ...discMeshes(centre, radius + length * OUTLINE_WIDTH_RATIO, right, up, OUTLINE_COLOR),
        ...discMeshes(centre, radius, right, up, lit ? GLYPH_FILL_ACTIVE : GLYPH_FILL),
        ...discMeshes(centre, radius * ORIGIN_CORE_RATIO, right, up, lit ? GLYPH_FILL : ACCENT_COLOR),
    ];
}

/**
 * A glyph as two faces: the outline's own points grown by the outline's width, in the outline
 * colour, with the white fill on top. The grow is an edge offset rather than a scale about the
 * centroid, so the outline is the same width all the way round and reads as a stroke.
 */
function outlinedMeshes(points: XYZ[], normal: XYZ, width: number, lit: boolean): ShapeMeshData[] {
    return [
        ...faceMeshes(offsetPoints(points, width, normal), OUTLINE_COLOR),
        ...faceMeshes(points, lit ? GLYPH_FILL_ACTIVE : GLYPH_FILL),
    ];
}

/**
 * A closed run of points pushed outward by a uniform distance along the plane's normal: each
 * vertex moves along the bisector of its two edges, clamped so a sharp corner's miter cannot
 * run away. Outward is `edge × normal` for the counter-clockwise winding the glyphs are drawn in.
 */
function offsetPoints(points: readonly XYZ[], distance: number, normal: XYZ): XYZ[] {
    const count = points.length;
    const result: XYZ[] = [];
    for (let i = 0; i < count; i++) {
        const edgeIn = points[i].sub(points[(i - 1 + count) % count]).normalize();
        const edgeOut = points[(i + 1) % count].sub(points[i]).normalize();
        if (edgeIn === undefined || edgeOut === undefined) {
            result.push(points[i]);
            continue;
        }
        const inward = edgeIn.cross(normal);
        const bisector = inward.add(edgeOut.cross(normal)).normalize();
        if (bisector === undefined) {
            result.push(points[i]);
            continue;
        }
        result.push(
            points[i].add(bisector.multiply(distance / Math.max(Math.abs(bisector.dot(inward)), 0.5))),
        );
    }
    return result;
}

/** The outline grown (or shrunk) about its own centroid — the hover grow. */
function scaledPoints(points: readonly XYZ[], factor: number): XYZ[] {
    if (factor === 1) return [...points];
    let x = 0;
    let y = 0;
    let z = 0;
    for (const point of points) {
        x += point.x;
        y += point.y;
        z += point.z;
    }
    const centre = new XYZ(x / points.length, y / points.length, z / points.length);
    return points.map((point) => centre.add(point.sub(centre).multiply(factor)));
}

/**
 * A flat arrow on the plane, as one outline: a straight stem widening into the solid triangle
 * the sketch's dimension annotations draw their arrowheads with — a sharp tip, straight sides,
 * a flat tail. One outline rather than a shaft shape and a head shape — two faces meeting along
 * an edge have to agree on exactly where that edge is, and anything the kernel does to one of
 * them on its way through shows up as a gap in the middle of the arrow.
 */
function arrowPoints(start: XYZ, direction: XYZ, across: XYZ, length: number): XYZ[] {
    const headLength = length * ARROW_HEAD_RATIO;
    const shaftLength = length - headLength;
    const headHalf = headLength * Math.tan(ARROW_HEAD_HALF_ANGLE);
    const shaftHalf = headHalf * ARROW_SHAFT_TO_HEAD;
    const at = (along: number, side: number) =>
        start.add(direction.multiply(along)).add(across.multiply(side));

    return [
        at(0, -shaftHalf),
        at(shaftLength, -shaftHalf),
        at(shaftLength, -headHalf),
        at(length, 0),
        at(shaftLength, headHalf),
        at(shaftLength, shaftHalf),
        at(0, shaftHalf),
    ];
}

/**
 * A circle of the frame, as the points a stroke or a face is drawn from. Round because the
 * origin disc is a *place* rather than a direction — the arrows are what point.
 */
function discPoints(centre: XYZ, radius: number, right: XYZ, up: XYZ): XYZ[] {
    const points: XYZ[] = [];
    for (let i = 0; i < DISC_SEGMENTS; i++) {
        const at = (i / DISC_SEGMENTS) * Math.PI * 2;
        points.push(
            centre.add(right.multiply(radius * Math.cos(at))).add(up.multiply(radius * Math.sin(at))),
        );
    }
    return points;
}

/** A filled disc — the origin marker's layers. */
function discMeshes(centre: XYZ, radius: number, right: XYZ, up: XYZ, color: number): ShapeMeshData[] {
    return faceMeshes(discPoints(centre, radius, right, up), color);
}

/**
 * A closed run of points as the filled mesh it draws from, or nothing when the kernel refused it.
 *
 * The run has to come back to where it started, and the callers hand over outlines rather than
 * rings — so the first point is appended unless it is already there. `polygon` builds its wire
 * with `MakePolygon`, which leaves it open, and an open wire of four points or more comes back
 * closed anyway while a triangle's two edges do not: OCCT closes it some other way and meshes
 * something else entirely. That is not a theory — the scale mark's triangle came out a sliver
 * exactly one third of its own height, every time, until this was here.
 */
function faceMeshes(points: readonly XYZ[], color: number): ShapeMeshData[] {
    const closed =
        points[0].distanceTo(points[points.length - 1]) <= Precision.Float
            ? [...points]
            : [...points, points[0]];
    const wire = shapeFactory.polygon(closed);
    if (!wire.isOk) return [];
    const face = shapeFactory.face([wire.value]);
    if (!face.isOk) {
        wire.value.dispose();
        return [];
    }
    const mesh = face.value.mesh.faces;
    if (mesh !== undefined) mesh.color = color;
    face.value.dispose();
    wire.value.dispose();
    return mesh === undefined ? [] : [mesh];
}

/**
 * A dragged value as the box prints it: a plain number, rounded to a tenth of a millimetre's
 * worth of decimals and stripped of the trailing zeros that leaves — "25" rather than
 * "25.000", and short enough to read while the hand is still moving.
 */
export function formatValue(value: number): string {
    return String(Number(value.toFixed(3)));
}

/** Whether the selection is the same set of entities, in the same order. */
export function sameSelection(first: readonly number[], second: readonly number[]): boolean {
    return first.length === second.length && first.every((id, index) => id === second[index]);
}

export function samePoint(
    first: [number, number] | undefined,
    second: [number, number] | undefined,
): boolean {
    if (first === undefined || second === undefined) return first === second;
    return (
        Math.abs(first[0] - second[0]) <= Precision.Float && Math.abs(first[1] - second[1]) <= Precision.Float
    );
}
