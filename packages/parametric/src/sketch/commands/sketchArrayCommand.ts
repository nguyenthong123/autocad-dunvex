// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    AsyncController,
    Combobox,
    command,
    type I18nKeys,
    type ParameterValue,
    PubSub,
    property,
} from "@chili3d/core";
import type { ArrayField } from "../arrayOps";
import { SketchEditor } from "../editor/sketchEditor";
import { displaySketchError } from "../sketchError";
import {
    originRef,
    type SketchArrayData,
    type SketchArrayPattern,
    type SketchArrayType,
} from "../sketchModel";
import { SketchArraySession } from "./sketchArraySession";
import { PATTERN_KEY, PATTERN_TYPES, TYPE_OF_KEY } from "./sketchArrayShared";
import { SketchConstraintCommand } from "./sketchConstraints";

/**
 * Patterns the selected entities along a picked direction, around a picked centre, or along a
 * picked curve. The pattern is a *definition* the sketch keeps (`SketchArrayData`), not a set
 * of copies: the copies are re-derived on every solve, so editing a seed, the reference or a
 * parameter moves the whole pattern — which is what SolidWorks and Fusion document for their
 * sketch patterns, and what Onshape leaves entirely to its feature patterns.
 *
 * One shot per invocation: the confirm commits and the command is over, so the next array
 * starts the tool again (at whatever fields it was left holding). ESC leaves the sketch alone.
 * Selecting an existing instance runs the tool against that array instead, editing it.
 */
@command({ key: "sketch.array", icon: "icon-array" })
export class SketchArrayCommand extends SketchConstraintCommand {
    private _session: SketchArraySession | undefined;
    /** The array being edited; `undefined` while the tool is making a new one. */
    private _arrayId: number | undefined;
    /** The reference the pattern is built on: what the user picked, or the record's own. */
    private _pattern: SketchArrayPattern | undefined;
    /** Set while the session pushes a value in, so the setter does not push it back. */
    private _syncingFromSession = false;
    /**
     * Set while the setter drives the session, so the echo it returns — the number the typed
     * value resolved to — does not land back on the property and replace it.
     */
    private _pushingToSession = false;
    /** Set while a record is being read into the fields, so their setters do not restart. */
    private _loadingRecord = false;
    /** Set while the tool is between its pick and its commit, which is when a restart means anything. */
    private _stepping = false;

    /** Which way the copies march, turn, or run — see `option.command.patternType.*`. */
    @property("option.command.patternType", {
        combobox: Combobox.from(PATTERN_TYPES.map((type) => PATTERN_KEY[type])),
    })
    get patternType(): I18nKeys {
        return this.getPrivateValue("patternType", PATTERN_KEY.linear);
    }
    set patternType(value: I18nKeys) {
        if (!this.setProperty("patternType", value)) return;
        this.showLinear = this.patternTypeIs("linear");
        this.showSingle = !this.patternTypeIs("linear");
        this.showSpacing = this.patternTypeIs("curve");
        this.showCircular = this.patternTypeIs("circular");
        // A pattern is picked by a different reference per type — a direction line, a centre,
        // a curve — so the step starts over rather than re-reading the one it has. Only while
        // it is actually stepping: the same setter runs when a caller configures the command
        // before it is executed, and a restart then would leave the run it is about to have
        // already cancelled.
        if (this._stepping && !this._loadingRecord) this.restart();
    }

    /*
     * What the options bar shows, one flag per field group. Each *derives* from the pattern
     * type when nothing has assigned it, which is what makes the bar right on a run that was
     * never told anything: `beforeExecute` restores `patternType` straight into the private
     * value, without going through its setter, so a flag kept only by that setter would be
     * left at its default — a turn's own fields hidden, the grid's shown.
     *
     * The setters are still what tells the panel to re-read a group when the type changes.
     */
    private patternTypeIs(type: SketchArrayType): boolean {
        return (TYPE_OF_KEY.get(this.patternType) ?? "linear") === type;
    }

    /** The grid's own four numbers — the two directions of a linear pattern. */
    get showLinear(): boolean {
        return this.getPrivateValue("showLinear", this.patternTypeIs("linear"));
    }
    set showLinear(value: boolean) {
        this.setProperty("showLinear", value);
    }

    /** The one count a turn or a curve lays down. */
    get showSingle(): boolean {
        return this.getPrivateValue("showSingle", !this.patternTypeIs("linear"));
    }
    set showSingle(value: boolean) {
        this.setProperty("showSingle", value);
    }

