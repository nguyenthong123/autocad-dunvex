// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { CommandStore } from "@chili3d/core";
import { describe, expect, test } from "@rstest/core";
import {
    CircularPatternFeatureCommand,
    CurvePatternFeatureCommand,
    LinearPatternFeatureCommand,
} from "../../src/commands/patternCommand";
import {
    CallbackStep,
    CurvePatternPathPreview,
    PATTERN_SESSION_CURSOR,
    PatternDragHandler,
    type PatternLine,
    type PatternPanelSink,
    type PatternPreviewData,
    PatternPreviewHandler,
    type PatternSessionData,
    PatternSessionStep,
    type PatternStepHandler,
    pathFramesFromPicks,
} from "../../src/commands/patternSession";

describe("patternSession facade", () => {
    test("re-exports the session classes and cursor through the old import path", () => {
        expect(PATTERN_SESSION_CURSOR).toBe("draw");
        expect(typeof PatternSessionStep).toBe("function");
        expect(typeof PatternPreviewHandler).toBe("function");
        expect(typeof PatternDragHandler).toBe("function");
        expect(typeof CallbackStep).toBe("function");
        expect(typeof CurvePatternPathPreview).toBe("function");
        expect(typeof pathFramesFromPicks).toBe("function");
    });

    test("the facade types still describe the session data shapes", () => {
        const line: PatternLine = {
            point: { x: 0, y: 0, z: 0 } as PatternLine["point"],
            direction: { x: 1, y: 0, z: 0 } as PatternLine["direction"],
        };
        const sink: PatternPanelSink = { setCount: () => {}, setValue: () => {} };
        const preview: Pick<PatternPreviewData, "line" | "count" | "value"> = {
            line,
            count: 3,
            value: 10,
        };
        const session: Pick<PatternSessionData, "line" | "count" | "value" | "equalSpacing"> = {
            line,
            count: 4,
            value: 90,
            equalSpacing: true,
        };
        const handler: Pick<PatternStepHandler, "commitView"> = { commitView: undefined };
        sink.setCount(preview.count);
        sink.setValue(session.value);
        expect(preview.line).toBe(line);
        expect(session.equalSpacing).toBe(true);
        expect(handler.commitView).toBeUndefined();
    });

    test("CallbackStep runs its callback and returns its result", async () => {
        const token = { shapes: [], type: "input" } as const;
        let ran = 0;
        const step = new CallbackStep(async () => {
            ran += 1;
            return token as never;
        });
        await expect(step.execute({} as never, {} as never)).resolves.toBe(token);
        expect(ran).toBe(1);
    });

    test("pathFramesFromPicks refuses an empty pick set", () => {
        const result = pathFramesFromPicks({} as never, []);
        expect(result.isOk).toBe(false);
        if (!result.isOk) expect(result.error).toContain("one body");
    });

    test("the three pattern command keys stay registered", () => {
        expect(CommandStore.getCommand("feature.patternLinear")).toBe(LinearPatternFeatureCommand);
        expect(CommandStore.getCommand("feature.patternCircular")).toBe(CircularPatternFeatureCommand);
        expect(CommandStore.getCommand("feature.patternCurve")).toBe(CurvePatternFeatureCommand);
    });
});
