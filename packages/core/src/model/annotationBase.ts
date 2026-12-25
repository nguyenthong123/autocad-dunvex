// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { IDocument } from "../document";
import { Id, isPropertyChanged, type NodeRecord, PubSub, Result } from "../foundation";
import type { I18nKeys } from "../i18n";
import { type BoundingBox, XYZ, type XYZLike } from "../math";
import { serialize } from "../serialize";
import {
    type AngleTextPlacement,
    type AnnotationAssociation,
    associationNodeIds,
    type EdgeAnchor,
    getAnnotationAssociationResolver,
    type IAnnotationAssociationResolver,
    type LinearTextPlacement,
    type PointAnchor,
    type ResolvedAssociation,
} from "./annotationAssociation";
import type { AnnotationOptionsBase, AnnotationType } from "./annotationTypes";
import type { INode } from "./node";
import type { INodeWarning } from "./nodeWarning";
import { VisualNode } from "./visualNode";

/** The point properties a resolved association writes as one change. */
type DerivedPointKey =
    | "startPoint"
    | "endPoint"
    | "textPoint"
    | "centerPoint"
    | "planeNormal"
    | "position"
    | "leaderPoint";

/**
 * An annotation's points are its local geometry; placement happens through the
 * inherited `transform`, exactly like any other `VisualNode`. That lets an
 * annotation live inside a `Component` and be carried by the instance matrices.
 */
export abstract class Annotation extends VisualNode implements INodeWarning {
    @serialize()
    readonly annotationType: AnnotationType;
    @serialize()
    get color(): number {
        return this.getPrivateValue("color", 0xffff00);
    }
    set color(value: number) {
        this.setProperty("color", value);
    }

    /** Cached parse of `associationJson`; reset whenever the JSON changes. */
    private _associationCache?: AnnotationAssociation;
    private _associationRead = false;
    private _referenceLost = false;
    private readonly _watchedNodes = new Map<string, INode>();
    private _observingNodes = false;

    /**
     * The association as persisted JSON. A plain object cannot go through the serializer
     * (it refuses unregistered constructors), so the object graph travels as a string —
     * the same shape `SketchNode.planeRefJson` uses.
     */
    @serialize()
    get associationJson(): string | undefined {
        return this.getPrivateValue("associationJson", undefined);
    }
    set associationJson(value: string | undefined) {
        if (!this.setProperty("associationJson", value)) return;
        this._associationCache = undefined;
        this._associationRead = false;
        this.syncAssociationWatch();
    }

    /**
     * What this annotation measures on other nodes, or undefined for a free-standing one.
     * Setting it starts following the source nodes from the next rebuild on.
     */
    get association(): AnnotationAssociation | undefined {
        if (!this._associationRead) {
            this._associationRead = true;
            this._associationCache = parseAssociation(this.associationJson);
        }
        return this._associationCache;
    }
    set association(value: AnnotationAssociation | undefined) {
        this._associationCache = value;
        this._associationRead = true;
        this.associationJson = value === undefined ? undefined : JSON.stringify(value);
        if (value === undefined) this.setReferenceLost(false, true);
    }

    /** INodeWarning: a dangling association badges the model-tree row. */
    get warningCount(): number {
        return this._referenceLost ? 1 : 0;
    }

    /** INodeWarning: badge tooltip and the one-shot loss toast — `{0}` takes the count. */
    get warningTooltip(): I18nKeys {
        return "annotation.referenceLost{0}";
    }

    /**
     * Re-resolves the associated geometry on the sources' current shapes and lets the
     * subclass move its own points onto it. Returns false when there is nothing to
     * resolve, when a source or a sub-shape is gone, or when no resolver is installed.
     *
     * A failed resolve keeps the last points — the annotation stays where it last made
     * sense — and turns on the warning. Without a resolver (a build without the
     * parametric package) nothing is flagged: the annotation is simply static.
     */
    updateFromAssociation(silent = false): boolean {
        const document = this.document;
        if (!document) return false;
        this.syncAssociationWatch();

        const association = this.association;
        if (association === undefined) return false;
        const resolver = getAnnotationAssociationResolver();
        if (resolver === undefined) return false;

        const resolved = resolveAssociation(document, association, resolver);
        if (!resolved.isOk || !this.applyAssociation(association, resolved.value)) {
            this.setReferenceLost(true, silent);
            return false;
        }

        this.setReferenceLost(false, silent);
        return true;
    }

