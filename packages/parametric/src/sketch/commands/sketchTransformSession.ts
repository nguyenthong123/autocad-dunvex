// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    ARROW_LENGTH,
    type AsyncController,
    distanceToSegment,
    type EdgeMeshData,
    type IDocument,
    type IEventHandler,
    type IView,
    nearestHandle,
    Precision,
    PubSub,
    type ShapeMeshData,
    XYZ,
} from "@chili3d/core";
import { AxisDragHandler, type DragPreview } from "../../commands/axisDragHandler";
import { type DragSnap, snapConstraintKind, snapPosition } from "../autoConstraints";
import { applyConstraintIcon, badgeSymbol } from "../editor/sketchAnnotations";
import badgeStyle from "../editor/sketchAnnotations.module.css";
import type { SketchEditor } from "../editor/sketchEditor";
import { additivePick, sketchEntityMesh } from "../editor/sketchEventHandler";
import { ConstraintKind, toStorageDatum, toUV, toWorld } from "../sketchModel";
import { isIdentityTransform, type SketchTransform, transformBase, transformPreview } from "../transformOps";
import {
    arcCentreOf,
    arcMidlinePoints,
    formatValue,
    handleGlyphMeshes,
    originDiscMeshes,
    samePoint,
    sameSelection,
} from "./sketchTransformGlyphs";
import {
    CANONICAL_FRAME,
    FREE_MARK_SIZE_RATIO,
    HANDLE_FIELDS,
    type HandleGeometry,
    isPointDrag,
    layoutHandles,
    originHandle,
    placeMesh,
    TRANSFORM_PREVIEW_COLOR,
    TRANSFORM_PREVIEW_LINE_WIDTH,
    type TransformField,
    type TransformFields,
    type TransformHandle,
} from "./sketchTransformShared";

export interface TransformSessionData {
    /** The sketch being edited: its selection *is* the set to transform. */
    readonly editor: SketchEditor;
    /**
     * Where viewport events go when they are not a handle's — the sketch's own handler, so
     * clicking and boxing curves, their hover and their highlight all behave exactly as
     * they do outside the command.
     */
    readonly picking: IEventHandler;
    /** The command's current values, so the handles start in sync with its inputs. */
    readonly initial?: Partial<TransformFields>;
    onReady?(session: SketchTransformSession): void;
    onDone?(): void;
    /** The session reports a settled value so the command syncs its input. */
    onFieldChange?(field: TransformField, value: number): void;
}

/**
 * The transform's session: the triad sits on the selected geometry and the sketch keeps
 * being worked in underneath it. Select a curve — click it, or rubber-band several — and
 * the handles appear on it with the move previewed; drag a handle and its value changes
 * under the hand; select more curves and the same transform applies to all of them at
 * once. Picking and dragging are one session rather than two stages, which is how the
 * offset's arrow and the extrude and revolve handles work as well.
 *
 * That is also why it forwards rather than owns: anything not aimed at a handle goes to the
 * sketch's own event handler, so entity picking, hovering, the rubber band and endpoint
 * dragging stay the ones the user already knows. Only the handles' own gestures, and the
 * keys that type their values, are handled here.
 *
 * The four handles carry Onshape's triad between them, as flat glyphs on the plane rather
 * than a manipulator of three shapes: `AxisDragHandler` owns everything about "drag along an
 * axis" — the press/drag and click-move-click gestures, the keypad entry, the confirm
 * control, the pixel-sized shaft — and one arrow is the whole of what it draws. So the four
 * are drawn here, on top, and the base's own arrow is suppressed (`arrowSegment` degenerates
 * to a point). What each handle *means* is still the base's axis, though: `handleAxis` hands
 * it the drag axis with the length that converts the pointer's travel into that handle's unit.
 *
 * A drag settles a value but does not commit — Enter or the confirm button does — and the
 * tool is one shot per invocation, like the offset. Empty space is NOT "confirm" the way it
 * is in Onshape: that click belongs to the sketch's own picking, which reads it as the start
 * of a rubber band, so taking it would break selecting.
 */
export class SketchTransformSession extends AxisDragHandler {
    private _du: number;
    private _dv: number;
    /** Degrees, as the panel and the keypad give them; `transform` converts on the way out. */
    private _degrees: number;
    private _scale: number;

