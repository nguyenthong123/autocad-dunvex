// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    BoundingBox,
    type EdgeMeshData,
    gc,
    Id,
    type IShape,
    type IShapeMeshData,
    isDisposable,
    Logger,
    type Matrix4,
    type Orientation,
    type OrientedBoundingBox,
    Plane,
    type Serialized,
    type SerializedData,
    type ShapeType,
    serializable,
    VisualConfig,
    type XYZLike,
} from "@chili3d/core";
import type {
    TopoDS_Compound,
    TopoDS_CompSolid,
    TopoDS_Edge,
    TopoDS_Face,
    TopoDS_Shape,
    TopoDS_Shell,
    TopoDS_Solid,
    TopoDS_Vertex,
    TopoDS_Wire,
} from "../lib/chili-wasm";
import {
    convertFromMatrix,
    convertToMatrix,
    getOrientation,
    getShapeEnum,
    getShapeType,
    toDir,
    toPnt,
} from "./helper";
import { own, release } from "./ownedHandles";

export interface OccShapeOptions {
    shape: TopoDS_Shape;
    id?: string;
}

export function occShapeSerialize(target: OccShape): SerializedData {
    return {
        shape: wasm.Converter.convertToBrep(target.shape),
        id: target.id,
    };
}

export function occShapeDeserialize(properties: Serialized) {
    return OccShape.wrap(
        wasm.Converter.convertFromBrep(properties["shape"] as string),
        properties["id"],
    ) as OccShape;
}

/**
 * Rebuild `shape` through an affine matrix `gp_Trsf` cannot carry (a non-uniform scale, a
 * shear): OCCT's GTransform rebuilds the geometry, turning a circle into its ellipse. The
 * matrix is column-major, so a row of the affine map is every fourth entry.
 */
function transformGeneral(shape: TopoDS_Shape, matrix: Matrix4): TopoDS_Shape {
    const m = matrix.toArray();
    // one row of the 3×4 affine map per line: x, y, z, translation
    const rows = [m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14]] as const;
    const result = wasm.Shape.transformedGeneral(shape, ...rows);
    if (result.isNull()) {
        throw new Error("Shape transform: the affine matrix produced no shape (singular?)");
    }
    return result;
}

/**
 * The concrete shape classes `OccShape.wrap` and the `mesh` getter construct. They live in
 * `shapePrimitives`/`shapeCompounds`/`shapeMesher`, which extend `OccShape`, so this module
 * cannot import them without a load-order cycle (`extends` would read an uninitialised
 * binding). The `./shape` facade registers them once, after every class is defined; the
 * registry is internal and is not re-exported through the facade.
 */
export interface OccShapeConstructors {
    vertex: new (options: { shape: TopoDS_Vertex; id?: string }) => IShape;
    edge: new (options: { shape: TopoDS_Edge; id?: string }) => IShape;
    wire: new (options: { shape: TopoDS_Wire; id?: string }) => IShape;
    face: new (options: { shape: TopoDS_Face; id?: string }) => IShape;
    shell: new (options: { shape: TopoDS_Shell; id?: string }) => IShape;
    solid: new (options: { shape: TopoDS_Solid; id?: string }) => IShape;
    compSolid: new (options: { shape: TopoDS_CompSolid; id?: string }) => IShape;
    compound: new (options: { shape: TopoDS_Compound; id?: string }) => IShape;
    mesher: new (shape: OccShape) => IShapeMeshData;
}

let registeredConstructors: OccShapeConstructors | undefined;

export function registerOccShapeConstructors(constructors: OccShapeConstructors): void {
    registeredConstructors = constructors;
}

function shapeConstructors(): OccShapeConstructors {
    if (!registeredConstructors) {
        throw new Error("OccShape constructors are not registered; import shapes through ./shape.");
    }
    return registeredConstructors;
}

@serializable({
    deserialize: occShapeDeserialize,
    serialize: occShapeSerialize,
})
export class OccShape implements IShape {
    private _boundingBox: BoundingBox | undefined;
    private _orientedBoundingBox: OrientedBoundingBox | undefined;

    readonly shapeType: ShapeType;
    protected _mesh: IShapeMeshData | undefined;
    get mesh(): IShapeMeshData {
        this._mesh ??= new (shapeConstructors().mesher)(this);
        return this._mesh;
    }

    protected _shape: TopoDS_Shape;
    get shape(): TopoDS_Shape {
        return this._shape;
    }

    readonly id: string;

    get matrix(): Matrix4 {
        return gc((c) => {
            return convertToMatrix(c(c(this.shape.getLocation()).transformation()));
        });
    }

