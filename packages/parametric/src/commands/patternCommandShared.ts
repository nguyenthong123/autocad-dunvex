// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type AsyncController,
    type BoundingBox,
    GetOrSelectNodeStep,
    type I18nKeys,
    type IDocument,
    type IEdge,
    type INode,
    type IStep,
    isSameShapeData,
    LineEdgeFilter,
    MultistepCommand,
    type ParameterValue,
    PubSub,
    property,
    SelectShapeStep,
    ShapeTypes,
    Transaction,
    UNITLESS,
    type UnitSpec,
    type VisualShapeData,
    VisualStates,
    type XYZ,
} from "@chili3d/core";
import type { PatternFeatureData, PatternLineSource } from "../features/feature";
import { ParametricBodyNode } from "../parametricBodyNode";
import {
    type PatternLine,
    type PatternPanelSink,
    PatternSessionStep,
    type PatternStepHandler,
} from "./patternSession";
import { capturePatternLineSource } from "./patternSources";

/**
 * The shared flow of the three pattern commands: pick the parametric body (or take the selected
 * one), pick the geometry the pattern runs along — the direction for a linear pattern, the
 * rotation axis for a circular one, the whole path for a curve one — then preview the copies
 * until the confirm control (or Enter) commits the feature or ESC cancels with nothing written.
 * How that preview edits is the mode's own: a linear pattern puts an arrow per direction on the
 * canvas, each dragging its spacing while the panel follows; a circular one adds a turn-handle
 * drag session whose hand writes the panel back; a curve one has no single axis to drag, so its
 * numbers stay on the panel and its ghosts ride the path pick itself (one step, one confirm).
 * The reference is stored as a live one (source-local fingerprint plus the tracked id when the
 * source carries one), so editing or moving the source re-aims the copies on rebuild;
 * count/spacing/angle/merge ride on the options panel (and the feature row afterwards), skip on
 * the feature row.
 *
 * A linear pattern is one-directional unless the panel's direction-2 checkbox is ticked:
 * ticking it asks for a second line edge and folds that direction into the live preview; with
 * nothing ticked the panel shows no count2/spacing2 pair and the commit carries no second
 * direction at all.
 *
 * A curve pattern's path is picked in ONE multi-select (the selection bar confirms it) and
 * stored in click order — the feature sorts the edges into one end-to-end chain on rebuild, so
 * the command never asks the user to click them in sequence.
 *
 * No new body and no boolean scope — a pattern appends to the chain of the body it is applied
 * to, exactly as a mirror does.
 */
export abstract class PatternFeatureCommand extends MultistepCommand {
    protected abstract readonly mode: "linear" | "circular" | "curve";
    /** The session step's prompt — the number its handle drags names it. */
    protected abstract readonly sessionTip: I18nKeys;

    /** The live preview/session, registered through the step data's `onReady`/`onDone`. */
    protected _session: PatternPanelSink | undefined;
    /** Takes the run's translucent tint away again (see `tintTargetBody`). */
    private _untintTarget: (() => void) | undefined;
    /** Set while the drag session's settled value is written back, so the setter does not echo it. */
    protected _syncingFromSession = false;

    /** Fuse every copy into the input (the default) or keep the pattern an unmerged compound. */
    @property("option.command.merge")
    get merge(): boolean {
        return this.getPrivateValue("merge", true);
    }
    set merge(value: boolean) {
        this.setProperty("merge", value);
    }

    /** Total instances, original included — a whole number of at least 2 (the feature re-checks). */
    @property("common.count", { unit: UNITLESS })
    get count(): ParameterValue {
        return this.getPrivateValue("count", 3);
    }
    set count(value: ParameterValue) {
        this.setProperty("count", value, () => {
            if (this._syncingFromSession) return;
            const resolved = this.resolveParameter(this.count, UNITLESS);
            if (resolved.isOk) this._session?.setCount(resolved.value);
        });
    }

    /** The panel field the drag edits — the spacing of a linear, the angle of a circular. */
    protected abstract get draggedValue(): ParameterValue;
    protected abstract set draggedValue(value: ParameterValue);

    /** The value the session opens with, resolved; 0 when the field's expression does not. */
    protected abstract sessionValue(body: ParametricBodyNode): number;

    protected override getSteps(): IStep[] {
        // Direction 2 is not a step: a linear pattern opens single-directional and the
        // panel's checkbox asks for the second edge only once it is ticked.
        return [this.bodyStep(), ...this.referenceSteps(), ...this.sessionSteps()];
    }