    private _sources: number[] = [];
    private _base: [number, number] | undefined;
    /** Where the origin has been dragged to, in sketch (u, v); the selection's centre without it. */
    private _pivot: [number, number] | undefined;
    private _hoveredHandle: TransformHandle | undefined;
    /** Frozen for the length of a gesture, so the axis cannot change under the drag. */
    private _activeHandle: TransformHandle | undefined;
    /** Glyph geometry, meshed once per handle and per aimed-at state. See `cachedGlyph`. */
    private readonly _glyphCache = new Map<string, ShapeMeshData[]>();
    private arrowGesture = false;
    private moveMode = false;
    /**
     * The axes the live gesture reads, frozen when it starts.
     *
     * The frame travels with the value it carries, so a drag measured from the frame's own
     * base would be measured from a point that had just moved by that very drag: the value
     * pushes the base, the base pushes the projection, the projection pushes the value again,
     * and the handle jitters under a still pointer. Freezing the axes for the length of the
     * gesture breaks the loop — the frame still travels, it is only what *measures* that stays
     * put.
     */
    private _frozenAxis: { origin: XYZ; normal: XYZ } | undefined;
    /**
     * Where the square's gesture started: the point the pointer went down on, in sketch (u, v),
     * and the move the geometry already carried when it did.
     *
     * A free drag is not a projection onto an axis but the difference between two points on the
     * plane, and the point it measures *from* has to be the one the gesture started on. Measuring
     * from anywhere the frame travels to would be the same feedback the frozen axis breaks: the
     * move carries the square, and the square's own travel would then be read as more move.
     */
    private _freeGrab:
        | { u: number; v: number; du: number; dv: number; pivot: [number, number] | undefined }
        | undefined;
    /** The badge element the snap reuses, and what it currently shows. See `showSnapBadge`. */
    private _snapBadge: HTMLElement | undefined;
    private _snapShown: ConstraintKind | undefined;

    constructor(
        document: IDocument,
        controller: AsyncController,
        private readonly data: TransformSessionData,
    ) {
        super(document, controller);
        this._du = data.initial?.distanceX ?? 0;
        this._dv = data.initial?.distanceY ?? 0;
        this._degrees = data.initial?.angle ?? 0;
        this._scale = data.initial?.scale ?? 1;
        // the badges are DOM overlays; over the whole session they would take the presses
        // that belong to the handles (see `updateBadgeInterception`)
        this.data.editor.annotations.suppressConstraintSymbols = true;
        this.syncSelection();
        this.start();
    }

    /** What the user settled on — what the command commits. */
    get transform(): SketchTransform {
        return {
            du: this._du,
            dv: this._dv,
            angle: toStorageDatum(ConstraintKind.Angle, this._degrees),
            scale: this._scale,
        };
    }

    /** The entities being transformed: the sketch's own selection. */
    get sources(): readonly number[] {
        return this._sources;
    }

    /**
     * What the triad turns and scales about, in sketch (u, v) — the command transforms about the
     * same point the preview shows, so they cannot drift apart.
     *
     * The selection's own centre until the origin is taken hold of: the ball point is a *place*
     * rather than a consequence of what is selected, so once the hand has put it somewhere it
     * stays there, and a later change of selection does not drag it back.
     */
    get base(): [number, number] | undefined {
        return this._pivot ?? this._base;
    }

    /**
     * The command pushes an input's value into the session. The value came from the options
     * bar, which is the authority on it — so the readout the drag left under the pointer goes,
     * rather than sitting there showing a number that is no longer the one being transformed by.
     */
    setField(field: TransformField, value: number): void {
        switch (field) {
            case "distanceX":
                this._du = value;
                break;
            case "distanceY":
                this._dv = value;
                break;
            case "angle":
                this._degrees = value;
                break;
            case "scale":
                this._scale = value;
                break;
        }
        this.dismissDragBox();
        this.refresh();
    }

    // ------------------------------------------------------------------ AxisDragHandler hooks

    /** The handle under the gesture, or under the pointer, or the one a bare axis() has to answer with. */
    private get activeHandle(): TransformHandle {
        return this._activeHandle ?? this._hoveredHandle ?? "translateU";
    }

    /**
     * The drag axis of the handle under the gesture: the line the pointer's travel is
     * projected onto, and the length that turns that travel into the handle's own unit.
     *
     * The base projects the pointer onto the axis line and dots the result with `normal` as
     * given — it normalizes the *line*, not the vector it measures with. So a `normal` that
     * is not a unit vector is what lets one linear drag serve all four: a unit one makes the
     * value a world distance (the two translation arrows), `1/2L` makes it the ratio of the
     * pointer's reach to the scale handle's own (the scale), and `180/πL·2` makes it degrees
     * of arc about the pivot (the rotate). Normalizing any of them "for tidiness" silently
     * changes what that handle measures — millimetres instead of a ratio, arc length instead
     * of degrees. See `handles()`, where each `normal` is built.
     */
    protected override axis(): { origin: XYZ; normal: XYZ } {
        if (this._frozenAxis !== undefined) return this._frozenAxis;
        const handle = this.handleOf(this.activeHandle);
        return handle === undefined ? { origin: XYZ.zero, normal: XYZ.unitX } : handle;
    }