    /** How far along the curve each instance lands — a linear pattern has its own per axis. */
    get showSpacing(): boolean {
        return this.getPrivateValue("showSpacing", this.patternTypeIs("curve"));
    }
    set showSpacing(value: boolean) {
        this.setProperty("showSpacing", value);
    }

    get showCircular(): boolean {
        return this.getPrivateValue("showCircular", this.patternTypeIs("circular"));
    }
    set showCircular(value: boolean) {
        this.setProperty("showCircular", value);
    }

    /** Whether an existing array is being edited rather than a new one made. */
    get editing(): boolean {
        return this.getPrivateValue("editing", false);
    }
    set editing(value: boolean) {
        this.setProperty("editing", value);
    }

    get countX(): number {
        return this.getPrivateValue("countX", 3);
    }
    set countX(value: number) {
        this.setProperty("countX", value, () => this.pushField("countX", value));
    }

    /** How far apart they are, along X. A negative one runs the other way. */
    get spacingX(): ParameterValue {
        return this.getPrivateValue("spacingX", 60);
    }
    set spacingX(value: ParameterValue) {
        if (!this.setProperty("spacingX", value)) return;
        this.pushField("spacingX", value);
    }

    /** Instances along the sketch's Y axis — the second direction of the grid. */
    get countY(): number {
        return this.getPrivateValue("countY", 1);
    }
    set countY(value: number) {
        this.setProperty("countY", value, () => this.pushField("countY", value));
    }

    /** How far apart they are, along Y. */
    get spacingY(): ParameterValue {
        return this.getPrivateValue("spacingY", 60);
    }
    set spacingY(value: ParameterValue) {
        if (!this.setProperty("spacingY", value)) return;
        this.pushField("spacingY", value);
    }

    /** Instances a turn or a curve lays down, the seed included. */
    get count(): number {
        return this.getPrivateValue("count", 3);
    }
    set count(value: number) {
        this.setProperty("count", value, () => this.pushField("count", value));
    }

    /** How far along the curve each instance lands. */
    get spacing(): ParameterValue {
        return this.getPrivateValue("spacing", 20);
    }
    set spacing(value: ParameterValue) {
        if (!this.setProperty("spacing", value)) return;
        this.pushField("spacing", value);
    }

    /** The total turn of a circular pattern, in degrees. */
    get twist(): ParameterValue {
        return this.getPrivateValue("twist", 360);
    }
    set twist(value: ParameterValue) {
        if (!this.setProperty("twist", value)) return;
        this.pushField("twist", value);
    }

    /**
     * Whether the turn is spread over the count or over the gaps: an even turn puts the last
     * instance back on the first, so four instances of 360° land a quarter apart.
     */
    get equalSpacing(): boolean {
        return this.getPrivateValue("equalSpacing", true);
    }
    set equalSpacing(value: boolean) {
        if (!this.setProperty("equalSpacing", value)) return;
        this._session?.setEqualSpacing(value);
    }

    /** Drops the array being edited, instances and all, and ends the tool. */
    @property("sketch.arrayRemove", { dependencies: [{ property: "editing", value: true }] })
    async remove(): Promise<void> {
        const editor = SketchEditor.getActive();
        if (editor === undefined || this._arrayId === undefined) return;
        editor.solver.removeArray(this._arrayId);
        this.finish(editor, "sketch.arrayRemoved");
    }

    /**
     * Breaks the array being edited and leaves its copies behind as the sketch's own geometry —
     * the other answer to "I do not want this pattern any more", and the one for when the
     * copies are wanted but the pattern is not (see `SketchSolver.dissolveArray`, which tells
     * each copy the seed's own shape relations so that a copy which was a closed loop still is).
     */
    @property("sketch.arrayDissolve", { dependencies: [{ property: "editing", value: true }] })
    async dissolve(): Promise<void> {
        const editor = SketchEditor.getActive();
        if (editor === undefined || this._arrayId === undefined) return;
        editor.solver.dissolveArray(this._arrayId);
        this.finish(editor, "sketch.arrayDissolved");
    }

    /** Solves, commits and ends the tool, having already made the change. */
    private finish(editor: SketchEditor, tip: I18nKeys): void {
        editor.solve(true);
        editor.commit();
        editor.clearEntitySelection();
        PubSub.default.pub("statusBarTip", tip);
        void this.cancel();
    }

    protected async executeWithEditor(editor: SketchEditor): Promise<void> {
        this._stepping = true;
        try {
            await this.step(editor);
        } finally {
            this._stepping = false;
        }
    }

