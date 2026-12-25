// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    GeometryUtils,
    type IEdge,
    type IFace,
    type IShape,
    type IVertex,
    type IWire,
    type OffsetFaceProblem,
    Precision,
    Result,
    ShapeTypes,
    type TrackedShape,
    type XYZLike,
} from "@chili3d/core";
import type {
    IntVector,
    RegionsResult,
    ShapeResult,
    ShapesResult,
    TopoDS_Shape,
    TrackedShapeResult,
} from "../lib/chili-wasm";
import type { ShapeFactory } from "./factory";
import { type OccEdge, OccShape } from "./shape";

export function ensureOccShape(shapes: IShape | IShape[]): TopoDS_Shape[] {
    if (Array.isArray(shapes)) {
        return shapes.map((x) => {
            if (!(x instanceof OccShape)) {
                throw new Error("The OCC kernel only supports OCC geometries.");
            }
            return x.shape;
        });
    }

    if (shapes instanceof OccShape) {
        return [shapes.shape];
    }

    throw new Error("The OCC kernel only supports OCC geometries.");
}

export function convertShapeResult<P extends unknown[] = unknown[]>(
    factory: (...params: P) => ShapeResult,
    params: P,
    errorString: string,
): Result<IShape, string> {
    let result: ShapeResult;
    try {
        result = factory(...params);
    } catch (err) {
        return Result.err(`${errorString}: ${err}`);
    }

    let res: Result<IShape, string>;
    if (!result.isOk) {
        res = Result.err(result.error);
    } else {
        res = Result.ok(OccShape.wrap(result.shape));
    }

    result.delete();
    return res;
}

export function convertShapesResult<P extends unknown[] = unknown[]>(
    factory: (...params: P) => ShapesResult,
    params: P,
    errorString: string,
): Result<IShape[], string> {
    let result: ShapesResult;
    try {
        result = factory(...params);
    } catch {
        return Result.err(errorString);
    }

    let res: Result<IShape[], string>;
    if (!result.isOk) {
        res = Result.err(result.error);
    } else {
        const shapes: IShape[] = [];
        const arr = result.shapes;
        for (let i = 0; i < arr.length; i++) {
            const ts = arr[i];
            if (ts && !ts.isNull()) {
                shapes.push(OccShape.wrap(ts));
            }
        }
        res = Result.ok(shapes);
    }

    result.delete();
    return res;
}

export function convertTrackedShapeResult<P extends unknown[] = unknown[]>(
    factory: (...params: P) => TrackedShapeResult,
    params: P,
    errorString: string,
): Result<TrackedShape, string> {
    let result: TrackedShapeResult;
    try {
        result = factory(...params);
    } catch (err) {
        return Result.err(`${errorString}: ${err}`);
    }

    let res: Result<TrackedShape, string>;
    if (!result.isOk) {
        res = Result.err(result.error);
    } else {
        res = Result.ok(trackedShapeOf(result));
    }

    result.delete();
    return res;
}

/** Every channel a tracked result carries, read off `result` while its vectors are alive. */
export function trackedShapeOf(result: TrackedShapeResult): TrackedShape {
    return {
        shape: OccShape.wrap(result.shape),
        faceEdgeMap: toIntArray(result.faceEdgeMap),
        faceAncestors: toIntArray(result.faceAncestors),
        edgeAncestors: toIntArray(result.edgeAncestors),
        capFaces: toIntArray(result.capFaces),
        offsetFaceMap: toIntArray(result.offsetFaceMap),
        offsetEdgeMap: toIntArray(result.offsetEdgeMap),
    };
}

/** The kernel's `offsetReport` as the classified problem: [status, maxDistance × 1000]. */
export function offsetProblemOf(result: TrackedShapeResult): OffsetFaceProblem {
    const report = toIntArray(result.offsetReport);
    return { status: report[0] ?? 0, maxDistance: (report[1] ?? 0) / 1000 };
}

export function toIntArray(vector: IntVector): number[] {
    const array: number[] = [];
    for (let i = 0; i < vector.size(); i++) {
        array.push(vector.get(i)!);
    }
    vector.delete();
    return array;
}

