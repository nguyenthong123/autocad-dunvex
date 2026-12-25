// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type Continuity,
    gc,
    type ICurve,
    type IEdge,
    type IFace,
    type IShape,
    type ISurface,
    type ITrimmedCurve,
    type IVertex,
    type IWire,
    isDisposable,
    type JoinType,
    Line,
    MathUtils,
    Result,
    ShapeTypes,
    serializable,
    type XYZ,
    type XYZLike,
} from "@chili3d/core";
import type { TopoDS_Edge, TopoDS_Face, TopoDS_Vertex, TopoDS_Wire } from "../lib/chili-wasm";
import { OccCurve, OccTrimmedCurve } from "./curve";
import { convertToContinuity, getJoinType, toDir, toXYZ } from "./helper";
import { OccShape, occShapeDeserialize, occShapeSerialize } from "./shapeBase";
import { OccSurface } from "./surface";

export interface OccVertexOptions {
    shape: TopoDS_Vertex;
    id?: string;
}

@serializable({
    deserialize: occShapeDeserialize,
    serialize: occShapeSerialize,
})
export class OccVertex extends OccShape implements IVertex {
    readonly vertex: TopoDS_Vertex;

    constructor(options: OccVertexOptions) {
        super(options);
        this.vertex = options.shape;
    }

    point(): XYZ {
        return toXYZ(wasm.Vertex.point(this.vertex));
    }

    override containsPoint(point: XYZLike, containsBoundary = true, tolerance = 0.001): boolean {
        // A vertex has no interior, so only the boundary reading can be true, and it is the point
        // itself: this is "is that where the vertex is".
        return containsBoundary && this.point().distanceTo(point) <= tolerance;
    }
}

export interface OccEdgeOptions {
    shape: TopoDS_Edge;
    id?: string;
}

@serializable({
    deserialize: occShapeDeserialize,
    serialize: occShapeSerialize,
})
export class OccEdge extends OccShape implements IEdge {
    private _edge: TopoDS_Edge;
    get edge(): TopoDS_Edge {
        return this._edge;
    }

    constructor(options: OccEdgeOptions) {
        super(options);
        this._edge = options.shape;
    }

    update(curve: ICurve): void {
        if (!(curve instanceof OccCurve)) {
            throw new Error("Invalid curve");
        }
        this._shape = wasm.Edge.fromCurve(curve.curve);
        this._mesh = undefined;
    }

    intersect(other: IEdge | Line): { parameter: number; point: XYZ }[] {
        return gc((c) => {
            let edge: TopoDS_Edge | undefined;
            if (other instanceof OccEdge) {
                edge = other.edge;
            }
            if (other instanceof Line) {
                const line = c(wasm.Curve.makeLine(other.point, other.direction));
                edge = c(wasm.Edge.fromCurve(line.get()));
            }
            if (edge === undefined) {
                throw new Error("Unsupported type");
            }
            return wasm.Edge.intersect(this.edge, edge).map((x) => ({
                parameter: x.parameter,
                point: toXYZ(x.point),
            }));
        });
    }

    length(): number {
        return wasm.Edge.curveLength(this.edge);
    }

    override containsPoint(point: XYZLike, containsBoundary = true, tolerance = 0.001): boolean {
        // An edge is its curve between two parameters, so the boundary reading is the point landing
        // on that stretch: `parameter` answers only within `tolerance` of the curve, and the window
        // is what keeps a point on the curve's continuation from counting as on the edge.
        if (!containsBoundary) return false;
        const parameter = this.curve.parameter(point, tolerance);
        return (
            parameter !== undefined && parameter >= this.firstParameter() && parameter <= this.lastParameter()
        );
    }

    firstParameter(): number {
        return wasm.Edge.firstParameter(this.edge);
    }

    lastParameter(): number {
        return wasm.Edge.lastParameter(this.edge);
    }

    pointAt(parameter: number): XYZ {
        return toXYZ(wasm.Edge.pointAt(this.edge, parameter));
    }

    startPoint(): XYZ {
        return toXYZ(wasm.Edge.startPoint(this.edge));
    }

    endPoint(): XYZ {
        return toXYZ(wasm.Edge.endPoint(this.edge));
    }

    ends(): [start: XYZ, end: XYZ] {
        const points = wasm.Edge.ends(this.edge);
        return [toXYZ(points[0]), toXYZ(points[1])];
    }

    private _curve: ITrimmedCurve | undefined;
    get curve(): ITrimmedCurve {
        this._curve ??= gc((c) => {
            const curve = c(wasm.Edge.curve(this.edge));
            return new OccTrimmedCurve(curve.get()!);
        });
        return this._curve as ITrimmedCurve;
    }

    protected override onTransformChanged(): void {
        super.onTransformChanged();
        if (this._curve) {
            this._curve.dispose();
            this._curve = undefined;
        }
    }

    offset(distance: number, dir: XYZ): Result<IEdge> {
        return gc((c) => {
            const occDir = c(toDir(dir));
            if (MathUtils.anyEqualZero(distance)) {
                return Result.err("Invalid distance");
            }
            const edge = wasm.Edge.offset(this.edge, occDir, distance);
            if (edge.isNull()) {
                return Result.err("Offset failed");
            }
            return Result.ok(OccShape.wrap(edge));
        });
    }