    /** Takes the axes the gesture under way will read, before the first value moves the frame. */
    private freezeAxis(): void {
        this._frozenAxis = this.handleOf(this.activeHandle);
    }

    /**
     * A point, never a segment: the base draws one arrow from here, and the four this tool
     * needs are drawn in `buildPreview` instead. Degenerating is how the base's own arrow is
     * switched off — its `normalize()` reads a zero-length shaft as no direction at all.
     */
    protected override arrowSegment(): { start: XYZ; end: XYZ } {
        return { start: XYZ.zero, end: XYZ.zero };
    }

    /** Measured where the triad has travelled to, so the handles size themselves where they sit. */
    protected override scaleAnchor(): XYZ {
        return this._frozenAxis?.origin ?? this.frame()?.origin ?? XYZ.zero;
    }

    /**
     * The displacement measured along the frame's own axes rather than along the sketch's. The
     * arrows point wherever the frame has been turned to, so what one reads by being dragged is
     * its own axis' component of the move — the sketch holds the move as `_du`/`_dv` because
     * that is what the op transforms by, and these are that pair seen from the frame.
     */
    private alongMove(): number {
        const turned = this.turned;
        return this._du * Math.cos(turned) + this._dv * Math.sin(turned);
    }

    private acrossMove(): number {
        const turned = this.turned;
        return -this._du * Math.sin(turned) + this._dv * Math.cos(turned);
    }

    protected override currentValue(): number {
        switch (this.activeHandle) {
            case "translateU":
                return this.alongMove();
            case "translateV":
                return this.acrossMove();
            case "rotate":
                return this._degrees;
            case "free":
            case "origin":
                // nothing to report: these drags are read off the pointer, not accumulated
                return 0;
            default:
                return this._scale;
        }
    }

    /**
     * What the drag is at, as the box under the pointer prints it — a plain number, the same
     * one the options tab takes. The square is left out: it moves both ways at once, so it has
     * no single number for a box to hold, and the two it has are in the options tab.
     */
    protected override dragText(): string | undefined {
        switch (this.activeHandle) {
            case "translateU":
                return formatValue(this.alongMove());
            case "translateV":
                return formatValue(this.acrossMove());
            case "rotate":
                return formatValue(this._degrees);
            case "scale":
                return formatValue(this._scale);
            default:
                return undefined;
        }
    }

    /**
     * The square's gesture: the pointer's own travel across the sketch plane, added to whatever
     * move the geometry already carried. Both fields move together, and both are reported, since
     * a free drag is exactly the one thing on this frame that is not one input.
     */
    protected override updateDrag(view: IView, event: PointerEvent): void {
        const handle = this.activeHandle;
        if (!isPointDrag(handle)) {
            super.updateDrag(view, event);
            return;
        }
        const grab = this._freeGrab;
        const point = this.planePoint(view, event);
        if (grab !== undefined && point !== undefined) {
            const plane = this.data.editor.node.plane;
            const travel = point.sub(plane.origin);
            // the *difference* from where the gesture started, not the point it is at: what
            // moves carries only how far it has come, and neither the square nor the origin
            // sits on the plane's own origin
            const u = travel.dot(plane.xvec) - grab.u;
            const v = travel.dot(plane.yvec) - grab.v;
            if (handle === "free") this.moveGeometry(grab.du + u, grab.dv + v);
            else this.movePivot(grab, view, event, u, v);
        }
        this.refreshTempShapes(view);
        view.document.visual.update();
    }

    /** The square's drag: the geometry goes, the frame it is measured on stays where it is. */
    private moveGeometry(du: number, dv: number): void {
        this._du = du;
        this._dv = dv;
        this.data.onFieldChange?.("distanceX", du);
        this.data.onFieldChange?.("distanceY", dv);
    }

