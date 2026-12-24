// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type AsyncController,
    Combobox,
    command,
    type I18nKeys,
    type IDisposable,
    type IDocument,
    Id,
    type INode,
    type IStep,
    isReferenceGeometryNode,
    LENGTH_UNITS,
    type ParameterValue,
    Precision,
    PubSub,
    property,
    type Result,
    ShapeNode,
    ShapeTypes,
    type SnapResult,
    SubshapeSelectionHandler,
    UNITLESS,
    type VisualShapeData,
    VisualStates,
} from "@chili3d/core";
import type { CurvePatternFeatureData, PatternFeatureData, PatternOrientation } from "../features/feature";
import type { PatternPathFrames } from "../features/patternPath";
import { ParametricBodyNode } from "../parametricBodyNode";
import { PatternFeatureCommand } from "./patternCommandShared";
import {
    CallbackStep,
    CurvePatternPathPreview,
    PATTERN_SESSION_CURSOR,
    pathFramesFromPicks,
} from "./patternSession";
import { capturePatternPathSource } from "./patternSources";

const ORIENTATION_TANGENT: I18nKeys = "feature.pattern.orientation.tangent";
const ORIENTATION_LOCKED: I18nKeys = "feature.pattern.orientation.locked";

/**
 * The curve pattern command: the body, then the whole path in one multi-pick, then a ghost
 * preview the panel drives. The path's edge order in the store is the PICK order — the feature
 * sorts the edges into one end-to-end chain on every rebuild, so the command never has to ask
 * the user to click them in sequence.
 *
 * Equal spacing is the default and the distance field appears only when it is switched off
 * (Onshape's Equal spacing / Distance). A blank distance converges to the equal-spacing step as
 * soon as the path is known: the field and the ghosts then speak the same number, and a run
 * that never opened the preview still commits a resolvable value.
 */
@command({ key: "feature.patternCurve", icon: "icon-curveProject" })
export class CurvePatternFeatureCommand extends PatternFeatureCommand {
    protected readonly mode = "curve";
    protected readonly sessionTip: I18nKeys = "prompt.curvePatternPreview";

    /** Distance between instances along the path; read only when `equalSpacing` is off. */
    @property("feature.pattern.spacing", {
        unit: LENGTH_UNITS,
        dependencies: [{ property: "equalSpacing", value: false }],
    })
    get spacing(): ParameterValue {
        return this.getPrivateValue("spacing", "");
    }
    set spacing(value: ParameterValue) {
        this.setProperty("spacing", value, () => this.pushSessionValue(this.spacing, LENGTH_UNITS));
    }

    /** Evenly fill the path's length (the default) instead of stepping by `spacing`. */
    @property("feature.pattern.equalSpacing")
    get equalSpacing(): boolean {
        return this.getPrivateValue("equalSpacing", true);
    }
    set equalSpacing(value: boolean) {
        this.setProperty("equalSpacing", value, () => {
            this.curveSession?.setEqualSpacing(value);
            // The distance row just appeared; an empty field stands the preview on the
            // equal-spacing step so the first distance-mode ghost is a sensible one.
            if (!value && this.spacing === "") {
                const suggested = this.curveSession?.suggestedSpacing;
                if (suggested !== undefined) this.spacing = roundLength(suggested);
            }
        });
    }

    /** Follow the path's tangent (the default) or keep the seed's orientation. */
    @property("feature.pattern.orientation", {
        combobox: Combobox.from([ORIENTATION_TANGENT, ORIENTATION_LOCKED]),
    })
    get orientation(): I18nKeys {
        return this.getPrivateValue("orientation", ORIENTATION_TANGENT);
    }
    set orientation(value: I18nKeys) {
        this.setProperty("orientation", value, () =>
            this.curveSession?.setOrientation(this.orientationValue),
        );
    }

    private get orientationValue(): PatternOrientation {
        return this.orientation === ORIENTATION_LOCKED ? "locked" : "tangent";
    }