    trim(start: number, end: number): IEdge | undefined {
        const newEdge = wasm.Edge.trim(this.edge, start, end);
        // Edge::trim returns a null edge for an empty (within tolerance) parameter
        // window instead of raising — surface that as undefined rather than
        // wrapping a null shape, like OccCurve.trim does for a null handle.
        if (newEdge.isNull()) return undefined;
        return new OccEdge({ shape: newEdge });
    }

    hasContinuity(face1: IFace, face2: IFace): boolean {
        if (face1 instanceof OccFace && face2 instanceof OccFace) {
            return wasm.BrepHelps.hasContinue(this._edge, face1.face, face2.face);
        }
        throw new Error("Invalid face types");
    }

    continuity(face1: IFace, face2: IFace): Continuity {
        if (face1 instanceof OccFace && face2 instanceof OccFace) {
            return convertToContinuity(wasm.BrepHelps.continuity(this._edge, face1.face, face2.face));
        }
        throw new Error("Invalid face types");
    }

    protected override disposeInternal(): void {
        super.disposeInternal();
        if (this._curve && isDisposable(this._curve)) {
            this._curve.dispose();
            this._curve = null as any;
        }
    }
}

export interface OccWireOptions {
    shape: TopoDS_Wire;
    id?: string;
}

@serializable({
    deserialize: occShapeDeserialize,
    serialize: occShapeSerialize,
})
export class OccWire extends OccShape implements IWire {
    readonly wire: TopoDS_Wire;

    constructor(options: OccWireOptions) {
        super(options);
        this.wire = options.shape;
    }

    edgeLoop(): IEdge[] {
        return wasm.Wire.edgeLoop(this.wire).map((x) => OccShape.wrap(x)) as IEdge[];
    }

    override containsPoint(point: XYZLike, containsBoundary = true, tolerance = 0.001): boolean {
        // A wire is its edges, so a point counts only when it lands on one of them.
        return (
            containsBoundary &&
            this.findSubShapes(ShapeTypes.edge).some((edge) => edge.containsPoint(point, true, tolerance))
        );
    }

    toFace(): Result<IFace> {
        const face = wasm.Wire.makeFace(this.wire);
        if (face.isNull()) {
            return Result.err("To face failed");
        }
        return Result.ok(new OccFace({ shape: face }));
    }

    offset(distance: number, joinType: JoinType): Result<IShape> {
        if (MathUtils.anyEqualZero(distance)) {
            return Result.err("Invalid distance");
        }
        const offseted = wasm.Wire.offset(this.wire, distance, getJoinType(joinType));
        if (offseted.isNull()) {
            return Result.err("Offset failed");
        }
        return Result.ok(OccShape.wrap(offseted));
    }
}

export interface OccFaceOptions {
    shape: TopoDS_Face;
    id?: string;
}

@serializable({
    deserialize: occShapeDeserialize,
    serialize: occShapeSerialize,
})
export class OccFace extends OccShape implements IFace {
    readonly face: TopoDS_Face;

    constructor(options: OccFaceOptions) {
        super(options);
        this.face = options.shape;
    }

    area(): number {
        return wasm.Face.area(this.face);
    }

    normal(u: number, v: number): [point: XYZ, normal: XYZ] {
        return gc((c) => {
            const pnt = c(new wasm.gp_Pnt(0, 0, 0));
            const normal = c(new wasm.gp_Vec(0, 0, 0));
            wasm.Face.normal(this.shape, u, v, pnt, normal);
            return [toXYZ(pnt), toXYZ(normal)];
        });
    }

    intersectLine(point: XYZLike, direction: XYZLike, tolerance: number = 0.001): XYZ | undefined {
        const int = wasm.Face.intersectLine(this.face, point, direction, tolerance);
        if (!int) return undefined;

        return toXYZ(int);
    }
    outerWire(): IWire {
        const wire = wasm.Face.outerWire(this.face);
        if (wire.isNull()) {
            throw new Error("Face.outerWire: face has no outer wire");
        }
        return new OccWire({ shape: wire });
    }
    surface(): ISurface {
        return gc((c) => {
            const handleSurface = c(wasm.Face.surface(this.face));
            const surface = handleSurface.get();
            if (surface === null) {
                throw new Error("Face.surface: face has no geometric surface");
            }
            return OccSurface.wrap(surface);
        });
    }
    segmentsOfEdgeOnFace(edge: IEdge): undefined | { start: number; end: number } {
        if (edge instanceof OccEdge) {
            const domain = wasm.Face.curveOnSurface(this.face, edge.edge);
            if (MathUtils.allEqualZero(domain.start, domain.end)) {
                return undefined;
            }
            return domain;
        }
        return undefined;
    }
    override containsPoint(point: XYZLike, containsBoundary = true, tolerance = 0.001): boolean {
        // A face's own region, with its edges counting when the boundary is asked for — the kernel
        // classifies in the plane's uv space (see `Face::containsPoint`).
        return wasm.Face.containsPoint(this.face, point, containsBoundary, tolerance);
    }
}
