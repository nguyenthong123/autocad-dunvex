// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    ARROW_COLOR,
    ARROW_HOVER_COLOR,
    type AsyncController,
    BoundingBox,
    distanceToSegment,
    type IDocument,
    type IView,
    Matrix4,
    nearestHandle,
    Precision,
    pxSizedArrowLength,
    type ShapeMeshData,
    XYZ,
} from "@chili3d/core";
import { linearPlacements } from "../features/pattern";
import type { ParametricBodyNode } from "../parametricBodyNode";
import { AxisDragHandler } from "./axisDragHandler";
import type { PatternLine, PatternPanelSink } from "./patternSessionShared";
import type { DragPreview } from "./previewConfirmHandler";

export interface PatternPreviewData {
    /** The body being patterned: its chain input is what the copies repeat. */
    readonly body: ParametricBodyNode;
    readonly line: PatternLine;
    readonly count: number;
    readonly value: number;
    /** The hand settled the first direction's spacing; the command writes it back. */
    onValue?(value: number): void;
    /** Same, for the second direction's spacing. */
    onValue2?(value: number): void;
    /** The session owns the viewport now — the only time a nested pick can be started. */
    onOpened?(): void;
    /** The handler registers itself so the command can push option changes in. */
    onReady?(handler: PatternPreviewHandler): void;
    /** The handler reports its cleanup so the command can drop the reference. */
    onDone?(): void;
}

/** The numbers the preview's arrows drag: one per direction the grid marches in. */
type PreviewHandle = "spacing" | "spacing2";

/**
 * One arrow as it sits on the canvas: the shaft it is drawn along (which flips with the
 * value's sign) and, separately, the axis its drag is measured on (which never flips, so a
 * drag through zero stays continuous).
 */
interface PreviewHandleGeometry {
    readonly role: PreviewHandle;
    readonly start: XYZ;
    readonly end: XYZ;
    readonly normal: XYZ;
}

/**
 * The linear pattern's preview-confirm session, Onshape-style: the ghost of every copy hangs
 * on the canvas the moment the reference edge is picked, the options panel's edits (count and
 * spacing, plus count2/spacing2 on a grid) re-ghost it live, and the confirm control (or
 * Enter) commits while ESC leaves nothing behind.
 *
 * Its handles are the numbers, the way the sketch array's are (`SketchArraySession`): one
 * arrow per direction the pattern marches in — the second only once the panel's switch has
 * picked it — dragged along its own axis. The arrows stand at full opacity over the
 * half-opacity ghosts, so they read as handles rather than as more copies.
 *
 * The ghosts are placed by the FEATURE'S OWN math (`linearPlacements`), so what previews is
 * bit for bit what a rebuild builds — the boolean is the only thing the preview skips, since
 * it never moves the copies.
 */
export class PatternPreviewHandler extends AxisDragHandler implements PatternPanelSink {
    private _count: number;
    private _value: number;
    private _count2 = 1;
    private _value2 = 0;
    /** The world→body transform, kept for directions that arrive after the opening hand. */
    private readonly _inverse: Matrix4;
    /** The reference in the BODY's frame — the frame the feature's placements live in. */
    private readonly _hostLine: PatternLine;
    /** Direction 2 in the body frame; undefined until the panel's switch has its pick. */
    private _hostLine2: PatternLine | undefined;
    /** Direction 2 in the world — what its arrow is drawn and hit-tested against. */
    private _worldLine2: PatternLine | undefined;
    /** The arrow under the pointer, and the one the gesture holds. */
    private _hoveredHandle: PreviewHandle | undefined;
    private _activeHandle: PreviewHandle | undefined;
    /**
     * The arrow the pointer last took hold of. A drag clears the hover and the release ends
     * the gesture, but the pointer is still on that arrow: a number typed right after must
     * edit it, not fall back to the first direction.
     */
    private _lastHandle: PreviewHandle | undefined;
    /** The axis the gesture reads, taken before the first value can move the arrow under it. */
    private _frozenAxis: { origin: XYZ; normal: XYZ } | undefined;
    /** The numbers the gesture found, so abandoning it puts them back rather than zeroing them. */
    private _gestureStart: { value: number; value2: number } | undefined;
    /** The arrows' own meshes by role, for a recolour that does not re-upload them. */
    private _handleIds = new Map<PreviewHandle, number[]>();
    /** The geometry signature those meshes were drawn from; a change forces a rebuild. */
    private _handleKey: string | undefined;