    /** The live preview, narrowed for the mode-specific pushes. */
    private get curveSession(): CurvePatternPathPreview | undefined {
        return this._session instanceof CurvePatternPathPreview ? this._session : undefined;
    }

    protected get draggedValue(): ParameterValue {
        return this.spacing;
    }
    protected set draggedValue(value: ParameterValue) {
        this.spacing = value;
    }

    protected sessionValue(_body: ParametricBodyNode): number {
        const resolved = this.resolveParameter(this.spacing, LENGTH_UNITS);
        return resolved.isOk ? resolved.value : 0;
    }

    /**
     * One combined step: multi-select the path edges while the ghosts follow the selection, then
     * the selection bar's confirm (or Enter) IS the commit. There is no separate preview step
     * and no second confirm — picking the curve shows the pattern, and finishing the pick ends
     * the command.
     */
    protected override referenceSteps(): IStep[] {
        return [new CallbackStep((document, controller) => this.pickPath(document, controller))];
    }

    /** The pick carries the preview — the base's preview step would be a second confirm. */
    protected override sessionSteps(): IStep[] {
        return [];
    }

    private async pickPath(
        document: IDocument,
        controller: AsyncController,
    ): Promise<SnapResult | undefined> {
        const body = this.stepDatas[0].nodes?.[0];
        if (!(body instanceof ParametricBodyNode)) return undefined;
        // `GetOrSelectNodeStep` returns an already-selected body without clearing, and a node
        // selection leaves any shapes selected beside it. Those are not path edges (a face
        // would reach the sorter as an IEdge), so the pick starts from an empty selection.
        document.selection.clearSelection();
        this.tintTargetBody();

        const watch = this.watchPathSelection(document, body);
        const handler = this.pathSelectionHandler(document, controller);
        try {
            await document.picker.pickAsync(
                handler,
                "prompt.select.path",
                controller,
                "selection",
                PATTERN_SESSION_CURSOR,
            );
        } finally {
            handler.dispose();
            watch.dispose();
        }
        if (controller.result?.status !== "success") return undefined;
        const shapes = this.settledPathShapes(document);
        return shapes === undefined
            ? undefined
            : { view: document.application.activeView!, shapes, type: "shape" };
    }

    /**
     * The picks the settle leaves behind, as a SNAPSHOT: `executeSteps` clears the selection on
     * its way out, and the commit reads this list. Undefined when nothing was picked.
     */
    private settledPathShapes(document: IDocument): VisualShapeData[] | undefined {
        const shapes = [...document.selection.getSelectedShapes()];
        return shapes.length === 0 ? undefined : shapes;
    }

    /**
     * The ghosts, kept in step with the live selection: every change re-measures the picked
     * chain, converges a blank distance, and reports the pattern's prompt once a path exists.
     * Disposing drops the subscription and the ghosts — the pick's teardown runs it either way.
     */
    private watchPathSelection(document: IDocument, body: ParametricBodyNode): IDisposable {
        const preview = new CurvePatternPathPreview(document, body, {
            count: this.resolvedCount(),
            spacing: this.spacing === "" ? 0 : this.sessionValue(body),
            equalSpacing: this.equalSpacing,
            orientation: this.orientationValue,
        });
        this._session = preview;
        const selection = document.selection;
        const update = () => {
            preview.setEdges(selection.getSelectedShapes());
            const suggested = preview.suggestedSpacing;
            if (!this.equalSpacing && this.spacing === "" && suggested !== undefined) {
                this.spacing = roundLength(suggested);
            }
            // Once the edges make a path, the bar asks for the pattern's numbers, not the pick.
            if (preview.frames !== undefined) PubSub.default.pub("statusBarTip", this.sessionTip);
        };
        selection.onShapeChanged.sub(update);
        return {
            dispose: () => {
                selection.onShapeChanged.remove(update);
                this._session = undefined;
                preview.dispose();
            },
        };
    }