    /** The body the run patterns — taken from the selection or picked as a node. */
    protected bodyStep(): IStep {
        return new GetOrSelectNodeStep("prompt.select.models", {
            filter: { allow: (node: INode) => node instanceof ParametricBodyNode },
        });
    }

    /**
     * The preview step the line modes append after their edge pick. A mode whose pick already
     * carries its preview (the curve) returns none — the pick itself commits.
     */
    protected sessionSteps(): IStep[] {
        return [
            new PatternSessionStep(this.sessionTip, (document, controller) =>
                this.createSession(document, controller),
            ),
        ];
    }

    /**
     * The pick(s) between the body and the preview: one line edge for the line modes, the whole
     * path for a curve. Every mode keeps the picks selected — the session opens on their live
     * geometry — and swaps the body's node-selected outline for the translucent face tint, so
     * the edges this step asks for are the only bright outlines on the canvas.
     */
    protected referenceSteps(): IStep[] {
        return [
            new SelectShapeStep(
                ShapeTypes.edge,
                this.mode === "linear" ? "prompt.select.lineEdge" : "prompt.select.axis",
                {
                    shapeFilter: new LineEdgeFilter(),
                    keepSelection: true,
                    highlightState: VisualStates.edgeHighlight,
                    selectedState: VisualStates.edgeSelected,
                    beforeSelection: () => this.tintTargetBody(),
                },
            ),
        ];
    }

    /**
     * The picks any pattern session opens on: the picked body, the reference edge's LIVE world
     * line (the stored fingerprint path stays the commit's), and the panel count resolved.
     * Undefined when the picks cannot be read — the step then aborts the run rather than open
     * on a guessed frame.
     */
    protected sessionPreamble(): { body: ParametricBodyNode; line: PatternLine; count: number } | undefined {
        const body = this.stepDatas[0].nodes?.[0];
        if (!(body instanceof ParametricBodyNode)) return undefined;
        const line = this.worldLine(1);
        if (line === undefined) return undefined;
        const count = this.resolveParameter(this.count, UNITLESS);
        // An unresolvable count previews as the field's own default; the commit's
        // validateParams is what reports the expression.
        return { body, line, count: count.isOk ? count.value : 3 };
    }

    /**
     * The preview step's handler — the line modes' own (a linear's ghost preview, a circular's
     * drag session). The curve has no such step: its pick carries the preview.
     */
    protected createSession(
        _document: IDocument,
        _controller: AsyncController,
    ): PatternStepHandler | undefined {
        return undefined;
    }

    /** The picked edge of step `stepIndex` as a world line (see `PatternLine`). */
    protected worldLine(stepIndex: number): PatternLine | undefined {
        const data = this.stepDatas[stepIndex]?.shapes?.[0];
        return data === undefined ? undefined : worldLineOf(data);
    }

    /** Pushes a panel value into the live session; an unresolvable expression is not pushed. */
    protected pushSessionValue(value: ParameterValue, unit: UnitSpec): void {
        if (this._syncingFromSession) return;
        const resolved = this.resolveParameter(value, unit);
        if (resolved.isOk) this._session?.setValue(resolved.value);
    }

    /** The number the drag settled lands on the panel field — guarded against the echo. */
    protected syncFromSession(value: number): void {
        this.withoutEcho(() => (this.draggedValue = value));
    }

    /** The count a badge dialog settled lands on the panel field — guarded the same way. */
    protected syncCountFromSession(count: number): void {
        this.withoutEcho(() => (this.count = count));
    }

    /** Runs a panel write that CAME from the live session, so it is not pushed back into it. */
    protected withoutEcho(apply: () => void): void {
        this._syncingFromSession = true;
        try {
            apply();
        } finally {
            this._syncingFromSession = false;
        }
    }

    protected override executeMainTask(): void {
        const body = this.stepDatas[0].nodes?.[0];
        if (!(body instanceof ParametricBodyNode)) {
            PubSub.default.pub("showToast", "error.default:{0}", "Select a parametric body");
            return;
        }
        const feature = this.buildFeature(body);
        if (feature === undefined) return;
        if (!this.validateParams()) return;

        Transaction.execute(this.document, "excute feature.pattern", () => {
            body.setFeaturesEmitShapeChanged([...body.features, feature]);
            this.document.visual.update();
        });
    }