    /**
     * The origin's drag: the triad goes, and the preview does not. What the hand carries is
     * the triad itself — the point every later turn and scale happens about — so it lands
     * under the pointer, exactly on a snap when there is one. The transform it anchors is
     * re-anchored with it: the translation takes the triad's travel back out with the turn
     * and the scale inverted (`d' = d + (I − Rs⁻¹)·τ`), so the geometry already settled on
     * stays exactly where it was instead of swinging around the moving pivot. Without the
     * compensation a drag after a rotation moved the preview on its own; without landing the
     * triad (rather than the bare pivot) on the snap, a move already carried put the triad
     * on the preview's image of the snapped line instead of on the line.
     */
    private movePivot(
        grab: { du: number; dv: number; pivot: [number, number] | undefined },
        view: IView,
        event: PointerEvent,
        du: number,
        dv: number,
    ): void {
        const anchor = grab.pivot ?? this._base;
        if (anchor === undefined) return;
        // where the triad was taken hold of: the pivot carried by the move it had then
        const held: [number, number] = [anchor[0] + grab.du, anchor[1] + grab.dv];
        const landed = this.snappedPivot(view, event) ?? ([held[0] + du, held[1] + dv] as [number, number]);
        const travelU = landed[0] - held[0];
        const travelV = landed[1] - held[1];
        // the travel with the turn and the scale taken back out — the pivot's own share of it
        const cos = Math.cos(this.turned);
        const sin = Math.sin(this.turned);
        const scale = Math.abs(this._scale) > Precision.Float ? this._scale : 1;
        const backU = (cos * travelU + sin * travelV) / scale;
        const backV = (-sin * travelU + cos * travelV) / scale;
        const movedU = grab.du + travelU - backU;
        const movedV = grab.dv + travelV - backV;
        this._pivot = [landed[0] - movedU, landed[1] - movedV];
        this.moveGeometry(movedU, movedV);
    }

    /**
     * Where the triad's centre lands for this move: the snap the drawing tools would find under
     * that pointer, or nothing.
     *
     * The centre goes *onto* whatever was found rather than beside it, which is why the grab
     * offset is dropped on the way — a ball point exists to be put exactly somewhere, and a
     * pivot still carrying the few pixels between the finger and the disc's middle could never
     * be put anywhere exactly. Off a snap it falls back to the plain drag, so the triad follows
     * the hand as it did.
     */
    private snappedPivot(view: IView, event: PointerEvent): [number, number] | undefined {
        const editor = this.data.editor;
        const hit = this.planePoint(view, event);
        if (hit === undefined) return undefined;

        const tolerance = editor.screenTolerance();
        const { position, snap } = snapPosition(editor.solver, toUV(editor.node.plane, hit), {
            pointTolerance: tolerance,
            lineTolerance: tolerance,
        });
        this.showSnapBadge(snap);
        return snap === undefined ? undefined : position;
    }

    /**
     * The snap's own badge over the pointer, the one the drawing tools show: the constraint icon
     * for what was found — a point, a line, a circle. Published once per change rather than per
     * move, since the flyout takes a tip by taking the element into itself, and handing it the
     * same one on every pointer move would take it apart and put it back together each time.
     */
    private showSnapBadge(snap: DragSnap | undefined): void {
        const kind = snap === undefined ? undefined : snapConstraintKind(snap);
        if (kind === this._snapShown) return;
        this._snapShown = kind;

        const symbol = kind === undefined ? undefined : badgeSymbol(kind);
        if (symbol === undefined) {
            PubSub.default.pub("clearFloatTip");
            return;
        }
        if (this._snapBadge === undefined) {
            this._snapBadge = document.createElement("div");
            this._snapBadge.className = badgeStyle.badge;
        }
        applyConstraintIcon(this._snapBadge, symbol);
        PubSub.default.pub("showFloatTip", this._snapBadge);
    }

    /** Takes the badge down; there is nothing to take down when none is up. */
    private clearSnapBadge(): void {
        if (this._snapShown === undefined) return;
        this._snapShown = undefined;
        PubSub.default.pub("clearFloatTip");
    }

    /** Where the pointer lands on the sketch plane, or undefined when the ray misses it. */
    private planePoint(view: IView, event: PointerEvent): XYZ | undefined {
        return this.data.editor.node.plane.intersectRay(view.rayAt(event.offsetX, event.offsetY));
    }

    /** Takes the point a free drag measures from, before the frame can move out under it. */
    private grabFree(view: IView, event: PointerEvent): void {
        const point = this.planePoint(view, event);
        if (point === undefined) {
            this._freeGrab = undefined;
            return;
        }
        const plane = this.data.editor.node.plane;
        const travel = point.sub(plane.origin);
        this._freeGrab = {
            u: travel.dot(plane.xvec),
            v: travel.dot(plane.yvec),
            du: this._du,
            dv: this._dv,
            pivot: this.base,
        };
    }

