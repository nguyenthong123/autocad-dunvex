// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import * as facade from "../src/llm/agent";
import {
    type ChatCallbacks,
    contextLimitFromError,
    createProvider,
    dropSupersededThinking,
    type EndingAction,
    type EndingOfOptions,
    endingOf,
    extractVerifiedEvidence,
    isContextOverflowError,
    MAX_AGENT_ITERATIONS,
    MAX_EMPTY_READ_NUDGES,
    MAX_IDLE_NUDGES,
    MAX_LOST_CALL_NUDGES,
    MAX_TRUNCATION_CONTINUES,
    MAX_VERIFY_NUDGES,
    NUDGE_AFTER_EMPTY_READ,
    NUDGE_AFTER_UNVERIFIED_WRITE,
    promisedToAct,
    type RecoveryState,
    redactDataUrls,
    runAgent,
    VERIFY_TOOLS,
} from "../src/llm/agent";

type FacadeTypes = [ChatCallbacks, RecoveryState, EndingOfOptions, EndingAction];
const facadeTypeCount: FacadeTypes["length"] = 4;

describe("agent facade", () => {
    test("exports exactly the historical 22-name surface (18 runtime + 4 type)", () => {
        expect(facadeTypeCount).toBe(4);
        expect(Object.keys(facade).sort()).toEqual(
            [
                "MAX_AGENT_ITERATIONS",
                "MAX_EMPTY_READ_NUDGES",
                "MAX_IDLE_NUDGES",
                "MAX_LOST_CALL_NUDGES",
                "MAX_TRUNCATION_CONTINUES",
                "MAX_VERIFY_NUDGES",
                "NUDGE_AFTER_EMPTY_READ",
                "NUDGE_AFTER_UNVERIFIED_WRITE",
                "VERIFY_TOOLS",
                "contextLimitFromError",
                "createProvider",
                "dropSupersededThinking",
                "endingOf",
                "extractVerifiedEvidence",
                "isContextOverflowError",
                "promisedToAct",
                "redactDataUrls",
                "runAgent",
            ].sort(),
        );
        expect(MAX_AGENT_ITERATIONS).toBe(100);
        expect(MAX_TRUNCATION_CONTINUES).toBe(2);
        expect(MAX_LOST_CALL_NUDGES).toBe(8);
        expect(MAX_IDLE_NUDGES).toBe(3);
        expect(MAX_EMPTY_READ_NUDGES).toBe(1);
        expect(MAX_VERIFY_NUDGES).toBe(2);
        expect(VERIFY_TOOLS.size).toBeGreaterThan(0);
        expect(NUDGE_AFTER_EMPTY_READ).toContain("produced no response");
        expect(NUDGE_AFTER_UNVERIFIED_WRITE).toContain("not verified");
        for (const fn of [
            contextLimitFromError,
            createProvider,
            dropSupersededThinking,
            endingOf,
            extractVerifiedEvidence,
            isContextOverflowError,
            promisedToAct,
            redactDataUrls,
            runAgent,
        ]) {
            expect(typeof fn).toBe("function");
        }
    });
});