    /** Subclass: write the resolved world geometry into this annotation's own points. */
    protected applyAssociation(_association: AnnotationAssociation, _resolved: ResolvedAssociation): boolean {
        return false;
    }

    /** Runs derived writes without letting them enter the undo stack. */
    protected writeDerived(action: () => void): void {
        const history = this.document.history;
        const disabled = history.disabled;
        history.disabled = true;
        try {
            action();
        } finally {
            history.disabled = disabled;
        }
    }

    /**
     * Writes the points one resolve moves as a single change. The viewport rebuilds its
     * whole layout on every emitted property, so a circle resolve would otherwise cost
     * four rebuilds; the listeners only care that the points changed, not which one.
     */
    protected writeDerivedPoints(values: Partial<Record<DerivedPointKey, XYZ>>): void {
        const entries = Object.entries(values) as [DerivedPointKey, XYZ][];
        if (entries.length === 0) return;

        this.writeDerived(() => {
            for (const [key, value] of entries) {
                (this as unknown as { setPrivateValue(key: string, value: unknown): void }).setPrivateValue(
                    key,
                    value,
                );
            }
            this.emitPropertyChanged(entries[0][0] as keyof this, undefined as never);
        });
    }

    /**
     * Rewrites the node ids this annotation follows, for a command that replaces a body
     * with a successor (`retargetInstanceSources`). Returns true when an id changed; the
     * annotation re-resolves against the successor so its points are current.
     */
    remapAssociationNodes(mapping: ReadonlyMap<string, string>): boolean {
        const association = this.association;
        if (association === undefined || mapping.size === 0) return false;

        let changed = false;
        const remap = (id: string | undefined): string | undefined => {
            if (id === undefined) return undefined;
            const next = mapping.get(id);
            if (next === undefined || next === id) return id;
            changed = true;
            return next;
        };
        const remapAnchor = (anchor: PointAnchor): PointAnchor => ({
            ...anchor,
            nodeId: remap(anchor.nodeId),
        });

        let next: AnnotationAssociation;
        switch (association.kind) {
            case "circleEdge":
                next = { ...association, nodeId: remap(association.nodeId) ?? association.nodeId };
                break;
            case "point":
                next = { ...association, anchor: remapAnchor(association.anchor) };
                break;
            case "pointPair":
                next = {
                    ...association,
                    start: remapAnchor(association.start),
                    end: remapAnchor(association.end),
                };
                break;
            case "edgePair":
                next = {
                    ...association,
                    first: {
                        ...association.first,
                        nodeId: remap(association.first.nodeId) ?? association.first.nodeId,
                    },
                    second: {
                        ...association.second,
                        nodeId: remap(association.second.nodeId) ?? association.second.nodeId,
                    },
                };
                break;
        }

        if (!changed) return false;
        this.association = next;
        this.updateFromAssociation(true);
        return true;
    }

    /**
     * A copy is a new placement, not another measurement of the same geometry: arraying
     * or copying a bound annotation would otherwise have every copy resolve back onto
     * the source and overlap it.
     */
    override clone(): this {
        const clone = super.clone();
        // The copy clearing its own reference is derived from the copy itself, not an
        // edit: `Node.clone()` promises to stay out of the undo stack.
        clone.writeDerived(() => {
            clone.association = undefined;
        });
        return clone;
    }

    /**
     * Follows every node the association reads: `shape` is the one correct "rebuild
     * finished" signal (`featuresJson` fires before the new shape is installed),
     * `transform` moves an instance or a grouped body. The model observer catches a
     * source appearing or disappearing — deserialization bypasses the association
     * setter, so the initial sync also runs from `updateFromAssociation`.
     */
    private syncAssociationWatch(): void {
        const document = this.document;
        if (!document) return;

        const association = this.association;
        const wanted = new Set(association === undefined ? [] : associationNodeIds(association));
        // A group/instance transform moves the source's world geometry without touching
        // the source node, so the ancestors of every referenced node are followed too.
        for (const id of [...wanted]) {
            const node = document.modelManager.findNode((candidate) => candidate.id === id);
            let parent = node?.parent;
            while (parent !== undefined) {
                wanted.add(parent.id);
                parent = parent.parent;
            }
        }
        for (const [id, node] of this._watchedNodes) {
            if (wanted.has(id)) continue;
            if (isPropertyChanged(node)) node.removePropertyChanged(this.handleSourcePropertyChanged);
            this._watchedNodes.delete(id);
        }
        for (const id of wanted) {
            if (this._watchedNodes.has(id)) continue;
            const node = document.modelManager.findNode((candidate) => candidate.id === id);
            if (node && isPropertyChanged(node)) {
                node.onPropertyChanged(this.handleSourcePropertyChanged);
                this._watchedNodes.set(id, node);
            }
        }

        const shouldObserve = association !== undefined;
        if (shouldObserve && !this._observingNodes) {
            document.modelManager.addNodeObserver(this.handleNodesChanged);
            this._observingNodes = true;
        } else if (!shouldObserve && this._observingNodes) {
            document.modelManager.removeNodeObserver(this.handleNodesChanged);
            this._observingNodes = false;
        }
    }