    /** Puts the geometry back where the square's gesture found it, for a drag that is abandoned. */
    private restoreFree(): void {
        if (this._freeGrab === undefined) return;
        this._pivot = this._freeGrab.pivot;
        this.moveGeometry(this._freeGrab.du, this._freeGrab.dv);
    }

    protected override setCurrentValue(value: number): void {
        const handle = this.activeHandle;
        const turned = this.turned;
        // the square and the origin have no one value to set: `updateDrag` moves them
        // outright, and the base's "reset to nought" is answered there instead
        if (isPointDrag(handle)) return;
        const cos = Math.cos(turned);
        const sin = Math.sin(turned);
        switch (handle) {
            case "translateU": {
                // this arrow moves the frame along its own axis: the component across it stays
                const across = this.acrossMove();
                this._du = value * cos - across * sin;
                this._dv = value * sin + across * cos;
                break;
            }
            case "translateV": {
                const along = this.alongMove();
                this._du = along * cos - value * sin;
                this._dv = along * sin + value * cos;
                break;
            }
            case "rotate":
                this._degrees = value;
                break;
            default:
                this._scale = value;
                break;
        }
        const field = HANDLE_FIELDS[handle];
        if (field !== undefined) this.data.onFieldChange?.(field, value);
    }

    /**
     * The scale's nought is 1, not 0: the base's bare `setCurrentValue(0)` would zero it,
     * and with the scale at nought the preview collapses and the confirm goes with it. The
     * square and the origin carry no value — `restoreFree` has already put theirs back, and
     * `setCurrentValue` has nothing to say to them.
     */
    protected override resetValue(): void {
        if (this.activeHandle === "scale") {
            this.setCurrentValue(1);
            return;
        }
        this.setCurrentValue(0);
    }

    protected override get arrowHovered(): boolean {
        return this._hoveredHandle !== undefined;
    }
    protected override set arrowHovered(_value: boolean) {
        // the highlight is the handle's own color, drawn in the preview — nothing to set here
    }

    /**
     * The handles' own hover feedback. Without this none of them would light up, since the
     * base leaves the hook empty and only its own click path ever sets the flag. The arrow
     * length has to be built before the first hit test can size anything.
     */
    protected override onHover(view: IView, event: PointerEvent): void {
        if (this.arrowLength === undefined) this.refreshArrow(view);
        const hovered = this.handleAt(view, event);
        if (hovered === this._hoveredHandle) return;
        this._hoveredHandle = hovered;
        this.refresh();
    }

    /**
     * Confirming takes geometry as well as a value: with nothing selected there is nothing
     * to move, and no handles on screen to drag either. A scale dragged through zero is
     * refused here as the op refuses it — a negative one is a reflection, and the arcs it
     * would flip need the mirror's own answers.
     */
    protected override canConfirm(): boolean {
        return (
            this._sources.length > 0 &&
            this._base !== undefined &&
            this._scale > Precision.Float &&
            !isIdentityTransform(this.transform)
        );
    }

    /**
     * The base's own hit test measures against the one arrow it draws, which this session
     * suppresses — so it is answered from the four handles instead.
     */
    protected override isOverArrow(view: IView, event: PointerEvent): boolean {
        return this.handleAt(view, event) !== undefined;
    }

    /** The moved geometry first, then the handles it is moved with — the handles stack on top. */
    protected override buildPreview(): DragPreview {
        return { meshes: [...this.geometryMeshes(), ...this.handleMeshes()] };
    }

    /**
     * The glyphs' white is the look, not a surface to shade: lit, the fills would render grey
     * against the unlit outlines drawn beside them.
     */
    protected override previewUnlit(): boolean {
        return true;
    }

    /** The handles are what is being aimed at, so they must not hide behind the geometry. */
    protected override previewOnTop(): boolean {
        return true;
    }

    /**
     * The triad is pixel-sized like the base's arrow, but drawn as preview meshes — which
     * `refreshArrow` alone does not rebuild. Rebuild them on every camera change, or the
     * handles keep the size they were drawn at until the next hover happens to redraw them.
     */
    protected override onCameraChanged(view: IView): void {
        this.refreshTempShapes(view);
    }

    protected override onReady(): void {
        this.data.onReady?.(this);
    }

    protected override onCleanup(): void {
        this.clearSnapBadge();
        // the badges take pointer events again once nothing is being dragged, and the
        // sketch's own constraint symbols come back with them
        this.data.editor.annotations.inertConstraintSymbols = false;
        this.data.editor.annotations.suppressConstraintSymbols = false;
        this.data.onDone?.();
    }

