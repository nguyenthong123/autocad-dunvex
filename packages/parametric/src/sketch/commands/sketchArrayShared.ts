// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { I18nKeys, IEventHandler, ParameterValue, XYZ } from "@chili3d/core";
import type { ArrayField } from "../arrayOps";
import type { SketchEditor } from "../editor/sketchEditor";
import type { SketchArrayData, SketchArrayPattern, SketchArrayType } from "../sketchModel";
import type { SketchArraySession } from "./sketchArraySession";

/**
 * Where the copies would land — the mirror's and the offset's own tone, for the same reason:
 * nothing of it is on the sketch yet, so the preview is the only thing saying where it goes.
 * Dashed, so copies landing over real geometry still read as a proposal.
 */
export const ARRAY_PREVIEW_COLOR = 0xff6b6b;
export const ARRAY_PREVIEW_LINE_WIDTH = 3;

/** The pattern types as the options bar offers them, and the name each one reads by. */
export const PATTERN_TYPES: readonly SketchArrayType[] = ["linear", "circular", "curve"];
export const PATTERN_KEY: Record<SketchArrayType, I18nKeys> = {
    linear: "option.command.patternType.linear",
    circular: "option.command.patternType.circular",
    curve: "option.command.patternType.curve",
};
export const TYPE_OF_KEY = new Map<I18nKeys, SketchArrayType>(
    PATTERN_TYPES.map((type) => [PATTERN_KEY[type], type]),
);

/** The handles the session puts on screen: one for each number that can be dragged. */
export type ArrayHandle = "xSpacing" | "ySpacing" | "curveSpacing" | "turn" | "center";

/** Which number a handle drags. */
export const HANDLE_FIELDS: Partial<Record<ArrayHandle, ArrayField>> = {
    xSpacing: "spacingX",
    ySpacing: "spacingY",
    curveSpacing: "spacing",
    turn: "twist",
};

/**
 * The handles dragged by where the pointer lands on the plane rather than by how far it slid
 * along a line: a centre is *placed*, not measured. It is the same kind of handle as the
 * transform tool's square and origin (`SketchTransformSession.isPointDrag`).
 */
export function isPointDrag(handle: ArrayHandle): boolean {
    return handle === "center";
}

/**
 * One handle as it sits on screen: the shaft it is drawn and aimed along, and — separately —
 * the line its drag is measured on. The two are the same line only when the handle's number is
 * a plain distance: a turn is measured as arc length at the seed's radius and read in degrees,
 * so its axis carries the conversion (`180/πr`), exactly as the transform's rotate handle does.
 */
export interface ArrayHandleGeometry {
    readonly role: ArrayHandle;
    readonly start: XYZ;
    readonly end: XYZ;
    readonly origin: XYZ;
    readonly normal: XYZ;
}

export interface ArraySessionData {
    /** The sketch being edited: its selection *is* the set to array — see `resolveSources`. */
    readonly editor: SketchEditor;
    /**
     * Where viewport events go when they are not a handle's — the sketch's own handler, so
     * clicking and boxing curves, their hover and their highlight all behave exactly as they
     * do outside the command.
     */
    readonly picking: IEventHandler;
    /** The pattern as the command holds it: its numbers are the user's, expressions included. */
    readonly pattern: SketchArrayPattern;
    /**
     * The array being edited, when the run opened on one, so the preview can leave out the
     * instances the user took out of it — `undefined` for a pattern being made, which has no
     * holes to honour. The record itself rather than its slots: the holes only mean anything
     * against the source list they were written with (`arrayPreview`).
     */
    readonly record?: SketchArrayData;
    /**
     * The record this run is editing, when it opened on one — so the canvas can leave that
     * record's own numbers out while the run holds its draft.
     */
    readonly editing?: number;
    /**
     * What is being patterned at this moment. Not simply the selection: re-opening an array
     * leaves its instances selected, and those are the pattern's *result* — while any other
     * geometry the user clicks is the pattern's new source, which is how an edit re-points one.
     */
    resolveSources(): number[];
    onReady?(session: SketchArraySession): void;
    onDone?(): void;
    /** The session reports a number the hand settled, so the command syncs its own input. */
    onFieldChange?(field: ArrayField, value: ParameterValue): void;
    /**
     * The session reports a pattern it has put back whole — a gesture the user abandoned —
     * so the command's fields follow it instead of keeping what the gesture left behind.
     */
    onPatternRestored?(pattern: SketchArrayPattern): void;
}

/** How big the centre's own mark reads, in screen pixels — the area a press has to land on. */
export const CENTRE_MARK_HALF_PX = 9;