    constructor(
        document: IDocument,
        controller: AsyncController,
        readonly data: PatternPreviewData,
    ) {
        super(document, controller);
        this._count = data.count;
        this._value = data.value;
        this._inverse = data.body.worldTransform().invert() ?? Matrix4.identity();
        this._hostLine = PatternPreviewHandler.inHostFrame(this._inverse, data.line);
        this.start();
    }

    /** A world line mapped into the body's frame — the frame the feature's placements live in. */
    private static inHostFrame(inverse: Matrix4, line: PatternLine): PatternLine {
        return {
            point: inverse.ofPoint(line.point),
            direction: inverse.ofVector(line.direction),
        };
    }

    /**
     * Direction 2 arrives or leaves while the preview is open — the panel's checkbox is what
     * decides. Undefined drops it and its arrow; the ghosts fall back to one row.
     */
    setDirection2(line: PatternLine | undefined, count = 1, value = 0): void {
        this._worldLine2 = line;
        this._hostLine2 =
            line === undefined ? undefined : PatternPreviewHandler.inHostFrame(this._inverse, line);
        this._count2 = count;
        this._value2 = value;
        if (line === undefined) {
            if (this._hoveredHandle === "spacing2") this._hoveredHandle = undefined;
            if (this._lastHandle === "spacing2") this._lastHandle = undefined;
            if (this._activeHandle === "spacing2") this.forgetGesture();
        }
        this.refreshTempShapes();
    }

    // ------------------------------------------------------------------ The panel's pushes

    override setValue(value: number): void {
        if (Math.abs(this._value - value) < Precision.Float) return;
        this._value = value;
        this.refreshTempShapes();
    }

    setCount(count: number): void {
        if (this._count === count) return;
        this._count = count;
        this.refreshTempShapes();
    }

    setValue2(value: number): void {
        if (Math.abs(this._value2 - value) < Precision.Float) return;
        this._value2 = value;
        this.refreshTempShapes();
    }

    setCount2(count: number): void {
        if (this._count2 === count) return;
        this._count2 = count;
        this.refreshTempShapes();
    }

    // ------------------------------------------------------------------ The arrows' geometry

    /** The arrow under the gesture, or under the pointer, or none at all. */
    private get activeHandle(): PreviewHandle | undefined {
        return this._activeHandle ?? this._hoveredHandle;
    }

    /** Where the arrows stand: the body's centre, whatever edge the direction was read off. */
    private get anchor(): XYZ {
        const shape = this.data.body.shape;
        if (!shape.isOk) return this.data.line.point;
        return this.data.body.worldTransform().ofPoint(BoundingBox.center(shape.value.boundingBox()));
    }

    /**
     * The arrows this preview has: direction 1 always, direction 2 once its pick brought one.
     * Each starts at the body's centre and is drawn at a fixed pixel size — an arrow says which
     * way its number runs, never how big it is.
     */
    private handles(): PreviewHandleGeometry[] {
        const start = this.anchor;
        const handles = [this.handleAlong("spacing", this.data.line, this._value, start)];
        if (this._worldLine2 !== undefined) {
            handles.push(this.handleAlong("spacing2", this._worldLine2, this._value2, start));
        }
        return handles;
    }

    private handleAlong(
        role: PreviewHandle,
        line: PatternLine,
        value: number,
        start: XYZ,
    ): PreviewHandleGeometry {
        const axis = line.direction.normalize() ?? XYZ.unitX;
        // The shaft follows the sign (an arrow pointing back is a negative spacing), the axis
        // the drag reads does not: flipping it at zero would jump the value the pointer holds.
        const drawn = axis.multiply(value < 0 ? -1 : 1);
        return { role, start, end: start.add(drawn.multiply(this.handleLength)), normal: axis };
    }

    private handleOf(role: PreviewHandle | undefined): PreviewHandleGeometry | undefined {
        return role === undefined ? undefined : this.handles().find((handle) => handle.role === role);
    }

    /** The drag axis of `role`'s arrow — frozen when its gesture starts. */
    private axisOf(role: PreviewHandle | undefined): { origin: XYZ; normal: XYZ } | undefined {
        const handle = this.handleOf(role);
        return handle === undefined ? undefined : { origin: handle.start, normal: handle.normal };
    }