    // ------------------------------------------------------------------ Click-move mode bookkeeping

    protected override enterMoveMode(view: IView, event: PointerEvent): void {
        this.moveMode = true;
        // the click path reaches here without a pointerDown, so the handle is frozen here too
        this._activeHandle = this._hoveredHandle;
        this.freezeAxis();
        if (this._activeHandle !== undefined && isPointDrag(this._activeHandle)) this.grabFree(view, event);
        super.enterMoveMode(view, event);
    }

    protected override finishMoveMode(view: IView): void {
        this.moveMode = false;
        // the gesture is over: from here the frame's own axes are what a fresh grab reads
        this._frozenAxis = undefined;
        this._freeGrab = undefined;
        super.finishMoveMode(view);
    }

    protected override exitMoveMode(view: IView): void {
        this.moveMode = false;
        this._frozenAxis = undefined;
        // the base resets an axis drag to nought; a square's nought is where it was taken hold
        // of, which is the one thing a bare `setCurrentValue(0)` cannot know
        this.restoreFree();
        this._freeGrab = undefined;
        super.exitMoveMode(view);
    }

    // ------------------------------------------------------------------ Events: a handle's, or the sketch's

    override pointerDown(view: IView, event: PointerEvent): void {
        // the hit test runs here rather than trusting the last hover: a click can land
        // straight on a handle with no move before it
        const hovered = this.handleAt(view, event);
        this._hoveredHandle = hovered;
        this.arrowGesture = this.moveMode || hovered !== undefined;
        if (this.arrowGesture) {
            this._activeHandle = hovered;
            // taken before the first value moves the frame out from under the gesture
            this.freezeAxis();
            if (this._activeHandle !== undefined && isPointDrag(this._activeHandle)) {
                this.grabFree(view, event);
            }
        }
        this.updateBadgeInterception(view, event);
        if (this.arrowGesture) {
            super.pointerDown(view, event);
            return;
        }
        this.data.picking.pointerDown(view, additivePick(event));
        this.syncSelection();
    }

    override pointerMove(view: IView, event: PointerEvent): void {
        // the base also runs the handles' hover feedback, which is wanted either way
        super.pointerMove(view, event);
        this.updateBadgeInterception(view, event);
        if (this.moveMode || this.arrowGesture) return;
        this.data.picking.pointerMove(view, additivePick(event));
    }

    override pointerUp(view: IView, event: PointerEvent): void {
        this.updateBadgeInterception(view, event);
        if (this.moveMode || this.arrowGesture) {
            super.pointerUp(view, event);
            this.arrowGesture = false;
            this._activeHandle = undefined;
            // a click that only opened the click-move-click gesture has not ended it —
            // `finishMoveMode` releases the freeze when the second click does
            if (!this.moveMode) {
                this._frozenAxis = undefined;
                this._freeGrab = undefined;
                this.clearSnapBadge();
            }
            // the sketch may have selected a box, or dragged a point and committed: its
            // redraw can leave the handles stale, so they go back up whatever it did
            this.syncSelection();
            return;
        }
        this._frozenAxis = undefined;
        this._freeGrab = undefined;
        this.data.picking.pointerUp(view, additivePick(event));
        this.syncSelection();
    }

    override pointerOut(view: IView, event: PointerEvent): void {
        super.pointerOut(view, event);
        this.data.picking.pointerOut?.(view, additivePick(event));
    }

    override mouseWheel(view: IView, event: WheelEvent): void {
        super.mouseWheel(view, event);
        this.data.picking.mouseWheel?.(view, event);
    }

    override keyDown(view: IView, event: KeyboardEvent): void {
        // Escape (out of the drag, then out of the command), Enter, and the digits that type
        // a value are the drag's. Deleting a picked curve is a sketch edit and has to reach
        // the sketch, which also changes what the transform applies to.
        if (event.key === "Delete" || event.key === "Backspace") {
            this.data.picking.keyDown(view, event);
            this.syncSelection();
            return;
        }
        super.keyDown(view, event);
    }

    /**
     * While a handle is being aimed at or moved, the sketch's floating constraint badges stop
     * taking pointer events. They stay drawn; only the interception goes, and only while this
     * lasts — one lying over a handle would take the press that grabs it and the browser would
     * never know the handle was under it (the offset's arrow does the same).
     */
    private updateBadgeInterception(view: IView, event: PointerEvent): void {
        this.data.editor.annotations.inertConstraintSymbols =
            this.moveMode || this.arrowGesture || this.handleAt(view, event) !== undefined;
    }

    // ------------------------------------------------------------------ Following the selection