    /**
     * One pass of the tool. Which of its two jobs it is doing was settled before it was run:
     * the ribbon starts it with nothing to edit and it opens on the numbers the fields already
     * hold (only a curve has to be picked first); a double-click on one of an array's copies
     * starts it with that array in hand (`SketchEditor.editArray`), and it opens what the
     * record says.
     */
    private async step(editor: SketchEditor): Promise<void> {
        const target = editor.takeArrayEditTarget();
        if (target !== undefined) {
            // a target that names nothing any more — the array went away between the
            // double-click and this run — is not a reason to start a *new* pattern under the
            // user's hand, so the tool simply does not open
            if (editor.solver.arrayRecord(target) === undefined) return;
            this.loadRecord(editor, target);
        } else if (this._arrayId !== undefined) {
            // a step starting over on a run that is already editing a record: the pattern type
            // changed, so the reference it is picked by changes with it (`patternType`), while
            // the record the run writes back to stays the one it opened on. Reading the step
            // as a fresh one instead would abandon that record and make a second array.
            this._pattern = await this.freshPattern(editor);
        } else {
            this.editing = false;
            this._pattern = await this.freshPattern(editor);
        }
        if (this._pattern === undefined) return;
        await this.runSession(editor);
    }

    /**
     * The pattern a run starts from when it is not reading a record: the plain one the fields
     * describe, or — the one reference that is still picked — the curve a curve pattern
     * follows. A pattern is picked by a different reference per type, which is why a change of
     * type goes through here rather than keeping what the last step had.
     */
    private async freshPattern(editor: SketchEditor): Promise<SketchArrayPattern | undefined> {
        return TYPE_OF_KEY.get(this.patternType) === "curve"
            ? await this.pickCurve(editor)
            : this.blankPattern();
    }

    /**
     * The pattern a run starts from when it is making a new one: the sketch's own two axes at
     * the numbers the fields hold, or a turn about the sketch's own origin.
     *
     * Nothing has to be picked for either of them. The options bar already *is* a pattern, and
     * the canvas shows it the moment the session opens — which is how Onshape's own sketch
     * pattern reads: selecting the geometry and clicking the tool creates the initial pattern,
     * and the numbers are then edited on the canvas.
     */
    private blankPattern(): SketchArrayPattern {
        if (TYPE_OF_KEY.get(this.patternType) === "circular") {
            return {
                type: "circular",
                // the origin is where a bolt circle usually goes, and it is where the centre
                // handle appears — the user drags it wherever it belongs
                center: { type: "ref", ref: originRef() },
                count: this.count,
                twist: this.twist,
                equalSpacing: this.equalSpacing,
            };
        }
        return {
            type: "linear",
            x: { count: this.countX, spacing: this.spacingX },
            y: { count: this.countY, spacing: this.spacingY },
        };
    }

    /** The curve a curve pattern follows — the one reference that is still picked. */
    private async pickCurve(editor: SketchEditor): Promise<SketchArrayPattern | undefined> {
        this.controller = new AsyncController();
        const controller = this.controller;
        // the curve kinds a pattern can follow: a point has no curve to run along, an offset
        // copy is derived geometry (refused below), and a text is many contours, not one curve
        const id = await editor.pickEntity(
            "prompt.pickArrayCurve",
            ["line", "circle", "arc", "ellipse", "ellipseArc", "conic", "bezier", "nurbs"],
            undefined,
            controller,
        );
        controller.dispose();
        if (id === undefined) return undefined;
        // an instance is the record's own geometry, not a curve the pattern may follow
        if (editor.solver.isDerived(id)) {
            PubSub.default.pub("showToast", "sketch.arrayInstanceReadOnly");
            return undefined;
        }
        return { type: "curve", curveId: id, count: this.count, spacing: this.spacing };
    }

    /** Reads a record into the fields, so an edit opens on the array as it stands. */
    private loadRecord(editor: SketchEditor, id: number): void {
        // the copy, not the live row: the edit's opening pattern is what the fields were read
        // from, and it is kept for as long as the run lasts
        const record = editor.solver.arrays().find((array) => array.id === id);
        if (record === undefined) return;
        this._loadingRecord = true;
        this._arrayId = id;
        this._pattern = record.pattern;
        this.patternType = PATTERN_KEY[record.pattern.type];
        this.writeFields(record.pattern);
        this.editing = true;
        this._loadingRecord = false;
    }

    /**
     * Writes a pattern's own numbers into the fields the options bar shows — the reading half
     * of what the setters push the other way. A pattern that arrives whole rather than a field
     * at a time comes through here: a record being opened, or one a gesture put back.
     */
    private writeFields(pattern: SketchArrayPattern): void {
        if (pattern.type === "linear") {
            this.countX = pattern.x.count;
            this.spacingX = pattern.x.spacing;
            this.countY = pattern.y.count;
            this.spacingY = pattern.y.spacing;
        } else if (pattern.type === "circular") {
            this.count = pattern.count;
            this.twist = pattern.twist;
            this.equalSpacing = pattern.equalSpacing;
        } else {
            this.count = pattern.count;
            this.spacing = pattern.spacing;
        }
    }

