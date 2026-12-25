// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type ICompound,
    type ICompoundSolid,
    type IShape,
    type IShapeMeshData,
    type IShell,
    type ISolid,
    type ISubEdgeShape,
    type ISubFaceShape,
    type ISubVertexShape,
    MeshUtils,
    ShapeTypes,
    serializable,
    type XYZLike,
} from "@chili3d/core";
import type {
    TopoDS_Compound,
    TopoDS_CompSolid,
    TopoDS_Edge,
    TopoDS_Face,
    TopoDS_Shell,
    TopoDS_Solid,
    TopoDS_Vertex,
} from "../lib/chili-wasm";
import { OccShape, occShapeDeserialize, occShapeSerialize } from "./shapeBase";
import { OccEdge, OccFace, OccVertex } from "./shapePrimitives";

export interface OccShellOptions {
    shape: TopoDS_Shell;
    id?: string;
}

@serializable({
    deserialize: occShapeDeserialize,
    serialize: occShapeSerialize,
})
export class OccShell extends OccShape implements IShell {
    constructor(options: OccShellOptions) {
        super(options);
    }

    override containsPoint(point: XYZLike, containsBoundary = true, tolerance = 0.001): boolean {
        // A shell is the faces it is sewn from and encloses nothing itself, so a point counts only
        // when it lands on one of them — an edge of a face included, since that edge is on the shell.
        return (
            containsBoundary &&
            this.findSubShapes(ShapeTypes.face).some((face) => face.containsPoint(point, true, tolerance))
        );
    }
}

export interface OccSolidOptions {
    shape: TopoDS_Solid;
    id?: string;
}

@serializable({
    deserialize: occShapeDeserialize,
    serialize: occShapeSerialize,
})
export class OccSolid extends OccShape implements ISolid {
    readonly solid: TopoDS_Solid;

    constructor(options: OccSolidOptions) {
        super(options);
        this.solid = options.shape;
    }

    override containsPoint(point: XYZLike, containsBoundary = true, tolerance = 0.001): boolean {
        return wasm.Solid.containsPoint(this.solid, point, containsBoundary, tolerance);
    }
}

export interface OccCompSolidOptions {
    shape: TopoDS_CompSolid;
    id?: string;
}

@serializable({
    deserialize: occShapeDeserialize,
    serialize: occShapeSerialize,
})
export class OccCompSolid extends OccShape implements ICompoundSolid {
    constructor(options: OccCompSolidOptions) {
        super(options);
    }

    override containsPoint(point: XYZLike, containsBoundary = true, tolerance = 0.001): boolean {
        // The classifier reads a compound as the region its solids enclose: a point inside any of
        // them is inside, and one inside none is outside — the reading `IShape.containsPoint` gives
        // a whole part (packages/wasm/test/shape.test.ts pins it over two disjoint boxes).
        return wasm.Solid.containsPoint(this.shape, point, containsBoundary, tolerance);
    }
}

export interface OccCompoundOptions {
    shape: TopoDS_Compound;
    id?: string;
}

@serializable({
    deserialize: occShapeDeserialize,
    serialize: occShapeSerialize,
})
export class OccCompound extends OccShape implements ICompound {
    constructor(options: OccCompoundOptions) {
        super(options);
    }

    override containsPoint(point: XYZLike, containsBoundary = true, tolerance = 0.001): boolean {
        // See `OccCompound.containsPoint`: a compound solid answers through the solids it holds.
        return wasm.Solid.containsPoint(this.shape, point, containsBoundary, tolerance);
    }
}

export interface OccSubVertexShapeOptions {
    parent: IShape;
    shape: TopoDS_Vertex;
    index: number;
    id?: string;
}

export class OccSubVertexShape extends OccVertex implements ISubVertexShape {
    override get mesh(): IShapeMeshData {
        this._mesh ??= {
            faces: undefined,
            vertexs: {
                position: new Float32Array(
                    this.parent.mesh.vertexs!.position.subarray(this.index * 3, (this.index + 1) * 3),
                ),
                size: this.parent.mesh.vertexs?.size ?? 1,
                range: [],
            },
            edges: undefined,
        };
        return this._mesh;
    }

    readonly parent: IShape;
    readonly index: number;

    constructor(options: OccSubVertexShapeOptions) {
        super(options);
        this.parent = options.parent;
        this.index = options.index;
    }
}

export interface OccSubEdgeShapeOptions {
    parent: IShape;
    shape: TopoDS_Edge;
    index: number;
    id?: string;
}

export class OccSubEdgeShape extends OccEdge implements ISubEdgeShape {
    override get mesh(): IShapeMeshData {
        this._mesh ??= {
            faces: undefined,
            vertexs: undefined,
            edges: {
                position: MeshUtils.subEdge(this.parent.mesh.edges!, this.index)!,
                lineType: this.parent.mesh.edges!.lineType,
                range: [],
            },
        };
        return this._mesh;
    }

    readonly parent: IShape;
    readonly index: number;

    constructor(options: OccSubEdgeShapeOptions) {
        super(options);
        this.parent = options.parent;
        this.index = options.index;
    }
}

export interface OccSubFaceShapeOptions {
    parent: IShape;
    shape: TopoDS_Face;
    index: number;
    id?: string;
}

export class OccSubFaceShape extends OccFace implements ISubFaceShape {
    override get mesh(): IShapeMeshData {
        this._mesh ??= {
            faces: MeshUtils.subFace(this.parent.mesh.faces!, this.index),
            vertexs: undefined,
            edges: undefined,
        };
        return this._mesh;
    }

    readonly parent: IShape;
    readonly index: number;

    constructor(options: OccSubFaceShapeOptions) {
        super(options);
        this.parent = options.parent;
        this.index = options.index;
    }
}
