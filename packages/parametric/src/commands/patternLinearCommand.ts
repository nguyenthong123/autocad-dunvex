// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    AsyncController,
    command,
    type I18nKeys,
    type IDocument,
    Id,
    isReferenceGeometryNode,
    isSameShapeData,
    LENGTH_UNITS,
    LineEdgeFilter,
    type ParameterValue,
    PubSub,
    property,
    ShapeNode,
    ShapeTypes,
    UNITLESS,
    type VisualShapeData,
    VisualStates,
    type XYZ,
} from "@chili3d/core";
import type { LinearPatternFeatureData, PatternFeatureData, PatternLineSource } from "../features/feature";
import { ParametricBodyNode } from "../parametricBodyNode";
import { extentAlong, PatternFeatureCommand, worldLineOf } from "./patternCommandShared";
import { PATTERN_SESSION_CURSOR, PatternPreviewHandler, type PatternStepHandler } from "./patternSession";
import { capturePatternLineSource } from "./patternSources";

@command({ key: "feature.patternLinear", icon: "icon-array" })
export class LinearPatternFeatureCommand extends PatternFeatureCommand {
    protected readonly mode = "linear";
    protected readonly sessionTip: I18nKeys = "prompt.patternPreview";

    /**
     * Copy pitch along the direction. Empty means auto: the body's extent along the picked
     * direction plus a fifth (`defaultSpacing`). The preview's start converges it — the panel
     * is written the concrete value, so the field and the ghosts speak one number — and only
     * a run that never opened the preview still falls back to it here.
     */
    @property("feature.pattern.spacing", { unit: LENGTH_UNITS })
    get spacing(): ParameterValue {
        return this.getPrivateValue("spacing", "");
    }
    set spacing(value: ParameterValue) {
        this.setProperty("spacing", value, () => this.pushSessionValue(this.spacing, LENGTH_UNITS));
    }

    /**
     * The second-direction switch starts OFF on every run: it is an intent for THIS array,
     * not an option to be remembered. The options cache (`CancelableCommand.saveProperties`)
     * would otherwise restore the last run's state and the preview would open straight into
     * a second-direction pick.
     */
    protected override beforeExecute(): void {
        super.beforeExecute();
        this.direction2Enabled = false;
    }

    protected get draggedValue(): ParameterValue {
        return this.spacing;
    }
    protected set draggedValue(value: ParameterValue) {
        this.spacing = value;
    }

    protected sessionValue(body: ParametricBodyNode): number {
        if (this.spacing === "") {
            const direction = this.worldLine(1)?.direction;
            if (direction !== undefined) this.spacing = this.defaultSpacing(body, direction);
        }
        if (this.spacing === "") return 0;
        const resolved = this.resolveParameter(this.spacing, LENGTH_UNITS);
        return resolved.isOk ? resolved.value : 0;
    }

    // ------------------------------------------------------------------ Direction 2

    /**
     * The panel's second-direction switch. Off by default, so a plain run is one row of
     * copies; ticking it asks for the second line edge — at once when the preview is up, or
     * as soon as the preview opens when it was ticked during the earlier picks — and the
     * pattern becomes a grid. Unticking it drops the direction again, ghosts and all.
     */
    @property("feature.pattern.direction2")
    get direction2Enabled(): boolean {
        return this.getPrivateValue("direction2Enabled", false);
    }
    set direction2Enabled(value: boolean) {
        this.setProperty("direction2Enabled", value, () => {
            if (value) void this.beginDirection2Pick();
            else this.dropDirection2();
        });
    }

    /**
     * Whether a second direction has actually been picked — the flag the panel's dependencies
     * read to show the count2/spacing2 pair. The switch alone is not enough: until its pick
     * comes back there is no direction for the pair to act on.
     */
    get hasDirection2(): boolean {
        return this.getPrivateValue("hasDirection2", false);
    }
    private set hasDirection2(value: boolean) {
        this.setProperty("hasDirection2", value);
    }