    /** The arrow nearest the pointer within the hover tolerance, or none. */
    private handleAt(view: IView, event: PointerEvent): PreviewHandle | undefined {
        return nearestHandle(this.handles(), (handle) =>
            distanceToSegment(
                event.offsetX,
                event.offsetY,
                view.worldToScreen(handle.start),
                view.worldToScreen(handle.end),
            ),
        );
    }

    // ------------------------------------------------------------------ AxisDragHandler hooks

    /** The drag axis of the arrow under the gesture; direction 1's when none is aimed at. */
    protected override axis(): { origin: XYZ; normal: XYZ } {
        if (this._frozenAxis !== undefined) return this._frozenAxis;
        const handle = this.handleOf(this.activeHandle ?? "spacing");
        return handle === undefined
            ? { origin: this.anchor, normal: XYZ.unitX }
            : { origin: handle.start, normal: handle.normal };
    }

    /**
     * A point, never a segment: the base draws one arrow, and this preview draws one per
     * direction instead. Degenerating is how the base's own is switched off.
     */
    protected override arrowSegment(): { start: XYZ; end: XYZ } {
        return { start: XYZ.zero, end: XYZ.zero };
    }

    /** Measured at the body's centre, so the arrows keep their size however the spacing moves them. */
    protected override scaleAnchor(): XYZ {
        return this.anchor;
    }

    /** The base's hit test measures the one arrow it draws; this preview's are its own. */
    protected override isOverArrow(view: IView, event: PointerEvent): boolean {
        return this.handleAt(view, event) !== undefined;
    }

    /** The arrow a typed number edits: the one held, the one hovered, or the last grabbed. */
    private get typingHandle(): PreviewHandle | undefined {
        return this._activeHandle ?? this._hoveredHandle ?? this._lastHandle;
    }

    protected override currentValue(): number {
        return this.typingHandle === "spacing2" ? this._value2 : this._value;
    }

    protected override setCurrentValue(value: number): void {
        // A gesture with no arrow left (the second direction dropped mid-drag) writes
        // nothing — the remaining motion would pour into the wrong direction.
        const handle = this.typingHandle;
        if (handle === undefined && this.gestureActive) return;
        if (handle === "spacing2") {
            this._value2 = value;
            this.data.onValue2?.(value);
            return;
        }
        this._value = value;
        this.data.onValue?.(value);
    }

    protected override get arrowHovered(): boolean {
        // Derived: the hover is per arrow, and this is only the base's yes/no view of it.
        return this._hoveredHandle !== undefined;
    }
    protected override set arrowHovered(_value: boolean) {
        // Nothing to store — `_hoveredHandle` is the source of truth.
    }

    /**
     * The arrows' own hover feedback — the base leaves this hook empty, since its hit test
     * only knows the one arrow it draws. The nearest of this preview's arrows wins.
     */
    protected override onHover(view: IView, event: PointerEvent): void {
        const hovered = this.handleAt(view, event);
        if (hovered === this._hoveredHandle) return;
        this._hoveredHandle = hovered;
        // Only the arrows change tone: rebuilding the ghosts (a kernel transform + mesh per
        // copy) to repaint two handles would be paid on every hover.
        this.refreshHandle(view);
    }

    /**
     * The base's hover write redraws its own (suppressed) arrow only, which would take this
     * preview's arrows down with it — so the preview is repainted instead.
     */
    protected override setArrowHover(view: IView, hovered: boolean): void {
        if (this.arrowHovered === hovered) return;
        this.refreshHandle(view);
        view.update();
    }

    protected override clearHover(): void {
        if (this._hoveredHandle === undefined) return;
        this._hoveredHandle = undefined;
        // Teardown clears the hover on its way to removing the arrows — no point drawing them.
        if (!this.cleaned) this.refreshHandle();
    }

    // ------------------------------------------------------------------ The gesture