    /**
     * Re-reads the selection and, when it moved, re-anchors the triad and redraws the handles
     * and the preview. This is what makes the handles appear the moment a curve is picked (the
     * sketch's own click path did the picking) and follow every later box, add or delete. The
     * accumulated values are kept across a change of selection, as Onshape keeps them.
     */
    private syncSelection(): void {
        const sources = this.data.editor.selectedEntityIds();
        const base = transformBase(this.data.editor.solver, sources);
        if (sameSelection(sources, this._sources) && samePoint(base, this._base)) return;
        this._sources = sources;
        this._base = base;
        this.refresh();
    }

    // ------------------------------------------------------------------ Handles

    /** The triad's base in world space, or undefined when nothing is selected. */
    private baseWorld(): XYZ | undefined {
        const base = this.base;
        return base === undefined ? undefined : toWorld(this.data.editor.node.plane, ...base);
    }

    /** The turn the frame is drawn at, in radians. */
    private get turned(): number {
        return toStorageDatum(ConstraintKind.Angle, this._degrees);
    }

    /**
     * Where the frame sits and which way it faces: the selection's own centre, carried by the
     * move and turned by the rotation. The triad travels with the geometry it is transforming,
     * so what the user aims at stays where the geometry went rather than being left behind at
     * the place it started from — and a rotation shows as the frame itself having turned.
     */
    private frame(): { origin: XYZ; along: XYZ; across: XYZ } | undefined {
        const base = this.baseWorld();
        if (base === undefined) return undefined;
        const { xvec: x, yvec: y } = this.data.editor.node.plane;
        const cos = Math.cos(this.turned);
        const sin = Math.sin(this.turned);
        return {
            origin: base.add(x.multiply(this._du)).add(y.multiply(this._dv)),
            // the plane's axes as the rotation leaves them
            along: x.multiply(cos).add(y.multiply(sin)),
            across: x.multiply(-sin).add(y.multiply(cos)),
        };
    }

    /**
     * Where the four handles sit, on the frame above.
     *
     * The scale is not one of the things that moves them: the frame carries the move and the
     * turn, but a triad that grew with the geometry would stop being usable as a triad — the
     * arrows would walk out of the viewport at the very sizes where aiming matters.
     */
    private handles(): HandleGeometry[] {
        const frame = this.frame();
        if (frame === undefined) return [];
        // the origin comes after the marks rather than from `layoutHandles`, which is what the
        // glyphs are built from: this one has no glyph of its own — the disc below is drawn
        // where it sits, and drawn the same on the canonical frame either way
        return [...layoutHandles(frame, this.handleLength), originHandle(frame)];
    }

    private handleOf(role: TransformHandle): HandleGeometry | undefined {
        return this.handles().find((handle) => handle.role === role);
    }

    /**
     * The handle whose glyph the pointer is nearest, or undefined — the base's own hit test
     * only ever knows about one arrow, so the four are tested here and the nearest wins.
     */
    private handleAt(view: IView, event: PointerEvent): TransformHandle | undefined {
        return nearestHandle(this.handles(), (handle) => this.handleDistance(view, handle, event));
    }

    private handleDistance(view: IView, handle: HandleGeometry, event: PointerEvent): number {
        // the square is an area rather than a line, so anywhere on it counts — and it answers
        // with nought from inside, which is what keeps a press that lands on the mark itself
        // from being read as a press on whatever line happens to pass under it
        if (handle.role === "free") {
            const centre = view.worldToScreen(handle.start);
            const corner = view.worldToScreen(
                handle.start.add(
                    this.frame()?.along.multiply(this.handleLength * FREE_MARK_SIZE_RATIO) ?? XYZ.zero,
                ),
            );
            const half = Math.hypot(corner.x - centre.x, corner.y - centre.y);
            return Math.max(0, Math.hypot(event.offsetX - centre.x, event.offsetY - centre.y) - half);
        }
        // the dial is grabbed round its arc rather than at its centre, so measure along the
        // arc's line and the middle it wraps, since the glyph is taken as a whole
        if (handle.role !== "rotate") {
            const a = view.worldToScreen(handle.start);
            const b = view.worldToScreen(handle.end);
            return distanceToSegment(event.offsetX, event.offsetY, a, b);
        }
        const frame = this.frame();
        const facing = handle.origin.sub(handle.start).normalize();
        if (frame === undefined || facing === undefined) return Number.POSITIVE_INFINITY;
        // the mark reads as one glyph, so its middle counts as much as the band itself
        const centre = view.worldToScreen(handle.start);
        let best = distanceToSegment(event.offsetX, event.offsetY, centre, centre);
        const points = arcMidlinePoints(
            arcCentreOf(handle),
            facing,
            frame.along,
            frame.across,
            this.handleLength,
        );
        for (let i = 0; i + 1 < points.length; i++) {
            const a = view.worldToScreen(points[i]);
            const b = view.worldToScreen(points[i + 1]);
            best = Math.min(best, distanceToSegment(event.offsetX, event.offsetY, a, b));
        }
        return best;
    }