    /** The second direction's picked edge and its live ref, once its pick came back. */
    private _direction2Pick: VisualShapeData | undefined;
    private _direction2Source: PatternLineSource | undefined;
    /** The edges selected when the second-direction pick started — the first direction's reference. */
    private _direction2Reference: VisualShapeData[] = [];
    /** The nested pick's controller, so unticking (or closing the preview) cancels it. */
    private _direction2Controller: AsyncController | undefined;

    /** Instances along Direction 2, the original row included — a whole number of at least 2. */
    @property("feature.pattern.count2", {
        unit: UNITLESS,
        dependencies: [{ property: "hasDirection2", value: true }],
    })
    get count2(): ParameterValue {
        return this.getPrivateValue("count2", 2);
    }
    set count2(value: ParameterValue) {
        this.setProperty("count2", value, () => {
            const resolved = this.resolveParameter(this.count2, UNITLESS);
            if (resolved.isOk) this.previewSession?.setCount2(resolved.value);
        });
    }

    /** Copy pitch along Direction 2. Empty means auto — converged the way `spacing` is. */
    @property("feature.pattern.spacing2", {
        unit: LENGTH_UNITS,
        dependencies: [{ property: "hasDirection2", value: true }],
    })
    get spacing2(): ParameterValue {
        return this.getPrivateValue("spacing2", "");
    }
    set spacing2(value: ParameterValue) {
        this.setProperty("spacing2", value, () => this.pushSessionValue2());
    }

    /** The live preview, narrowed for the direction-2 pushes. */
    private get previewSession(): PatternPreviewHandler | undefined {
        return this._session instanceof PatternPreviewHandler ? this._session : undefined;
    }

    /** The last step's handler: the ghost preview the panel drives. */
    protected override createSession(
        document: IDocument,
        controller: AsyncController,
    ): PatternStepHandler | undefined {
        const preamble = this.sessionPreamble();
        if (preamble === undefined) return undefined;
        const { body, line, count } = preamble;
        return new PatternPreviewHandler(document, controller, {
            body,
            line,
            count,
            value: this.sessionValue(body),
            onValue: (value) => this.syncFromSession(value),
            onValue2: (value) => this.withoutEcho(() => (this.spacing2 = value)),
            onReady: (handler) => {
                this._session = handler;
            },
            // Ticked before the preview existed, the switch had nowhere to pick. It may only
            // pick once the session's own pick has installed the handler — starting here, in
            // `createSession`, would have the outer pick install OVER the nested one, which
            // would never see a click and would leave a dead handler behind on teardown.
            onOpened: () => {
                if (this.direction2Enabled) void this.beginDirection2Pick();
            },
            onDone: () => {
                this._session = undefined;
                // A second-direction pick still open when the preview closes goes with it.
                this._direction2Controller?.cancel();
                this._direction2Controller = undefined;
            },
        });
    }

    /**
     * The second-direction pick, nested inside the preview's session. Only a live preview can
     * host it — before the session opens the switch is just remembered. The picker swaps the
     * event handler for the duration and puts the preview's back afterwards, so the ghosts
     * stay up and the confirm bar is untouched (a click finishes this single pick).
     */
    private async beginDirection2Pick(): Promise<void> {
        const body = this.stepDatas[0]?.nodes?.[0];
        if (this._direction2Source !== undefined || this._direction2Controller !== undefined) return;
        if (!(body instanceof ParametricBodyNode) || this.previewSession === undefined) return;

        const controller = new AsyncController();
        this._direction2Controller = controller;
        // The first direction's edge is still selected (its step keeps it) and a pick reports
        // the selection — so the SHAPES go before the nested pick and come back after it. The
        // node's tint is not touched: it is what says which body the preview is patterning.
        const selection = this.document.selection;
        const reference = selection.getSelectedShapes();
        const nodes = selection.getSelectedNodes();
        this._direction2Reference = reference;
        selection.setSelectedShapes([], VisualStates.edgeSelected, false);
        try {
            const shapes = await this.document.picker.pickShape("prompt.select.direction2Edge", controller, {
                shapeType: ShapeTypes.edge,
                shapeFilter: new LineEdgeFilter(),
                nodeFilter: { allow: (node) => node instanceof ShapeNode && !isReferenceGeometryNode(node) },
                highlightState: VisualStates.edgeHighlight,
                selectedState: VisualStates.edgeSelected,
            });
            // Enter/Space with nothing picked is the old step's "skip": no second direction,
            // and the preview stays open for its own Enter. Committing here would land the
            // pattern with values the user has had no chance to adjust.
            if (controller.result?.status !== "success" || shapes[0] === undefined) {
                this.direction2Enabled = false;
                return;
            }
            this.applyDirection2(shapes[0], body);
        } finally {
            if (this._direction2Controller === controller) this._direction2Controller = undefined;
            // The picker hung its own listeners on this controller; they hold the selection
            // handler and the document, so the controller is let go with the pick.
            controller.dispose();
            if (this._session !== undefined) {
                this.restoreSelection(reference, nodes);
                // The nested pick cleared the status tip and the cursor on its way out; the
                // preview's own both come back.
                PubSub.default.pub("statusBarTip", this.sessionTip);
                PubSub.default.pub("viewCursor", PATTERN_SESSION_CURSOR);
            }
        }
    }

