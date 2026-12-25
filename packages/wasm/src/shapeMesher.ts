// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type EdgeMeshData,
    type FaceMeshData,
    gc,
    type IDisposable,
    type IShapeMeshData,
    type ShapeMeshRange,
    ShapeTypes,
    type VertexMeshData,
    VisualConfig,
} from "@chili3d/core";
import type { EdgeMeshData as OccEdgeMeshData, FaceMeshData as OccFaceMeshData } from "../lib/chili-wasm";
import type { OccShape } from "./shapeBase";
import { OccSubEdgeShape, OccSubFaceShape, OccSubVertexShape } from "./shapeCompounds";
import { OccVertex } from "./shapePrimitives";

export class Mesher implements IShapeMeshData, IDisposable {
    private _isMeshed = false;
    private _lines?: EdgeMeshData;
    private _faces?: FaceMeshData;
    private _points?: VertexMeshData;
    private _isVertexsBuilt = false;
    /** Vertex wrappers the point ranges borrow their handles from (see `buildVertexMesh`). */
    private _vertexShapes?: OccVertex[];

    get edges(): EdgeMeshData | undefined {
        if (this._lines === undefined) {
            this.mesh();
        }
        return this._lines;
    }
    set edges(value: EdgeMeshData | undefined) {
        this._lines = value;
    }

    get faces(): FaceMeshData | undefined {
        if (this._faces === undefined) {
            this.mesh();
        }
        return this._faces;
    }
    set faces(value: FaceMeshData | undefined) {
        this._faces = value;
    }

    get vertexs(): VertexMeshData | undefined {
        if (!this._isVertexsBuilt) {
            this._isVertexsBuilt = true;
            this._points = this.buildVertexMesh();
        }
        return this._points;
    }
    set vertexs(value: VertexMeshData | undefined) {
        this._isVertexsBuilt = true;
        this._points = value;
    }

    /**
     * The pickable points of the shape: every vertex, not just a lone one. The wrappers are
     * kept because the range shapes borrow their handles — let the wrapper go and the
     * finalizer frees the handle under the sub-shape (see ownedHandles.ts).
     */
    private buildVertexMesh(): VertexMeshData | undefined {
        if (this.shape instanceof OccVertex) {
            const point = this.shape.point();
            return {
                position: new Float32Array(point.toArray()),
                color: VisualConfig.defaultEdgeColor,
                range: [
                    {
                        start: 0,
                        count: 1,
                        shape: new OccSubVertexShape({
                            parent: this.shape,
                            shape: this.shape.shape,
                            index: 0,
                        }),
                    },
                ],
                size: 3,
            };
        }
        const vertices = this.shape.findSubShapes(ShapeTypes.vertex) as OccVertex[];
        if (vertices.length === 0) return undefined;
        this._vertexShapes = vertices;
        const position = new Float32Array(vertices.length * 3);
        const range: ShapeMeshRange[] = [];
        for (const [index, vertex] of vertices.entries()) {
            position.set(vertex.point().toArray(), index * 3);
            range.push({
                start: index,
                count: 1,
                shape: new OccSubVertexShape({
                    parent: this.shape,
                    shape: vertex.vertex,
                    index,
                }),
            });
        }
        return { position, color: VisualConfig.defaultEdgeColor, range, size: 3 };
    }

    constructor(private shape: OccShape) {}

    private mesh() {
        if (this._isMeshed) {
            return;
        }
        this._isMeshed = true;

        gc((c) => {
            const occMesher = c(new wasm.Mesher(this.shape.shape, 0.005, true));
            const meshData = c(occMesher.mesh());
            const faceMeshData = c(meshData.faceMeshData);
            const edgeMeshData = c(meshData.edgeMeshData);

            this._faces = this.parseFaceMeshData(faceMeshData);
            this._lines = this.parseEdgeMeshData(edgeMeshData);
        });
    }

    private parseFaceMeshData(faceMeshData: OccFaceMeshData): FaceMeshData {
        return {
            position: new Float32Array(faceMeshData.position),
            normal: new Float32Array(faceMeshData.normal),
            uv: new Float32Array(faceMeshData.uv),
            index: new Uint32Array(faceMeshData.index),
            range: this.getFaceRanges(faceMeshData),
            color: VisualConfig.defaultFaceColor,
            groups: [],
        };
    }

    private parseEdgeMeshData(edgeMeshData: OccEdgeMeshData): EdgeMeshData {
        return {
            lineType: "solid",
            position: new Float32Array(edgeMeshData.position),
            range: this.getEdgeRanges(edgeMeshData),
            color: VisualConfig.defaultEdgeColor,
        };
    }

    dispose(): void {
        this._faces?.range.forEach((g) => g.shape.dispose());
        this._lines?.range.forEach((g) => g.shape.dispose());
        // The point ranges only borrow their handles (see `buildVertexMesh`), so the
        // wrappers go last — they are what actually frees the vertex handles.
        this._points?.range.forEach((g) => g.shape.dispose());
        this._vertexShapes?.forEach((vertex) => vertex.dispose());

        this.shape = null as any;
        this._faces = null as any;
        this._lines = null as any;
        this._points = null as any;
        this._vertexShapes = undefined;
        // A getter reached after dispose must answer null, not read the shape it nulled.
        this._isVertexsBuilt = true;
    }

    private getEdgeRanges(data: OccEdgeMeshData): ShapeMeshRange[] {
        const result: ShapeMeshRange[] = [];
        for (let i = 0; i < data.edges.length; i++) {
            result.push({
                start: data.group[2 * i],
                count: data.group[2 * i + 1],
                shape: new OccSubEdgeShape({
                    parent: this.shape,
                    shape: data.edges[i],
                    index: i,
                    id: `${this.shape.id}_e${i.toString().padStart(4, "0")}`,
                }),
            });
        }
        return result;
    }

    private getFaceRanges(data: OccFaceMeshData): ShapeMeshRange[] {
        const result: ShapeMeshRange[] = [];
        for (let i = 0; i < data.faces.length; i++) {
            result.push({
                start: data.group[2 * i],
                count: data.group[2 * i + 1],
                shape: new OccSubFaceShape({
                    parent: this.shape,
                    shape: data.faces[i],
                    index: i,
                    id: `${this.shape.id}_f${i.toString().padStart(4, "0")}`,
                }),
            });
        }
        return result;
    }
}