    /**
     * The path pick's handler: kernel edges only. A mesh node's display edges are not a
     * candidate — its sub-shapes have no curve to measure.
     */
    private pathSelectionHandler(document: IDocument, controller: AsyncController): SubshapeSelectionHandler {
        const handler = new SubshapeSelectionHandler(document, ShapeTypes.edge, true, controller, undefined, {
            allow: (node: INode) => node instanceof ShapeNode && !isReferenceGeometryNode(node),
        });
        handler.selectedState = VisualStates.edgeSelected;
        handler.highlightState = VisualStates.edgeHighlight;
        return handler;
    }

    /** The panel's count resolved; the field's own default stands in when it does not. */
    private resolvedCount(): number {
        const count = this.resolveParameter(this.count, UNITLESS);
        return count.isOk ? count.value : 3;
    }

    protected override validateParams(): boolean {
        if (!super.validateParams()) return false;
        // The path is checked in BOTH distribution modes: equal spacing needs a connected
        // chain too, and the selection bar settles without consulting the preview (a run with
        // no ghosts on screen would otherwise commit a path whose first rebuild fails).
        const frames = this.runPathFrames();
        if (!this.pathIsValid(frames)) return false;
        return this.equalSpacing || this.distanceIsValid(frames);
    }

    private pathIsValid(frames: Result<PatternPathFrames> | undefined): boolean {
        if (frames === undefined || frames.isOk) return true;
        PubSub.default.pub("showToast", "error.default:{0}", frames.error);
        return false;
    }

    private distanceIsValid(frames: Result<PatternPathFrames> | undefined): boolean {
        const spacing = this.resolveParameter(this.spacing, LENGTH_UNITS);
        if (!spacing.isOk || spacing.value <= 0) {
            PubSub.default.pub("showToast", "error.default:{0}", "Invalid pattern spacing");
            return false;
        }
        const count = this.resolveParameter(this.count, UNITLESS);
        if (
            frames?.isOk === true &&
            count.isOk &&
            pathOverruns(frames.value.length, count.value, spacing.value)
        ) {
            PubSub.default.pub(
                "showToast",
                "error.default:{0}",
                "Pattern path is too short for the count and spacing",
            );
            return false;
        }
        return true;
    }

    /** The picks' live path — the commit's own measurement of what it is about to store. */
    private runPathFrames(): Result<PatternPathFrames> | undefined {
        const body = this.stepDatas[0].nodes?.[0];
        return body instanceof ParametricBodyNode
            ? pathFramesFromPicks(body, this.stepDatas[1]?.shapes ?? [])
            : undefined;
    }

    protected buildFeature(_body: ParametricBodyNode): PatternFeatureData | undefined {
        const source = capturePatternPathSource(this.stepDatas[1]?.shapes ?? []);
        if (source === undefined) {
            PubSub.default.pub("showToast", "error.default:{0}", "Select the path edges on one body");
            return undefined;
        }
        return {
            id: Id.generate(),
            type: "pattern",
            mode: "curve",
            path: source,
            count: this.count,
            equalSpacing: this.equalSpacing,
            orientation: this.orientationValue,
            // Equal spacing ignores the distance; keeping a value nothing reads would make the
            // stored feature lie about which number placed its copies.
            ...(this.equalSpacing ? {} : { spacing: this.spacing }),
            ...(this.merge ? {} : { merge: false }),
        } satisfies CurvePatternFeatureData;
    }
}

/** A converged auto spacing: the same 1e-6 rounding the linear pattern's default keeps. */
function roundLength(value: number): number {
    return Math.round(value * 1e6) / 1e6;
}

/** Whether fixed spacing runs the last instance past the path's far end. */
function pathOverruns(length: number, count: number, spacing: number): boolean {
    return (count - 1) * spacing > length + Precision.Distance;
}