    /** Drops the second direction: a pending pick is cancelled and the ghosts fall back to one row. */
    private dropDirection2(): void {
        this._direction2Controller?.cancel();
        this._direction2Controller = undefined;
        const picked = this._direction2Pick;
        const reference = this._direction2Reference;
        this._direction2Pick = undefined;
        this._direction2Source = undefined;
        this._direction2Reference = [];
        // The edge the pick selected is not a reference any more; left in the selection it
        // would be read as one (and restored beside the first direction) by the next pick.
        // The first direction's own edge stays even when the two picks are the same edge.
        if (picked !== undefined) this.deselectShape(picked, reference);
        if (!this.hasDirection2) return;
        this.hasDirection2 = false;
        this.previewSession?.setDirection2(undefined);
    }

    /** Takes one picked sub-shape out of the selection, unless it is also a kept reference. */
    private deselectShape(shape: VisualShapeData, keep: readonly VisualShapeData[]): void {
        const selection = this.document.selection;
        const selected = selection.getSelectedShapes();
        const rest = selected.filter(
            (x) => !isSameShapeData(x, shape) || keep.some((edge) => isSameShapeData(edge, x)),
        );
        if (rest.length === selected.length) return;
        selection.setSelectedShapes(rest, VisualStates.edgeSelected, false);
    }

    /** Folds a picked second edge into the panel and the live preview. */
    private applyDirection2(pick: VisualShapeData, body: ParametricBodyNode): void {
        const source = capturePatternLineSource(pick);
        const line = worldLineOf(pick);
        if (source === undefined || line === undefined) {
            this.direction2Enabled = false;
            return;
        }
        this._direction2Pick = pick;
        this._direction2Source = source;
        this.hasDirection2 = true;
        const value = this.direction2Value(body);
        this.previewSession?.setDirection2(line, this.resolvedCount2(), value);
        // The auto spacing is converged onto the panel only after the session already holds
        // it: writing it first would push into a preview with no second direction yet and
        // ghost the single row once for nothing. The matching push is a no-op.
        if (this.spacing2 === "") this.spacing2 = value;
    }

    /**
     * Direction 2's count, resolved — the field's default stands in for an expression that
     * does not resolve; the commit's validation reports it.
     */
    private resolvedCount2(): number {
        const count2 = this.resolveParameter(this.count2, UNITLESS);
        return count2.isOk ? count2.value : 2;
    }

    /**
     * The panel's spacing2 push — an unresolvable expression, or the drag's own echo, never
     * reaches the preview.
     */
    private pushSessionValue2(): void {
        if (this._syncingFromSession) return;
        const resolved = this.resolveParameter(this.spacing2, LENGTH_UNITS);
        if (resolved.isOk) this.previewSession?.setValue2(resolved.value);
    }

