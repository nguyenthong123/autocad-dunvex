// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type IDocument,
    type IEdge,
    type IFace,
    type IShape,
    type Matrix4,
    primaryAncestors,
    type Scope,
    ShapeTypes,
    type TrackedShape,
} from "@chili3d/core";
import type { EdgeRef } from "./edgeRef";
import {
    completeEdgeHistory,
    completeFaceHistory,
    verifiedEdgeAncestors,
    verifiedFaceAncestors,
} from "./historyCompletion";
import type { ProfileRef } from "./profileRef";
import type { VertexRef } from "./vertexRef";

/**
 * What a feature may ask of the body replaying it: its identity (to recognise a
 * self-reference, e.g. an extrude sourced on the host's own face) and its world
 * transform (boolean tools are mapped into the body's local space). Deliberately
 * narrower than `ShapeNode` so a caller driving a chain — the re-pick preview
 * evaluator, which is not a shape node — need only provide these two.
 */
export interface IShapeHost {
    readonly id: string;
    worldTransform(): Matrix4;
}

export interface FeatureContext {
    readonly document: IDocument;
    readonly host: IShapeHost;
    /** Output of the previous feature; undefined for the first (profile) feature. */
    readonly input?: IShape;
    /** The document's parameter table, resolved for this rebuild. */
    readonly scope: Scope;
    /**
     * Set by the body so handlers can report stable sub-shape ids via the kernel's
     * shape history. `inputFaceIds`/`inputEdgeIds` are the ids of `input`'s faces and
     * edges (findSubShapes order, empty for profile features); a handler on the tracked
     * path fills the output arrays — left empty when tracking is unavailable.
     */
    readonly tracking?: ShapeTracking;
}

/**
 * Inputs a feature could not re-resolve this run. A feature with several picks (an
 * extrude's regions, a boolean's tools) builds from the ones it still has and reports
 * the rest here instead of failing whole — the row then says which picks are gone and
 * keeps the slot open for a re-pick, rather than dropping the user's choice.
 */
export interface UnresolvedInputs {
    /** The feature's field the lost inputs belong to (e.g. `profiles`, `toolIds`). */
    readonly key: string;
    /** Positions within that field's list, ascending. */
    readonly refIndexes: readonly number[];
}

/** Freshly matched anchors of an extrude's end-condition targets, for write-back. */
export interface ResolvedEndTargets {
    readonly endFace?: ProfileRef;
    readonly endVertex?: VertexRef;
}

export interface ShapeTracking {
    readonly inputFaceIds: readonly (string | undefined)[];
    outputFaceIds: (string | undefined)[];
    readonly inputEdgeIds: readonly (string | undefined)[];
    outputEdgeIds: (string | undefined)[];
    /**
     * Set by a profile-matching handler to the fingerprints of the faces it actually
     * matched this run; the body writes them back into the feature (re-anchoring) so
     * the next edit measures drift from the latest match, not the original pick.
     */
    resolvedProfiles?: ProfileRef[];
    /**
     * Set by an edge-matching handler to the per-ref anchors it actually matched
     * this run (`matchEdgesAnchored`, or a re-capture from the matched edge on the
     * untracked path): fillet/chamfer edges and revolve's axis edge. The body writes
     * them back into the feature, same re-anchoring contract as `resolvedProfiles`.
     */
    /**
     * POSITIONAL, one slot per stored ref — and a slot MAY be a hole, because `pattern`'s own
     * anchors are: a direction whose line could not be re-matched keeps its place empty (the ref is
     * kept, and the panel is told through `unresolved`) so its neighbour does not shift. A handler
     * writing a matcher's anchors (`matchEdgesAnchored`) has none to leave — that one fails the
     * whole match instead — so a reader that knows which it holds may index freely.
     */
    resolvedEdges?: (EdgeRef | undefined)[];
    /**
     * Set by a handler holding an extrude's end-condition targets to the anchors it
     * actually matched this run — the same re-anchoring contract as the profile/edge
     * channels, kept separate because those channels are already positional lists of
     * the feature's OWN profiles and edges.
     */
    resolvedTargets?: ResolvedEndTargets;
    /**
     * Picked inputs that no longer resolve this run (see `UnresolvedInputs`). Set by a
     * handler that built from the surviving picks; left undefined when everything
     * resolved, which is the normal case and the only one with no cost.
     */
    unresolved?: UnresolvedInputs;
}

/**
 * Maps kernel sub-shape history to stable ids: a sub-shape derived from an input sub-shape
 * keeps that id, and a sub-shape nothing can name gets NO id.
 *
 * **Why there is no fallback name.** The only name left for an unattributed sub-shape would
 * be its position in the output enumeration ("the n-th output of feature F") — and a rebuilt
 * body is free to re-enumerate, which hands that name to a NEIGHBOUR, silently. Every sweep
 * instead attributes what it can by content (`attributeSweepEdges` in profileSeeds.ts,
 * `attributeCornerEdges` in edgeCorner.ts); what is left is left id-less, and the matching
 * layer resolves it geometrically, failing loudly when the geometry is ambiguous rather than
 * trusting a name that may have drifted.
 *
 * **Documents that stored a positional id** (`f1@7`, from before this) simply stop matching:
 * the reference falls back to its geometric fingerprint, and the first successful rebuild
 * re-anchors it with a real id (`refreshAnchoredRefs`). No migration step, and none is needed
 * for the common case.
 */
