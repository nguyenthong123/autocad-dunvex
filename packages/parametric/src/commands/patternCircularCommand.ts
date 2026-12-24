// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    ANGLE_UNITS,
    type AsyncController,
    command,
    type I18nKeys,
    type IDocument,
    Id,
    type ParameterValue,
    PubSub,
    property,
} from "@chili3d/core";
import type { CircularPatternFeatureData, PatternFeatureData, PatternLineSource } from "../features/feature";
import type { ParametricBodyNode } from "../parametricBodyNode";
import { PatternFeatureCommand } from "./patternCommandShared";
import { PatternDragHandler, type PatternStepHandler } from "./patternSession";

@command({ key: "feature.patternCircular", icon: "icon-rotate" })
export class CircularPatternFeatureCommand extends PatternFeatureCommand {
    protected readonly mode = "circular";
    protected readonly sessionTip: I18nKeys = "prompt.dragToPatternAngle";

    /** The sweep the copies fill; with equal spacing on, 360° keeps the last copy off the first. */
    @property("common.angle", { unit: ANGLE_UNITS })
    get angle(): ParameterValue {
        return this.getPrivateValue("angle", 360);
    }
    set angle(value: ParameterValue) {
        this.setProperty("angle", value, () => this.pushSessionValue(this.angle, ANGLE_UNITS));
    }

    /** Evenly fill `angle` (step = angle/count) instead of spacing the copies to its ends. */
    @property("feature.pattern.equalSpacing")
    get equalSpacing(): boolean {
        return this.getPrivateValue("equalSpacing", true);
    }
    set equalSpacing(value: boolean) {
        this.setProperty("equalSpacing", value, () => this.dragSession?.setEqualSpacing(value));
    }

    protected get draggedValue(): ParameterValue {
        return this.angle;
    }
    protected set draggedValue(value: ParameterValue) {
        this.angle = value;
    }

    protected sessionValue(): number {
        const resolved = this.resolveParameter(this.angle, ANGLE_UNITS);
        return resolved.isOk ? resolved.value : 0;
    }

    /** The live drag session, narrowed for the equalSpacing push. */
    private get dragSession(): PatternDragHandler | undefined {
        return this._session instanceof PatternDragHandler ? this._session : undefined;
    }

    /** The last step's handler: the turn-handle drag session, writing the panel back as it drags. */
    protected override createSession(
        document: IDocument,
        controller: AsyncController,
    ): PatternStepHandler | undefined {
        const preamble = this.sessionPreamble();
        if (preamble === undefined) return undefined;
        const { body, line, count } = preamble;
        return new PatternDragHandler(document, controller, {
            body,
            line,
            count,
            value: this.sessionValue(),
            equalSpacing: this.equalSpacing,
            onValue: (value) => this.syncFromSession(value),
            onCount: (count) => this.syncCountFromSession(count),
            resolve: (input, unit) => this.resolveParameter(input, unit),
            onReady: (handler) => {
                this._session = handler;
            },
            onDone: () => {
                this._session = undefined;
            },
        });
    }

    protected override validateParams(): boolean {
        if (!super.validateParams()) return false;
        const angle = this.resolveParameter(this.angle, ANGLE_UNITS);
        if (!angle.isOk || angle.value === 0) {
            PubSub.default.pub("showToast", "error.default:{0}", "Invalid pattern angle");
            return false;
        }
        return true;
    }

    protected buildFeature(body: ParametricBodyNode): PatternFeatureData | undefined {
        const source = this.lineSourceOrToast();
        return source === undefined ? undefined : this.feature(body, source);
    }

    protected feature(_body: ParametricBodyNode, source: PatternLineSource): CircularPatternFeatureData {
        return {
            id: Id.generate(),
            type: "pattern",
            mode: "circular",
            axis: source,
            count: this.count,
            angle: this.angle,
            equalSpacing: this.equalSpacing,
            ...(this.merge ? {} : { merge: false }),
        };
    }
}