    /**
     * The frame, back to front: each handle as a white glyph with its dark outline — the
     * aimed-at one grown and washed with the accent — and the origin disc carried last.
     * On-top preview meshes share a render order, so within one preview the later a mesh is
     * displayed the higher it stacks: the layering here is nothing but array order.
     *
     * All of it is flat work on the sketch plane — outlines and discs, never solids. The
     * sketch is a drawing, and a handle standing off it in 3D would read as a body in the model
     * rather than as part of the tool; it is also what the arrows being *on* the plane buys,
     * since a solid cone seen edge-on from a near-top view disappears into a sliver.
     */
    private handleMeshes(): ShapeMeshData[] {
        const frame = this.frame();
        if (frame === undefined) return [];
        const { origin, along, across } = frame;
        const lit = this._activeHandle ?? this._hoveredHandle;
        // the glyphs were meshed at ARROW_LENGTH and are drawn at whatever the viewport sizes
        // them to; every dimension in them is a ratio of that length, so one scale is the whole
        // of the difference
        const scale = this.handleLength / ARROW_LENGTH;
        const meshes: ShapeMeshData[] = [];
        for (const handle of layoutHandles(CANONICAL_FRAME, ARROW_LENGTH)) {
            for (const mesh of this.cachedGlyph(handle, handle.role === lit)) {
                meshes.push(placeMesh(mesh, origin, along, across, scale));
            }
        }
        for (const mesh of this.cachedOriginDisc(lit === "origin")) {
            meshes.push(placeMesh(mesh, origin, along, across, scale));
        }
        return meshes;
    }

    /**
     * One glyph's meshes, meshed the first time it is asked for and handed back from then on.
     *
     * Every dimension a glyph is built from is a ratio of the frame's length, so the same glyph
     * on a longer frame is the same glyph scaled — one shape per handle and per aimed-at state,
     * placed by `placeMesh` rather than rebuilt. That is worth doing because meshing is not
     * cheap and this runs on every pointer move of a drag: measured on the OCCT kernel, the
     * thirteen faces came to about 11 ms a redraw, and seven of those milliseconds were the
     * five 32-sided discs. Meshed once, a redraw is a walk over a few hundred vertices.
     *
     * The aimed-at state is part of the key rather than a coat of paint applied afterwards: the
     * highlight is baked into the mesh colours, and only one glyph is ever at it.
     */
    private cachedGlyph(handle: HandleGeometry, lit: boolean): ShapeMeshData[] {
        return this.cachedMesh(`glyph:${handle.role}:${lit}`, () =>
            handleGlyphMeshes(handle, ARROW_LENGTH, CANONICAL_FRAME.along, CANONICAL_FRAME.across, lit),
        );
    }

    private cachedOriginDisc(lit: boolean): ShapeMeshData[] {
        return this.cachedMesh(`origin:${lit}`, () =>
            originDiscMeshes(
                CANONICAL_FRAME.origin,
                ARROW_LENGTH,
                CANONICAL_FRAME.along,
                CANONICAL_FRAME.across,
                lit,
            ),
        );
    }

    private cachedMesh(key: string, build: () => ShapeMeshData[]): ShapeMeshData[] {
        let meshes = this._glyphCache.get(key);
        if (meshes === undefined) {
            meshes = build();
            this._glyphCache.set(key, meshes);
        }
        return meshes;
    }

    /** The geometry as the current values would leave it, in the tone a proposal is drawn in. */
    private geometryMeshes(): EdgeMeshData[] {
        // nothing to preview for a value that could not be committed either — see `canConfirm`
        const base = this.base;
        if (base === undefined || this._scale <= Precision.Float) return [];
        if (isIdentityTransform(this.transform)) return [];
        const copies = transformPreview(this.data.editor.solver, this._sources, base, this.transform);
        return copies.map((copy) => {
            const mesh = sketchEntityMesh(this.data.editor, copy, TRANSFORM_PREVIEW_COLOR, "dash");
            mesh.lineWidth = TRANSFORM_PREVIEW_LINE_WIDTH;
            return mesh;
        });
    }
}