/** The edges a fillet removal produced, skipping nulls, non-edges and already-seen handles. */
export function filletResultEdges(edges: TopoDS_Shape[]): OccEdge[] {
    const newEdges: OccEdge[] = [];
    const visited = new Set();
    for (let i = 0; i < edges.length; i++) {
        const ts = edges[i];
        if (!ts || ts.shapeType() !== wasm.TopAbs_ShapeEnum.TopAbs_EDGE || visited.has(wasm.Shape.ptr(ts)))
            continue;

        newEdges.push(OccShape.wrap(ts) as OccEdge);
    }
    return newEdges;
}

/**
 * The error for a picked SEAM edge, or undefined when none of `edges` is one.
 *
 * A seam is the imprint a CLOSED sweep leaves where its first and last sections meet (a full
 * revolve, a swept circle): the SAME face lies on both sides, so there is no dihedral a corner
 * surface can sit in. OCCT does not report that as a failure — it RAISES, and this build
 * (`-sDISABLE_EXCEPTION_CATCHING=1`) turns a raise into an abort that takes the whole module, and
 * the session with it, down; `IsDone` never gets a chance. So the refusal has to be preventative,
 * and it has to be HERE: this is the only layer that calls the kernel, and the modifying commands
 * reach it directly (`fillet`/`chamfer` on a created cylinder's seam would otherwise kill the
 * session, not fail one feature).
 *
 * Only a genuinely doubled face counts: an unreadable adjacency (a mock, an open shell) is left
 * to the kernel rather than refused on a guess.
 */
export function seamError(shape: IShape, edges: readonly number[], operation: string): string | undefined {
    const all = shape.findSubShapes(ShapeTypes.edge) as IEdge[];
    for (const index of edges) {
        const edge = all[index];
        if (edge === undefined) continue;
        try {
            const faces = edge.findAncestor(ShapeTypes.face, shape) as IFace[];
            if (faces.length >= 2 && faces.every((face) => face.isSame(faces[0]))) {
                return `A ${operation} needs a dihedral to sit in: edge ${index} has the same face on both sides`;
            }
        } catch {
            // Unreadable adjacency — leave it to the kernel.
        }
    }
    return undefined;
}

/**
 * Guards the variable-radius fillet call: one (R1, R2) pair per edge, every radius positive.
 * The kernel is compiled with exception catching disabled, so these are refused here rather
 * than left to raise.
 */
export function validateVariableRadii(
    edges: readonly number[],
    radii: readonly number[],
): string | undefined {
    if (edges.length === 0) return "The edges is empty.";
    if (radii.length !== edges.length * 2) return "The radii must be one (start, end) pair per edge.";
    if (radii.some((r) => r < Precision.Distance)) return "The radius is too small.";
    return undefined;
}

/**
 * Guards the two-distance chamfer call: both distances positive and one reference face per
 * edge. The kernel is compiled with exception catching disabled, so these are refused here
 * rather than left to raise.
 */
export function validateTwoDistChamfer(
    edges: readonly number[],
    d1: number,
    d2: number,
    faces: readonly number[],
): string | undefined {
    if (d1 < Precision.Distance || d2 < Precision.Distance) return "The distance is too small.";
    if (edges.length === 0) return "The edges is empty.";
    if (faces.length !== edges.length) return "The faces must match the edges one-to-one.";
    return undefined;
}

/**
 * The loft sections as the kernel takes them: a bare edge is wrapped in its own wire. The
 * wrappers are handed back alongside the sections instead of being written into the caller's
 * array — that array is the caller's own state (the loft command keeps its section list and
 * compares fresh picks against it — see `isDuplicate`), and the wrappers are this call's to
 * free once the kernel has read them.
 */
export function wireUpSections(
    factory: ShapeFactory,
    sections: readonly (IVertex | IEdge | IWire)[],
): Result<{ shapes: (IVertex | IEdge | IWire)[]; owned: IWire[] }> {
    const owned: IWire[] = [];
    const shapes: (IVertex | IEdge | IWire)[] = [];
    for (const section of sections) {
        if (section.shapeType !== ShapeTypes.edge) {
            shapes.push(section);
            continue;
        }
        const wire = factory.wire([section as IEdge]);
        if (wire.isOk) {
            owned.push(wire.value);
            shapes.push(wire.value);
            continue;
        }
        // The wrappers made so far are already this call's to free, error or not.
        for (const wrapped of owned) {
            wrapped.dispose();
        }
        return Result.err(wire.error);
    }
    return Result.ok({ shapes, owned });
}