    private readonly handleSourcePropertyChanged = (property: string) => {
        if (property === "shape" || property === "transform") this.updateFromAssociation();
    };

    private readonly handleNodesChanged = (records: NodeRecord[]) => {
        // A removed annotation must stop following its sources: otherwise a later
        // rebuild still resolves it and raises a "reference lost" toast for a node
        // that is no longer in the document.
        if (records.some((record) => record.node === this && record.action === "remove")) {
            this.unwatchAssociations();
            return;
        }

        const association = this.association;
        if (association === undefined) return;
        const wanted = new Set(associationNodeIds(association));
        if (!records.some((record) => wanted.has(record.node.id))) return;

        this.syncAssociationWatch();
        this.updateFromAssociation();
    };

    /**
     * Drops the association because an explicit placement has taken over (a move
     * command, a grip drag of an attachment point). A plain transform write does NOT
     * call this: grouping normalizes a member's transform to world space and must keep
     * the association, so "the user moved it" is an explicit action, not an inference
     * from a property event.
     */
    detachAssociation(): void {
        if (this.association !== undefined) this.association = undefined;
    }

    private setReferenceLost(lost: boolean, silent: boolean): void {
        if (this._referenceLost === lost) return;

        const oldCount = this.warningCount;
        this._referenceLost = lost;
        // Runtime state, not a persisted property: a plain emit keeps it out of history.
        this.emitPropertyChanged("warningCount", oldCount);
        if (lost && !silent) {
            PubSub.default.pub("showToast", this.warningTooltip, this.warningCount);
        }
    }

    private unwatchAssociations(): void {
        for (const node of this._watchedNodes.values()) {
            if (isPropertyChanged(node)) node.removePropertyChanged(this.handleSourcePropertyChanged);
        }
        this._watchedNodes.clear();
        const document = this.document;
        if (document && this._observingNodes) {
            document.modelManager.removeNodeObserver(this.handleNodesChanged);
        }
        this._observingNodes = false;
    }

    override disposeInternal(): void {
        this.unwatchAssociations();
        super.disposeInternal();
    }

    constructor(options: AnnotationOptionsBase) {
        super(options.document, options.name, options.id ?? Id.generate());
        this.annotationType = options.annotationType;
        this.setPrivateValue("associationJson", undefined);
        if (options.color !== undefined) this.setPrivateValue("color", options.color);
        if (options.visible !== undefined) this.visible = options.visible;
    }

    override display(): I18nKeys {
        return "annotation";
    }
    override boundingBox(): BoundingBox | undefined {
        return undefined;
    }
}

function parseAssociation(json: string | undefined): AnnotationAssociation | undefined {
    if (json === undefined) return undefined;
    try {
        const value = JSON.parse(json) as AnnotationAssociation;
        switch (value?.kind) {
            case "circleEdge":
                if (typeof value.nodeId !== "string" || value.edge === undefined) return undefined;
                if (!isVector(value.axis) || !isVector(value.leader)) return undefined;
                return typeof value.distance === "number" ? value : undefined;
            case "point":
                return isPointAnchor(value.anchor) ? value : undefined;
            case "pointPair":
                if (!isPointAnchor(value.start) || !isPointAnchor(value.end)) return undefined;
                if (value.placement !== undefined && !isLinearPlacement(value.placement)) return undefined;
                return value;
            case "edgePair":
                if (!isEdgeAnchor(value.first) || !isEdgeAnchor(value.second)) return undefined;
                return isAnglePlacement(value.placement) ? value : undefined;
            default:
                return undefined;
        }
    } catch {
        // A hand-edited or truncated payload degrades to a static annotation.
        return undefined;
    }
}