    set matrix(matrix: Matrix4) {
        gc((c) => {
            const location = c(new wasm.TopLoc_Location(c(convertFromMatrix(matrix))));
            this._shape.setLocation(location, false);

            if (this._boundingBox) {
                this._boundingBox = BoundingBox.transformed(this._boundingBox, matrix);
            }
            if (this._orientedBoundingBox) {
                this._orientedBoundingBox = {
                    center: {
                        location: matrix.ofPoint(this._orientedBoundingBox.center.location),
                        xDirection: matrix.ofVector(this._orientedBoundingBox.center.xDirection),
                        direction: matrix.ofVector(this._orientedBoundingBox.center.direction),
                    },
                    size: this._orientedBoundingBox.size,
                };
            }

            this.onTransformChanged();
        });
    }

    /** Whether `_shape` is this wrapper's to delete — false for a borrowed handle (see `own`). */
    private readonly _ownsShape: boolean;

    constructor(options: OccShapeOptions) {
        this.id = options.id ?? Id.generate();
        this._shape = options.shape;
        this._ownsShape = own(this, options.shape);
        this.shapeType = getShapeType(options.shape);
    }

    static wrap(shape: TopoDS_Shape, id?: string): IShape {
        switch (shape.shapeType()) {
            case wasm.TopAbs_ShapeEnum.TopAbs_COMPOUND:
                return new (shapeConstructors().compound)({ shape: wasm.TopoDS.compound(shape), id });
            case wasm.TopAbs_ShapeEnum.TopAbs_COMPSOLID:
                return new (shapeConstructors().compSolid)({ shape: wasm.TopoDS.compsolid(shape), id });
            case wasm.TopAbs_ShapeEnum.TopAbs_SOLID:
                return new (shapeConstructors().solid)({ shape: wasm.TopoDS.solid(shape), id });
            case wasm.TopAbs_ShapeEnum.TopAbs_SHELL:
                return new (shapeConstructors().shell)({ shape: wasm.TopoDS.shell(shape), id });
            case wasm.TopAbs_ShapeEnum.TopAbs_FACE:
                return new (shapeConstructors().face)({ shape: wasm.TopoDS.face(shape), id });
            case wasm.TopAbs_ShapeEnum.TopAbs_WIRE:
                return new (shapeConstructors().wire)({ shape: wasm.TopoDS.wire(shape), id });
            case wasm.TopAbs_ShapeEnum.TopAbs_EDGE:
                return new (shapeConstructors().edge)({ shape: wasm.TopoDS.edge(shape), id });
            case wasm.TopAbs_ShapeEnum.TopAbs_VERTEX:
                return new (shapeConstructors().vertex)({ shape: wasm.TopoDS.vertex(shape), id });
            default:
                return new OccShape({ shape, id });
        }
    }

    /**
     * Every kind the kernel has a class for overrides this with its own reading (see
     * `IShape.containsPoint`). What is left here is the wrapper for a shape kind without one: it
     * encloses no point, and saying so is better than leaving the member undefined on it.
     */
    containsPoint(_point: XYZLike, _containsBoundary = true, _tolerance = 0.001): boolean {
        return false;
    }

    boundingBox(): BoundingBox {
        if (!this._boundingBox) {
            const points =
                this.mesh.faces?.position ?? this.mesh.edges?.position ?? this.mesh.vertexs?.position ?? [];
            if (points.length > 0) {
                this._boundingBox = BoundingBox.fromNumbers(points);
            } else {
                this._boundingBox = wasm.Shape.boundingBox(this.shape, this._mesh !== undefined);
            }
        }
        return this._boundingBox;
    }

    orientedBoundingBox(): OrientedBoundingBox {
        if (!this._orientedBoundingBox) {
            this._orientedBoundingBox = wasm.Shape.orientedBoundingBox(this.shape, this._mesh !== undefined);
        }
        return this._orientedBoundingBox;
    }

    transformed(matrix: Matrix4): IShape {
        return gc((c) => {
            // A non-similarity matrix cannot be a location; rebuild the geometry instead.
            if (!matrix.isSimilarity()) {
                return OccShape.wrap(transformGeneral(this._shape, matrix));
            }
            const location = c(new wasm.TopLoc_Location(c(convertFromMatrix(matrix))));
            const shape = this._shape.located(location, false); // TODO: check if this is correct
            return OccShape.wrap(shape);
        });
    }

    transformedMul(matrix: Matrix4): IShape {
        return gc((c) => {
            if (!matrix.isSimilarity()) {
                return OccShape.wrap(transformGeneral(this._shape, matrix));
            }
            return OccShape.wrap(wasm.Shape.transformed(this._shape, c(convertFromMatrix(matrix))));
        });
    }

    protected onTransformChanged(): void {
        if (this._mesh) {
            Logger.warn("Shape matrix changed, mesh will be recreated");
            this._mesh = undefined;
        }
    }

    edgesMeshPosition(): EdgeMeshData {
        const occMesher = new wasm.Mesher(this.shape, 0.005, true);
        const position = occMesher.edgesMeshPosition();
        occMesher.delete();
        return {
            lineType: "solid",
            position: new Float32Array(position),
            range: [],
            color: VisualConfig.defaultEdgeColor,
        };
    }

