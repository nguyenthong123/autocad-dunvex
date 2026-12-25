// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    ANGLE_UNITS,
    AsyncController,
    command,
    LENGTH_UNITS,
    type ParameterValue,
    PubSub,
    UNITLESS,
} from "@chili3d/core";
import { SketchEditor } from "../editor/sketchEditor";
import { displaySketchError } from "../sketchError";
import { type SketchTransform, transformEntities } from "../transformOps";
import { SketchConstraintCommand } from "./sketchConstraints";
import { SketchTransformSession, type TransformSessionData } from "./sketchTransformSession";
import type { TransformField } from "./sketchTransformShared";

export { SketchTransformSession, type TransformSessionData } from "./sketchTransformSession";
export type { TransformField, TransformFields } from "./sketchTransformShared";

/**
 * Moves the selected geometry as one body — shifted, turned about the triad and scaled about
 * it — keeping every relation the moved geometry can still hold and dropping the ones it
 * cannot (see `transformOps.ts` for what survives and why). The handles are up as soon as
 * anything is selected; the values accumulate across handles and across a change of
 * selection, and Enter or the confirm button commits the lot as one undo step.
 *
 * One shot per invocation: the confirm commits and the command is over, so the next
 * transform starts the tool again. ESC, or a drag that never settles, leaves the sketch alone.
 */
@command({ key: "sketch.transform", icon: "icon-transform" })
export class SketchTransformCommand extends SketchConstraintCommand {
    private _session: SketchTransformSession | undefined;
    /** Set while the session pushes a value in, so the setter does not push it back. */
    private _syncingFromSession = false;
    /** Set while the setter drives the session, so nothing it echoes back replaces the input. */
    private _pushingToSession = false;

    /**
     * The four values the tool transforms by.
     *
     * Deliberately *not* `@property`s: that decorator is what puts a field on the options bar,
     * and these are edited where they are dragged — in the box that rides the pointer, over the
     * handle that moves them. Declaring them would put a second place to type the number the
     * hand just moved the geometry to, kept in step with the first, for no gain. They are still
     * observable values the session reports through both ways, and the confirm bar still reads
     * whether there is anything to confirm.
     */
    get distanceX(): ParameterValue {
        return this.getPrivateValue("distanceX", 0);
    }
    set distanceX(value: ParameterValue) {
        if (!this.setProperty("distanceX", value)) return;
        const resolved = this.resolveParameter(value, LENGTH_UNITS);
        if (resolved.isOk) this.pushField("distanceX", resolved.value);
    }

    get distanceY(): ParameterValue {
        return this.getPrivateValue("distanceY", 0);
    }
    set distanceY(value: ParameterValue) {
        if (!this.setProperty("distanceY", value)) return;
        const resolved = this.resolveParameter(value, LENGTH_UNITS);
        if (resolved.isOk) this.pushField("distanceY", resolved.value);
    }

    /** How far the selection turns about the triad, counter-clockwise and in degrees. */
    get angle(): ParameterValue {
        return this.getPrivateValue("angle", 0);
    }
    set angle(value: ParameterValue) {
        if (!this.setProperty("angle", value)) return;
        const resolved = this.resolveParameter(value, ANGLE_UNITS);
        if (resolved.isOk) this.pushField("angle", resolved.value);
    }

    /** How much larger the selection becomes about the triad: 2 doubles it, 0.5 halves it. */
    get scale(): ParameterValue {
        return this.getPrivateValue("scale", 1);
    }
    set scale(value: ParameterValue) {
        if (!this.setProperty("scale", value)) return;
        const resolved = this.resolveParameter(value, UNITLESS);
        if (resolved.isOk) this.pushField("scale", resolved.value);
    }

    protected async executeWithEditor(editor: SketchEditor): Promise<void> {
        this.controller = new AsyncController();
        const controller = this.controller;
        const session = new SketchTransformSession(editor.document, controller, this.sessionData(editor));
        try {
            await editor.document.picker.pickAsync(
                session,
                "prompt.transformEntities",
                controller,
                "none",
                // the picking cursor, not the drawing one: this session selects curves
                // (and drags a handle), it does not lay geometry down
                "select.default",
            );
        } finally {
            session.dispose();
        }

        // The session may have ended under the drag (another view, a closed document):
        // `picker.pickAsync` restores whatever handler it replaced, which by then is a
        // disposed sketch handler, so nothing may touch the editor from here on.
        if (SketchEditor.getActive() !== editor) return;
        if (controller.result?.status !== "success") return;
        const base = session.base;
        if (base === undefined) return;
        this.applyTransform(editor, session.sources, base, session.transform);
    }

    /**
     * What the session needs of the command: the sketch it works in, the handler to hand
     * every non-handle event to, and the two-way tie between its four values and this
     * command's inputs.
     */
    private sessionData(editor: SketchEditor): TransformSessionData {
        return {
            editor,
            // read before the swap: the sketch's handler is the one in place, and
            // everything not aimed at a handle has to keep reaching it
            picking: editor.document.visual.eventHandler,
            initial: {
                distanceX: this.applied("distanceX", LENGTH_UNITS),
                distanceY: this.applied("distanceY", LENGTH_UNITS),
                angle: this.applied("angle", ANGLE_UNITS),
                scale: this.applied("scale", UNITLESS),
            },
            onReady: (created) => {
                this._session = created;
            },
            onDone: () => {
                this._session = undefined;
            },
            onFieldChange: (field, value) => {
                if (this._pushingToSession) return;
                this._syncingFromSession = true;
                this[field] = value;
                this._syncingFromSession = false;
            },
        };
    }

    /** Runs the op and commits, or reports why it would not. Either way the tool is done. */
    private applyTransform(
        editor: SketchEditor,
        sources: readonly number[],
        base: readonly [number, number],
        transform: SketchTransform,
    ): void {
        const result = transformEntities(editor.solver, sources, base, transform);
        if (!result.isOk) {
            displaySketchError(result.error);
            return;
        }
        const { removedConstraintIds } = result.value;
        // the relations the move could not hold are gone: their dimension anchors have to
        // go with them, and the user has to be told which way the sketch paid for the move
        if (removedConstraintIds.length > 0) {
            editor.forgetConstraints(removedConstraintIds);
            PubSub.default.pub(
                "showToast",
                "sketch.transformRemovedConstraints{0}",
                removedConstraintIds.length,
            );
        }
        editor.solve(true);
        editor.commit();
        editor.clearEntitySelection();
    }

    /** One input's value, resolved against the document's parameters. */
    private applied(field: TransformField, unit: typeof LENGTH_UNITS): number {
        const resolved = this.resolveParameter(this[field], unit);
        return resolved.isOk ? resolved.value : 0;
    }

    /** Hands an input's value to the session, unless the session is what put it there. */
    private pushField(field: TransformField, value: number): void {
        if (this._syncingFromSession || this._session === undefined) return;
        this._pushingToSession = true;
        this._session.setField(field, value);
        this._pushingToSession = false;
    }
}
