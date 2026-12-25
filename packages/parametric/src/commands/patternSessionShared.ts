// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type {
    AsyncController,
    CursorType,
    I18nKeys,
    IDocument,
    IEventHandler,
    IStep,
    IView,
    SnapResult,
    XYZ,
} from "@chili3d/core";

/**
 * The world line the pattern runs along: the picked edge's own geometry, read the feature's
 * way — the line is taken off the edge in the SOURCE's frame (normalised there, as
 * `lineOfEdge` does) and then carried into the world by the pick's transform.
 */
export interface PatternLine {
    readonly point: XYZ;
    readonly direction: XYZ;
}

/**
 * The cursor a pattern session holds while it owns the viewport. A nested pick ends with the
 * picker's own `default`, so whoever restores the session's chrome has to know this too.
 */
export const PATTERN_SESSION_CURSOR: CursorType = "draw";

/** The panel's push target while a pattern's preview/session is open. */
export interface PatternPanelSink {
    setCount(count: number): void;
    setValue(value: number): void;
}

/** What a pattern step's handler must satisfy: the event pump, disposal, and the committing view. */
export type PatternStepHandler = IEventHandler & {
    commitView: IView | undefined;
    /**
     * The picker has installed this handler as the viewport's event target. A session that
     * wants a nested pick (the linear pattern's second direction) must wait for this: one
     * started any earlier is installed OVER by the session's own pick, never sees a click,
     * and leaves its dead handler behind when the outer pick restores what it found.
     */
    sessionOpened?(): void;
};

/**
 * The pattern command's last step, always run: opens whichever handler the mode builds on the
 * picks so far and waits it out — the confirm control (or Enter) commits while ESC leaves
 * nothing behind. Which handler that is belongs to the mode: a linear pattern hangs a ghost
 * preview for the options panel to drive; a circular one runs the turn-handle drag session.
 * The curve pattern has no such step: its path pick owns the ghosts and commits on its own.
 */
export class PatternSessionStep implements IStep {
    constructor(
        readonly tip: I18nKeys,
        private readonly openHandler: (
            document: IDocument,
            controller: AsyncController,
        ) => PatternStepHandler | undefined,
    ) {}

    async execute(document: IDocument, controller: AsyncController): Promise<SnapResult | undefined> {
        const handler = this.openHandler(document, controller);
        if (handler === undefined) return undefined;
        try {
            // `pickAsync` installs the handler before its first await, so the notification
            // below is the moment this session owns the viewport.
            const picking = document.picker.pickAsync(
                handler,
                this.tip,
                controller,
                "none",
                PATTERN_SESSION_CURSOR,
            );
            handler.sessionOpened?.();
            await picking;
        } finally {
            // Dispose first, always: the handler's cleanup is what drops the ghost meshes.
            handler.dispose();
        }
        if (controller.result?.status !== "success") return undefined;
        // The values are already on the command's panel fields (the sync ran while the step
        // was open), so the result is a plain pass token — nothing is read back off it.
        return { view: handler.commitView ?? document.application.activeView!, shapes: [], type: "input" };
    }
}

/**
 * What the linear preview opens with: the body, the reference direction as a world line, and
 * the panel's numbers resolved (an expression that does not resolve opens as the field's own
 * default; the commit's validation reports it). Direction 2 is not part of the opening hand —
 * it arrives later through `setDirection2`, when the panel's checkbox has had its pick. The
 * report-backs are the drag's half of the two-way sync: the hand reports the spacing it
 * settled, so the command writes it back to its own field.
 */