    /**
     * The feature the picks describe, or undefined (after its own toast) when they do not. The
     * line modes read the one edge their step picked; a curve reads the whole path.
     */
    protected abstract buildFeature(body: ParametricBodyNode): PatternFeatureData | undefined;

    /** The picked edge of step 1 as a live reference, toasting the run when it did not come. */
    protected lineSourceOrToast(): PatternLineSource | undefined {
        const source = this.lineSource(1);
        if (source === undefined) {
            PubSub.default.pub("showToast", "error.default:{0}", "Select a line edge");
        }
        return source;
    }

    /**
     * The options-panel values checked at commit time — a bad one toasts and aborts rather
     * than standing a feature up to fail its first rebuild. The base checks the count; the
     * modes add their spacing/angle.
     */
    protected validateParams(): boolean {
        const count = this.resolveParameter(this.count, UNITLESS);
        if (!count.isOk || !Number.isInteger(count.value) || count.value < 2) {
            PubSub.default.pub(
                "showToast",
                "error.default:{0}",
                "Pattern count must be a whole number of at least 2",
            );
            return false;
        }
        return true;
    }

    /** The picked edge of step `stepIndex` as a live reference (see `capturePatternLineSource`). */
    protected lineSource(stepIndex: number): PatternLineSource | undefined {
        const data = this.stepDatas[stepIndex]?.shapes?.[0];
        return data === undefined ? undefined : capturePatternLineSource(data);
    }

    /**
     * Swaps the target body's node-selected outline for the translucent face tint, for this
     * run only: the edge the next step asks for is then the only bright outline on the
     * canvas. A node selection lights every edge in the same colour a pick uses, so without
     * the swap there is no telling which edge the pattern was aimed at.
     */
    protected tintTargetBody(): void {
        const node = this.stepDatas[0]?.nodes?.[0];
        const visual = node === undefined ? undefined : this.document.visual.context.getVisual(node);
        if (visual === undefined) return;
        const highlighter = this.document.visual.highlighter;
        highlighter.removeState(visual, VisualStates.edgeSelected, ShapeTypes.shape);
        highlighter.addState(visual, VisualStates.faceTransparent, ShapeTypes.shape);
        // Held as the undo itself, not as the visual: the teardown must not have to find the
        // document again (the view may be gone by then).
        this._untintTarget = () =>
            highlighter.removeState(visual, VisualStates.faceTransparent, ShapeTypes.shape);
    }

    /**
     * Puts the selection back the way the preview had it. A CANCELLED pick clears everything,
     * node selection included; the body comes back and is re-tinted, because re-selecting it
     * lights the outline this run had swapped for the tint.
     */
    protected restoreSelection(reference: VisualShapeData[], nodes: readonly INode[]): void {
        if (this._session === undefined) return;
        const selection = this.document.selection;
        if (nodes.length > 0 && selection.getSelectedNodes().length === 0) {
            selection.setSelectedNodes([...nodes], false);
            this.tintTargetBody();
        }
        const edges = [...reference];
        for (const picked of selection.getSelectedShapes()) {
            if (!edges.some((edge) => isSameShapeData(edge, picked))) edges.push(picked);
        }
        selection.setSelectedShapes(edges, VisualStates.edgeSelected, false);
    }

    /** Takes the run's tint away — the node selection's own state is cleared with the run. */
    protected override afterExecute(): void {
        this._untintTarget?.();
        this._untintTarget = undefined;
        super.afterExecute();
    }
}

/** A picked edge as the world line the preview reads — the live geometry, not the stored ref. */
export function worldLineOf(data: VisualShapeData): PatternLine | undefined {
    const edge = data.shape as unknown as IEdge;
    const direction = edge.endPoint().sub(edge.startPoint()).normalize();
    if (direction === undefined) return undefined;
    return {
        point: data.transform.ofPoint(edge.startPoint()),
        direction: data.transform.ofVector(direction),
    };
}

/** The body's extent along `direction` — the spread of its bounding-box corners projected on it. */
export function extentAlong(box: BoundingBox, direction: XYZ): number {
    let min = Infinity;
    let max = -Infinity;
    for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
            for (const z of [box.min.z, box.max.z]) {
                const projection = x * direction.x + y * direction.y + z * direction.z;
                min = Math.min(min, projection);
                max = Math.max(max, projection);
            }
        }
    }
    return max - min;
}