export function trackedIds(
    inputIds: readonly (string | undefined)[],
    map: readonly number[],
): (string | undefined)[] {
    return map.map((inputIndex) =>
        inputIndex >= 0 && inputIndex < inputIds.length ? inputIds[inputIndex] : undefined,
    );
}

/**
 * Face ids for sweeps (prism/revol): face-history hits keep the input face id; a side
 * face generated from a profile edge takes that edge's seed — stable across rebuilds
 * even when the kernel re-enumerates faces (a mirrored profile flips the side-face
 * order); anything else gets no id, for the reason `trackedIds` gives.
 */
export function trackedFaceIds(
    inputFaceIds: readonly (string | undefined)[],
    inputEdgeIds: readonly (string | undefined)[],
    faceMap: readonly number[],
    faceEdgeMap?: readonly number[],
): (string | undefined)[] {
    return faceMap.map((inputIndex, outputIndex) => {
        if (inputIndex >= 0 && inputIndex < inputFaceIds.length) return inputFaceIds[inputIndex];
        const edgeIndex = faceEdgeMap?.[outputIndex] ?? -1;
        if (edgeIndex >= 0 && edgeIndex < inputEdgeIds.length) return inputEdgeIds[edgeIndex];
        return undefined;
    });
}

/** The completed maps of `completeTrackedHistory`, plus the enumerated output sub-shapes for reuse. */
export interface CompletedTrackedHistory {
    readonly edgeMap: number[];
    readonly faceMap: number[];
    /** `result.shape`'s sub-shapes in findSubShapes order — reused by callers for seed generation. */
    readonly outputEdges: IEdge[];
    readonly outputFaces: IFace[];
    /** The enumerated input edges, in the order the kernel's history indexes refer to. */
    readonly inputEdges: readonly IEdge[];
    readonly inputFaces: readonly IFace[];
}

/**
 * Geometry-identical completion of BOTH sub-shape kinds of a tracked kernel
 * history (`completeEdgeHistory`/`completeFaceHistory`): recovers the unchanged
 * sub-shapes a sparse kernel history missed, so they keep the input's stable id
 * instead of being left unnamed. Kernel geometry is read eagerly — call
 * before disposing any input shape.
 *
 * ORDERING CONTRACT (load-bearing): the kernel's history input enumerates the
 * MAIN shape's sub-shapes first, then each tool's in order, and the map indexes
 * point into that enumeration. Pass `inputs` in that same order — the consumers
 * of the completed maps (`mapOperationIds`' main/tool boundary, `mapFusedIds`,
 * `mapBooleanIds`) all interpret the indexes against it.
 *
 * `options.inputEdges`/`options.inputFaces` hand over sub-shape lists the caller already
 * enumerated (the sweep sites keep the profile's edges for seed generation), skipping the repeat
 * `findSubShapes`; the returned output lists are the enumerated result sub-shapes, for the same
 * reuse.
 *
 * The verified merge channel is NOT part of the result — a caller that wants it asks for it with
 * `trackedAncestors`, because the kernel reports pairs for every tracked op while only the merge
 * mappers read them, and verifying is the expensive half (see `trackedAncestors`).
 */
export function completeTrackedHistory(
    inputs: readonly IShape[],
    result: TrackedShape,
    enumerated?: {
        readonly inputEdges?: readonly IEdge[];
        readonly inputFaces?: readonly IFace[];
    },
): CompletedTrackedHistory {
    const inputEdges =
        enumerated?.inputEdges ?? inputs.flatMap((shape) => shape.findSubShapes(ShapeTypes.edge) as IEdge[]);
    const inputFaces =
        enumerated?.inputFaces ?? inputs.flatMap((shape) => shape.findSubShapes(ShapeTypes.face) as IFace[]);
    const outputEdges = result.shape.findSubShapes(ShapeTypes.edge) as IEdge[];
    const outputFaces = result.shape.findSubShapes(ShapeTypes.face) as IFace[];
    return {
        edgeMap: completeEdgeHistory(
            inputEdges,
            outputEdges,
            primaryAncestors(result.edgeAncestors, outputEdges.length),
        ),
        faceMap: completeFaceHistory(
            inputFaces,
            outputFaces,
            primaryAncestors(result.faceAncestors, outputFaces.length),
        ),
        outputEdges,
        outputFaces,
        inputEdges,
        inputFaces,
    };
}

/**
 * The kernel's merge channel, verified: the `(output, input)` pairs with every one the geometry
 * contradicts dropped (see `verifiedEdgeAncestors`), for the merge mappers that consume them.
 *
 * Deliberately a separate call rather than a field of `completeTrackedHistory`: the kernel now
 * reports pairs for EVERY tracked op — booleans, prisms, revolves, corners alike — while only
 * `mapBooleanIds`/`mapFusedIds`/`mapOperationIds` read the channel, and verifying costs an
 * `edgeLiesOn` in each direction per pair (several kernel queries each). A sweep or a corner
 * would pay all of it for nothing.
 *
 * Reads kernel geometry, so call it while the sub-shapes `completed` enumerated are still alive.
 */
export function trackedAncestors(
    completed: CompletedTrackedHistory,
    result: TrackedShape,
): { readonly edgeAncestors?: number[]; readonly faceAncestors?: number[] } {
    return {
        edgeAncestors: verifiedEdgeAncestors(
            result.edgeAncestors,
            completed.outputEdges,
            completed.inputEdges,
        ),
        faceAncestors: verifiedFaceAncestors(
            result.faceAncestors,
            completed.outputFaces,
            completed.inputFaces,
        ),
    };
}