    extremaDistance(other: IShape): number {
        if (other instanceof OccShape) {
            return wasm.Shape.extremaDistance(this.shape, other.shape);
        }
        throw new Error("Invalid shape type");
    }

    clone(): IShape {
        return OccShape.wrap(wasm.Shape.clone(this._shape));
    }

    isClosed(): boolean {
        return wasm.Shape.isClosed(this.shape);
    }

    isNull(): boolean {
        return this.shape.isNull();
    }

    isEqual(other: IShape): boolean {
        if (other instanceof OccShape) {
            return this.shape.isEqual(other.shape);
        }
        return false;
    }

    isSame(other: IShape): boolean {
        if (other instanceof OccShape) {
            return this.shape.isSame(other.shape);
        }
        return false;
    }

    isPartner(other: IShape): boolean {
        if (other instanceof OccShape) {
            return this.shape.isPartner(other.shape);
        }
        return false;
    }

    orientation(): Orientation {
        return getOrientation(this.shape);
    }

    findAncestor(ancestorType: ShapeType, fromShape: IShape): IShape[] {
        if (fromShape instanceof OccShape) {
            return wasm.Shape.findAncestor(fromShape.shape, this.shape, getShapeEnum(ancestorType)).map((x) =>
                OccShape.wrap(x),
            );
        }
        return [];
    }

    findSubShapes(subshapeType: ShapeType): IShape[] {
        return wasm.Shape.findSubShapes(this.shape, getShapeEnum(subshapeType)).map((x) => OccShape.wrap(x));
    }

    directSubShapes(): IShape[] {
        let subShape = wasm.Shape.getDirectSubShapes(this.shape);
        if (subShape.length === 1 && subShape[0].shapeType() === this.shape.shapeType()) {
            subShape = wasm.Shape.getDirectSubShapes(subShape[0]);
        }
        return subShape.map((x) => OccShape.wrap(x));
    }

    volume(): number {
        return wasm.Shape.volume(this.shape);
    }

    section(shape: IShape | Plane): IShape {
        if (shape instanceof OccShape) {
            const section = wasm.Shape.sectionSS(this.shape, shape.shape);
            return OccShape.wrap(section);
        }
        if (shape instanceof Plane) {
            const section = wasm.Shape.sectionSP(this.shape, {
                location: shape.origin,
                direction: shape.normal,
                xDirection: shape.xvec,
            });
            return OccShape.wrap(section);
        }

        throw new Error("Unsupported type");
    }

    fixShape(tolerance: number): IShape {
        return OccShape.wrap(wasm.ShapeFactory.fixShape(this.shape, tolerance).shape);
    }

    fixSmallFace(tolerance: number): IShape {
        return OccShape.wrap(wasm.ShapeFactory.fixSmallFace(this.shape, tolerance).shape);
    }

    fixSolid(tolerance: number): IShape {
        return OccShape.wrap(wasm.ShapeFactory.fixSolid(this.shape, tolerance).shape);
    }

    split(shapes: IShape[], tolerance: number = 1e-5): IShape {
        const occShapes = shapes.map((x) => {
            if (x instanceof OccShape) {
                return x.shape;
            }
            throw new Error("Unsupported type");
        });
        return OccShape.wrap(wasm.Shape.splitShapes([this.shape], occShapes, tolerance));
    }

    reserve(): void {
        this.shape.reverse();
    }

    setTolerance(tolerance: number): void {
        wasm.Shape.setTolerance(this.shape, tolerance);
    }

    hlr(position: XYZLike, direction: XYZLike, xDir: XYZLike): IShape {
        return gc((c) => {
            const shape = wasm.Shape.hlr(this.shape, c(toPnt(position)), c(toDir(direction)), c(toDir(xDir)));
            return OccShape.wrap(shape);
        });
    }

    shellSewing(tolerance: number) {
        return OccShape.wrap(wasm.Shape.shellSewing(this.shape, tolerance));
    }

    checkShape(): boolean {
        return wasm.Shape.check(this.shape);
    }

    checkFaces(): { index: number; isValid: boolean; status: string[] }[] {
        const vec = wasm.Shape.checkFaces(this.shape);
        const results: { index: number; isValid: boolean; status: string[] }[] = [];
        for (let i = 0; i < vec.size(); i++) {
            const item = vec.get(i);
            if (!item) continue;
            results.push({
                index: item.index,
                isValid: item.isValid,
                status: item.status ? (item.status as string).split(", ") : [],
            });
        }
        return results;
    }

    #isDisposed = false;
    readonly dispose = () => {
        if (!this.#isDisposed) {
            this.#isDisposed = true;
            this.disposeInternal();
        }
    };

    protected disposeInternal(): void {
        const shape = this._shape;
        if (this._ownsShape) {
            release(shape);
            shape.nullify();
            shape.delete();
        }
        this._shape = null as any;

        if (this._mesh && isDisposable(this._mesh)) {
            this._mesh.dispose();
            this._mesh = null as any;
        }
    }
}