function isPointAnchor(value: unknown): value is PointAnchor {
    const anchor = value as PointAnchor | undefined;
    return isVector(anchor?.point) && (anchor?.nodeId === undefined || typeof anchor.nodeId === "string");
}

function isEdgeAnchor(value: unknown): value is EdgeAnchor {
    const anchor = value as EdgeAnchor | undefined;
    return typeof anchor?.nodeId === "string" && anchor.ref !== undefined;
}

function isLinearPlacement(value: unknown): value is LinearTextPlacement {
    const placement = value as LinearTextPlacement | undefined;
    return (
        typeof placement?.along === "number" &&
        typeof placement.lateral === "number" &&
        isVector(placement.normal)
    );
}

function isAnglePlacement(value: unknown): value is AngleTextPlacement {
    const placement = value as AngleTextPlacement | undefined;
    return (
        typeof placement?.radius === "number" &&
        typeof placement.reflex === "boolean" &&
        // Older payloads predate the flip bit; a missing one reads as "no flip".
        (placement.flip === undefined || typeof placement.flip === "boolean")
    );
}

function resolveAssociation(
    document: IDocument,
    association: AnnotationAssociation,
    resolver: IAnnotationAssociationResolver,
): Result<ResolvedAssociation> {
    switch (association.kind) {
        case "circleEdge": {
            const circle = resolver.resolveCircleEdge(document, association);
            return circle.isOk
                ? Result.ok({ kind: "circleEdge", circle: circle.value })
                : Result.err(circle.error);
        }
        case "point": {
            const point = resolver.resolvePointAnchor(document, association.anchor);
            return point.isOk ? Result.ok({ kind: "point", point: point.value }) : Result.err(point.error);
        }
        case "pointPair": {
            const start = resolver.resolvePointAnchor(document, association.start);
            if (!start.isOk) return Result.err(start.error);
            const end = resolver.resolvePointAnchor(document, association.end);
            if (!end.isOk) return Result.err(end.error);
            return Result.ok({ kind: "pointPair", start: start.value, end: end.value });
        }
        case "edgePair": {
            const first = resolver.resolveEdgeAnchor(document, association.first);
            if (!first.isOk) return Result.err(first.error);
            const second = resolver.resolveEdgeAnchor(document, association.second);
            if (!second.isOk) return Result.err(second.error);
            return Result.ok({ kind: "edgePair", first: first.value, second: second.value });
        }
    }
}

function isVector(value: unknown): value is XYZLike {
    const vector = value as Partial<XYZLike> | undefined;
    return typeof vector?.x === "number" && typeof vector.y === "number" && typeof vector.z === "number";
}

export function plain(value: XYZ): XYZLike {
    return { x: value.x, y: value.y, z: value.z };
}

/**
 * The stored leader direction under a possibly rotated circle: rotate it by the
 * minimal rotation taking the old axis to the new one. Axes are directionless, so
 * the new axis is flipped to agree with the old first; a zero cross product (parallel
 * or degenerate) leaves the leader alone, which is the identity rotation anyway.
 */
export function rotateLeader(leader: XYZLike, fromAxis: XYZLike, toAxis: XYZ | undefined): XYZ | undefined {
    const from = new XYZ(fromAxis).normalize();
    const direction = new XYZ(leader).normalize();
    if (from === undefined || direction === undefined || toAxis === undefined) return undefined;

    const to = from.dot(toAxis) < 0 ? toAxis.reverse() : toAxis;
    const dot = Math.min(1, Math.max(-1, from.dot(to)));
    if (dot > 1 - 1e-9) return direction;

    const axis = from.cross(to).normalize();
    if (axis === undefined) return direction;

    return rotateAround(direction, axis, Math.acos(dot));
}

/** Rodrigues rotation of `vector` around a unit `axis` by `angle` radians. */
function rotateAround(vector: XYZ, axis: XYZ, angle: number): XYZ | undefined {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const cross = axis.cross(vector).multiply(sin);
    const along = axis.multiply(axis.dot(vector) * (1 - cos));
    return vector.multiply(cos).add(cross).add(along).normalize();
}