    /** A press starts a drag only on an arrow: the empty canvas is not a spacing. */
    override pointerDown(view: IView, event: PointerEvent): void {
        // A click-move gesture is settled by its RELEASE; a second press is not a new grab.
        // Taking hold again here would re-stamp the numbers the gesture started from, so the
        // Escape that abandons it would put back this press's value instead.
        if (this.awaitingClick) return;
        // The base's own guard comes first, before anything is retargeted: a right button or
        // a secondary pointer must not silently move the gesture to another arrow.
        if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
        const hovered = this.handleAt(view, event);
        if (hovered !== this._hoveredHandle) {
            this._hoveredHandle = hovered;
            // A press that leaves an arrow has to take its highlight with it, or the arrow
            // stays lit until something else happens to repaint.
            if (!this.cleaned) this.refreshHandle(view);
        }
        if (hovered === undefined) return;
        this._activeHandle = hovered;
        this._lastHandle = hovered;
        this._frozenAxis = this.axisOf(hovered);
        this._gestureStart = { value: this._value, value2: this._value2 };
        super.pointerDown(view, event);
    }

    override pointerUp(view: IView, event: PointerEvent): void {
        // The base ignores a non-left release too; forgetting the gesture here would leave it
        // dragging with no arrow, and the next move would pour the value into direction 1.
        if (event.pointerType === "mouse" && event.button !== 0) return;
        super.pointerUp(view, event);
        // A click that only opened the click-move gesture leaves its arrow held for the next click.
        if (!this.awaitingClick) this.forgetGesture();
        // The pointer is still where it let go: re-arm the hover it left behind (the drag
        // start cleared it), so the arrow stays lit and a typed number edits THIS arrow.
        this._hoveredHandle = this.handleAt(view, event);
        this.refreshHandle(view);
    }

    protected override enterMoveMode(view: IView, event: PointerEvent): void {
        // The click path reaches here through a press this preview already took; the fallbacks
        // are for a release that arrives without one.
        this._activeHandle ??= this._hoveredHandle;
        this._frozenAxis ??= this.axisOf(this._activeHandle);
        this._gestureStart ??= { value: this._value, value2: this._value2 };
        super.enterMoveMode(view, event);
    }

    protected override finishMoveMode(view: IView): void {
        super.finishMoveMode(view);
        this.forgetGesture();
    }

    protected override exitMoveMode(view: IView): void {
        // The reset inside reads the active handle, so it happens before the gesture is dropped.
        super.exitMoveMode(view);
        this.forgetGesture();
        // The hover this mode kept was taken at the press, not where the pointer is now;
        // dropped so the repaint below is unlit. The next move re-reads it.
        this._hoveredHandle = undefined;
        this.refreshHandle(view);
    }

    /** Abandoning a gesture puts its number back — nought is not a spacing, it is a broken ghost. */
    protected override resetValue(): void {
        const start = this._gestureStart;
        if (start === undefined) return;
        this.setCurrentValue(this._activeHandle === "spacing2" ? start.value2 : start.value);
    }

    private forgetGesture(): void {
        // The base's half too: a direction dropped under a click-move would otherwise leave
        // it awaiting a settling click that no arrow answers, swallowing the next press.
        this.abandonGesture();
        this._activeHandle = undefined;
        this._frozenAxis = undefined;
        this._gestureStart = undefined;
    }

    // ------------------------------------------------------------------ The arrows' meshes

    /**
     * Measures the arrows for the view (if one is given) and draws them. The base's own
     * `refreshHandle` would take the arrows down first — its arrow is suppressed, so there
     * is nothing for it to draw — which would defeat the recolour path below.
     */
    protected override refreshHandle(view?: IView): void {
        if (view !== undefined) {
            const length = pxSizedArrowLength(view, this.scaleAnchor(), this.axis().normal);
            if (length !== undefined) this.arrowLength = length;
        }
        this.drawHandles();
    }

    protected override removeHandle(): void {
        super.removeHandle();
        this.dropHandles();
    }

    /**
     * The arrows: full opacity and on top, so they never read as another ghost. A refresh
     * that changes only which arrow is lit re-colours the meshes already on screen — the
     * scale-and-upload path is kept for geometry that actually moved.
     */
    private drawHandles(): void {
        const lit = this._activeHandle ?? this._hoveredHandle;
        // One geometry read for the whole pass: `handles()` asks the body for its bounding
        // box, which is not free on a big chain.
        const handles = this.handles();
        if (this.handleKey(handles) === this._handleKey && this.paintHandles(lit)) return;

        this.dropHandles();
        const context = this.document.visual.context;
        for (const handle of handles) {
            const direction = handle.end.sub(handle.start).normalize();
            if (direction === undefined) continue;
            const color = handle.role === lit ? ARROW_HOVER_COLOR : ARROW_COLOR;
            // The base caches the canonical geometry: a drag frame re-places buffers rather
            // than asking the kernel for another cylinder and cone.
            const ids: number[] = [];
            for (const mesh of this.arrowMeshesAt(handle.start, direction, color)) {
                ids.push(context.displayMesh([mesh], { meshOpacity: 1, onTop: true }));
            }
            this._handleIds.set(handle.role, ids);
        }
        this._handleKey = this.handleKey(handles);
        this.document.visual.update();
    }