    /** Direction 2's opening spacing — its own extent rule off its own picked edge. */
    private direction2Value(body: ParametricBodyNode): number {
        if (this.spacing2 === "") {
            const direction =
                this._direction2Pick === undefined ? undefined : worldLineOf(this._direction2Pick)?.direction;
            return direction === undefined ? 0 : this.defaultSpacing(body, direction);
        }
        const resolved = this.resolveParameter(this.spacing2, LENGTH_UNITS);
        return resolved.isOk ? resolved.value : 0;
    }

    protected override validateParams(): boolean {
        if (!super.validateParams()) return false;
        if (this.spacing !== "") {
            const spacing = this.resolveParameter(this.spacing, LENGTH_UNITS);
            if (!spacing.isOk || spacing.value === 0) {
                PubSub.default.pub("showToast", "error.default:{0}", "Invalid pattern spacing");
                return false;
            }
        }
        if (this._direction2Source === undefined) return true;

        // Direction 2 picked: its pair must hold, and it must not march the way direction 1
        // already does — a parallel second direction only stacks copies on the first
        // direction's own seats (the feature layer builds that overlap without a complaint;
        // the command refuses it as a mistake, not a grid).
        const count2 = this.resolveParameter(this.count2, UNITLESS);
        if (!count2.isOk || !Number.isInteger(count2.value) || count2.value < 2) {
            PubSub.default.pub(
                "showToast",
                "error.default:{0}",
                "Pattern count 2 must be a whole number of at least 2",
            );
            return false;
        }
        if (this.spacing2 !== "") {
            const spacing2 = this.resolveParameter(this.spacing2, LENGTH_UNITS);
            if (!spacing2.isOk || spacing2.value === 0) {
                PubSub.default.pub("showToast", "error.default:{0}", "Invalid pattern spacing 2");
                return false;
            }
        }
        const line1 = this.worldLine(1);
        const line2 = this._direction2Pick === undefined ? undefined : worldLineOf(this._direction2Pick);
        if (line1 !== undefined && line2 !== undefined && line1.direction.isParallelTo(line2.direction)) {
            PubSub.default.pub(
                "showToast",
                "error.default:{0}",
                "Direction 2 must not be parallel to direction 1",
            );
            return false;
        }
        return true;
    }

    protected buildFeature(body: ParametricBodyNode): PatternFeatureData | undefined {
        const source = this.lineSourceOrToast();
        return source === undefined ? undefined : this.feature(body, source);
    }

    protected feature(body: ParametricBodyNode, source: PatternLineSource): LinearPatternFeatureData {
        const source2 = this._direction2Source;
        return {
            id: Id.generate(),
            type: "pattern",
            mode: "linear",
            direction: source,
            count: this.count,
            spacing:
                this.spacing === "" ? this.defaultSpacing(body, this.worldLine(1)?.direction) : this.spacing,
            // The contract: direction2 set means count2 and spacing2 come along — the trio
            // appears together or not at all.
            ...(source2 !== undefined
                ? {
                      direction2: source2,
                      count2: this.count2,
                      spacing2:
                          this.spacing2 === ""
                              ? this.defaultSpacing(
                                    body,
                                    this._direction2Pick === undefined
                                        ? undefined
                                        : worldLineOf(this._direction2Pick)?.direction,
                                )
                              : this.spacing2,
                  }
                : {}),
            ...(this.merge ? {} : { merge: false }),
        };
    }

    /**
     * The spacing a pattern opens with: the body's extent along the picked direction plus a
     * fifth, so the first copy lands clear of the original; 50mm when the extent degenerates.
     *
     * The direction arrives in WORLD space (the pick carries its own node's transform) and
     * is carried into the body's own frame before the extent is measured: an edge picked on
     * ANOTHER, rotated node would otherwise be projected onto the wrong local axis, or
     * degenerate to the fallback.
     */
    private defaultSpacing(body: ParametricBodyNode, worldDirection: XYZ | undefined): number {
        const direction =
            worldDirection && body.worldTransform().invert()?.ofVector(worldDirection).normalize();
        const shape = body.shape;
        if (direction === undefined || !shape.isOk) return 50;
        const extent = extentAlong(shape.value.boundingBox(), direction);
        return extent > 1e-6 ? Math.round(extent * 1.2 * 1e6) / 1e6 : 50;
    }
}