/** Reserve every wire after the first whose winding disagrees with it (face/faceFromSurface). */
export function orientWires(wires: IWire[]): void {
    const normal = GeometryUtils.normal(wires[0]);
    for (let i = 1; i < wires.length; i++) {
        if (GeometryUtils.isCCW(normal, wires[i])) {
            wires[i].reserve();
        }
    }
}

/** The faces and per-face source edge ids a `facesFromEdges` kernel result carries. */
export function facesFromEdgesResult(
    result: RegionsResult,
): Result<{ faces: IFace[]; sources: number[][] }, string> {
    let res: Result<{ faces: IFace[]; sources: number[][] }, string>;
    if (!result.isOk) {
        res = Result.err(result.error);
    } else {
        const faces: IFace[] = [];
        for (let i = 0; i < result.faces.length; i++) {
            faces.push(OccShape.wrap(result.faces[i]) as IFace);
        }
        // sourceIds is flattened: region k owns sourceIds[sum(counts<k) .. +counts[k]].
        const counts = toIntArray(result.sourceCounts);
        const ids = toIntArray(result.sourceIds);
        const sources: number[][] = [];
        let offset = 0;
        for (const count of counts) {
            sources.push(ids.slice(offset, offset + count));
            offset += count;
        }
        res = Result.ok({ faces, sources });
    }
    result.delete();
    return res;
}

/** The draft refusal for empty faces or a zero pull direction, or undefined when both pass. */
export function validateDraft(faces: IFace[], pullDirection: XYZLike): string | undefined {
    if (faces.length === 0) {
        return "The faces are empty.";
    }
    if (pullDirection.x === 0 && pullDirection.y === 0 && pullDirection.z === 0) {
        // `gp_Dir` raises on a null vector, and a raise aborts the whole module.
        return "The pull direction is zero.";
    }
    return undefined;
}

/**
 * Offset Face: the kernel's per-face offset, with its failure CLASSIFIED rather than only
 * worded (see `OffsetFaceProblem`) — which is why this does not go through
 * `convertTrackedShapeResult`, whose error is a bare string.
 */
export function offsetFacesTrackedResult(
    shape: IShape,
    faces: IFace[],
    distance: number,
    rounds: IFace[] = [],
    requireRounds = false,
): Result<TrackedShape, OffsetFaceProblem> {
    // The feature checks both before calling; guarded here so the kernel is never asked to
    // move faces that are not there, or by nothing.
    if (faces.length === 0 || distance === 0) {
        return Result.err({ status: 0, maxDistance: 0 });
    }
    let result: TrackedShapeResult;
    try {
        result = wasm.ShapeFactory.offsetFacesTracked(
            ensureOccShape(shape)[0],
            ensureOccShape(faces),
            distance,
            ensureOccShape(rounds),
            requireRounds,
        );
    } catch {
        return Result.err({ status: 5, maxDistance: 0 });
    }

    let res: Result<TrackedShape, OffsetFaceProblem>;
    if (!result.isOk) {
        res = Result.err(offsetProblemOf(result));
    } else {
        res = Result.ok(trackedShapeOf(result));
    }

    result.delete();
    return res;
}

/** The Gordon refusal for too few/non-edge inputs or a non-positive tolerance, if any. */
export function validateGordon(profiles: IEdge[], guides: IEdge[], tolerance: number): string | undefined {
    if (profiles.length < 2 || guides.length < 2) {
        return "Failed to create Gordon surface: at least 2 profile edges and 2 guide edges are required";
    }
    if (
        profiles.some((edge) => edge.shapeType !== ShapeTypes.edge) ||
        guides.some((edge) => edge.shapeType !== ShapeTypes.edge)
    ) {
        return "Gordon surface inputs must be edges.";
    }
    if (!(tolerance > 0)) {
        return "The tolerance must be positive.";
    }
    return undefined;
}