    /**
     * The session: the copies preview as soon as there is anything to array, the numbers are
     * on the canvas to be doubled, and it ends on a confirm (which commits) or on ESC (which
     * does not).
     */
    private async runSession(editor: SketchEditor): Promise<void> {
        const pattern = this._pattern;
        if (pattern === undefined) return;
        this.controller = new AsyncController();
        const controller = this.controller;
        const session = new SketchArraySession(editor.document, controller, {
            editor,
            // read before the swap: the sketch's handler is the one in place, and everything
            // not aimed at a handle has to keep reaching it
            picking: editor.document.visual.eventHandler,
            pattern,
            editing: this._arrayId,
            record: this.editingRecord(editor),
            resolveSources: () => this.sourcesFor(editor),
            onReady: (created) => {
                this._session = created;
                // What the canvas draws the pattern's numbers from while there is no record —
                // or none that holds what the tool is holding yet. The draft lands here, after
                // the session has already laid out its own preview, so the annotations have to
                // be asked for the numbers again: nothing else would, until the next edit.
                editor.arrayDraft = created.draft();
                editor.annotations.refresh();
            },
            onDone: () => {
                this._session = undefined;
                editor.arrayDraft = undefined;
            },
            onFieldChange: (field, value) => this.syncFromSession(field, value),
            onPatternRestored: (restored) => {
                this._pattern = restored;
                this.writeFields(restored);
            },
        });
        try {
            await editor.document.picker.pickAsync(
                session,
                "prompt.pickArraySources",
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
        // `picker.pickAsync` restores whatever handler it replaced, so nothing may touch the
        // editor from here on.
        if (SketchEditor.getActive() !== editor) return;
        if (controller.result?.status !== "success") return;
        this.applyPattern(editor, session.candidate);
    }

    /**
     * What the pattern is built from, which is what the selection says: the geometry under it,
     * or — while an edit leaves its own instances selected — the sources that record already
     * has. Anything real the user picks during an edit re-points the pattern at it.
     */
    private sourcesFor(editor: SketchEditor): number[] {
        const real = editor.selectedEntityIds().filter((id) => !editor.solver.isDerived(id));
        if (real.length > 0) return real;
        if (this._arrayId === undefined) return [];
        return editor.solver.arrayRecord(this._arrayId)?.sourceIds ?? [];
    }

    /** Writes the pattern down — a new record, or the one being edited — and commits it. */
    private applyPattern(editor: SketchEditor, pattern: SketchArrayPattern): void {
        const sources = this.sourcesFor(editor);
        if (sources.length === 0) return;
        const result =
            this._arrayId === undefined
                ? editor.solver.addArray(pattern, sources)
                : editor.solver.updateArray(this._arrayId, { pattern, sourceIds: sources });
        if (!result.isOk) {
            displaySketchError(result.error);
            return;
        }
        editor.solve(true);
        editor.commit();
        editor.clearEntitySelection();
    }

    /** Hands one field to the session, unless the session is the one that just set it. */
    private pushField(field: ArrayField, value: ParameterValue): void {
        if (this._syncingFromSession || this._session === undefined) return;
        this._pushingToSession = true;
        this._session.setField(field, value);
        this._pushingToSession = false;
    }

    /**
     * Takes a number the tool settled — dragged on the canvas, or typed into one of its
     * annotations — back into the field that holds it, so the options bar and the canvas never
     * disagree. The echo a push of our own comes back as is swallowed here.
     */
    private syncFromSession(field: ArrayField, value: ParameterValue): void {
        if (this._pushingToSession) return;
        if (typeof value !== "number") return;
        this._syncingFromSession = true;
        switch (field) {
            case "countX":
                this.countX = value;
                break;
            case "spacingX":
                this.spacingX = value;
                break;
            case "countY":
                this.countY = value;
                break;
            case "spacingY":
                this.spacingY = value;
                break;
            case "count":
                this.count = value;
                break;
            case "twist":
                this.twist = value;
                break;
            default:
                this.spacing = value;
        }
        this._syncingFromSession = false;
    }

    /** The array being edited — its holes included, so the preview keeps them. */
    private editingRecord(editor: SketchEditor): SketchArrayData | undefined {
        return this._arrayId === undefined ? undefined : editor.solver.arrayRecord(this._arrayId);
    }
}