    /** Re-colours the arrows already on screen; false when there are none to recolour. */
    private paintHandles(lit: PreviewHandle | undefined): boolean {
        if (this._handleIds.size === 0) return false;
        const context = this.document.visual.context;
        for (const [role, ids] of this._handleIds) {
            const color = role === lit ? ARROW_HOVER_COLOR : ARROW_COLOR;
            for (const id of ids) context.setMeshColor(id, color);
        }
        this.document.visual.update();
        return true;
    }

    /** What the drawn arrows were built from: shaft endpoints and the pixel-sized length. */
    private handleKey(handles: readonly PreviewHandleGeometry[]): string {
        const shafts = handles
            .map((h) => `${h.role}:${h.start.x},${h.start.y},${h.start.z}:${h.end.x},${h.end.y},${h.end.z}`)
            .join("|");
        return `${this.handleLength}|${shafts}`;
    }

    private dropHandles(): void {
        for (const ids of this._handleIds.values()) {
            for (const id of ids) this.document.visual.context.removeMesh(id);
        }
        this._handleIds.clear();
        this._handleKey = undefined;
    }

    /**
     * Handles are pixel-sized, so a zoom has to rescale them. The base has ALREADY measured
     * the new length and taken its own arrow down by the time this runs — only this preview's
     * arrows remain to be drawn.
     */
    protected override onCameraChanged(_view: IView): void {
        this.drawHandles();
    }

    // ------------------------------------------------------------------ PreviewConfirmHandler hooks

    /**
     * The copies' transforms in the host's frame — the feature's own placement function, fed
     * the reference lines mapped the feature's own way, so the preview IS the rebuild's layout.
     * Direction 2 rides the preview's own state: its count and spacing are the pair the grid
     * grows by.
     */
    placements(count: number, value: number): Matrix4[] {
        const step2 = this._hostLine2?.direction.multiply(this._value2);
        return linearPlacements(this._hostLine.direction.multiply(value), count, step2, this._count2);
    }

    /**
     * The commit gate, on the numbers as RESOLVED (an expression that never resolved never
     * reaches the preview — it passes here and meets `validateParams`' toast at the commit):
     * a whole count of at least 2 per direction, and a non-zero spacing per direction.
     */
    protected override canConfirm(): boolean {
        if (!Number.isInteger(this._count) || this._count < 2 || this._value === 0) return false;
        if (this._hostLine2 === undefined) return true;
        return Number.isInteger(this._count2) && this._count2 >= 2 && this._value2 !== 0;
    }

    protected override buildPreview(): DragPreview {
        if (this._value === 0) return { meshes: [] };
        const shape = this.data.body.shape;
        if (!shape.isOk) return { meshes: [] };
        const world = this.data.body.worldTransform();
        const meshes: ShapeMeshData[] = [];
        for (const placement of this.placements(this._count, this._value)) {
            const copy = shape.value.transformedMul(world.multiply(placement));
            const { faces, edges } = copy.mesh;
            if (faces !== undefined) meshes.push(faces);
            if (edges !== undefined) meshes.push(edges);
            copy.dispose();
        }
        return { meshes };
    }

    /** Ghosts, not solids-in-waiting: the original stays put and visible beside them. */
    protected override previewOpacity(): number {
        return 0.5;
    }

    protected override onReady(): void {
        this.data.onReady?.(this);
    }

    /** The preview's own pick has installed this handler — a nested pick may start now. */
    sessionOpened(): void {
        this.data.onOpened?.();
    }

    protected override onCleanup(): void {
        this.data.onDone?.();
    }
}

/**
 * What the circular session opens with: the body, the rotation axis as a world line, and the
 * panel's numbers resolved (same fallback rule as the linear preview's). The report-backs are
 * the drag's half of the two-way sync: the session reports the number the hand settled, so
 * the command syncs its input.
 */
