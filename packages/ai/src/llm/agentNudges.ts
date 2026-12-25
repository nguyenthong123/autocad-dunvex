// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { LLMConfig } from "../settings";
import type {
    ChatMessage,
    ImagePart,
    LLMProvider,
    SystemPrompt,
    ThinkingBlock,
    TokenUsage,
    Tool,
    ToolCall,
} from "./types";

export interface ChatCallbacks {
    onTextDelta(text: string): void;
    /** Reasoning as it streams, for the UI to show while the model is still thinking. */
    onThinkingDelta(text: string): void;
    onToolCall(call: { name: string; arguments: string; result?: string }): void;
    /** What one model turn cost, reported once per streamed turn. */
    onUsage(usage: TokenUsage): void;
    /**
     * A batch of tool calls is about to run. The reference gate uses this to tell "another call
     * in the batch that was just blocked" from "the model has seen the result and is retrying";
     * the boundary belongs to the loop that forms the batch, not to its callers.
     */
    onToolBatchStart?(): void;
}

/**
 * Upper bound on model<->tool round trips per run, so a stuck tool loop cannot spin forever.
 *
 * A round trip carries as many calls as one response asks for — the flags that used to hold it to
 * one are gone (anthropic.ts, completions.ts) — so this budget counts trips, and a trip is worth
 * whatever the model puts in it. What it has to leave room for: a verified edit is about six of
 * them (screenshot, click_view + verify, run_program, select, fit, screenshot), a build with a few
 * retries spends that again, and reading the plan off a skill costs a few more. 100 leaves that
 * room; the guard is still a ceiling and not a target — a run that reaches it has spent real
 * money, which is why it is not higher.
 */
export const MAX_AGENT_ITERATIONS = 100;

/**
 * How many times a turn cut off by the output limit is asked to carry on. One covers the ordinary
 * case (a long answer or a plan that ran past the ceiling); a second covers an answer that needs
 * another run at it. Three would be the model spending its budget over and over — at 65535 output
 * tokens a round, that is not a retry, it is the same bill twice.
 */
export const MAX_TRUNCATION_CONTINUES = 2;

/**
 * How many times a turn that claimed a call and delivered none is asked to send it again. Mistyped
 * or dropped tool-call payloads are a transport/model hiccup, not an answer: ending the run there
 * throws away everything the user asked for. The bound is separate from truncation (a different
 * failure with a different remedy) and both share the overall iteration ceiling.
 */
export const MAX_LOST_CALL_NUDGES = 8;

/**
 * How many times a turn that only narrated its intent is pushed to act. One is usually enough; the
 * ceiling exists so a model that keeps promising and never calling ends the turn instead of
 * burning the step budget.
 */
export const MAX_IDLE_NUDGES = 3;

/**
 * Addressed to the model, not to the user, so it stays out of i18n — the same rule as
 * ASK_INTERRUPTED. The second sentence is the one that matters for a model that plans its whole
 * task in one head: it is asked to act, because that is what the next request has room for.
 */
export const CONTINUE_AFTER_TRUNCATION =
    "Your last message was cut off by the output limit before it produced an answer or a tool call. " +
    "Continue from where it stopped, without repeating what you already said. If you have not " +
    "started the work yet, make a tool call now rather than planning further.";

/**
 * Recovery text for a stop reason that promised a tool call and carried none. It states only what
 * happened; it does not claim the user asked for anything (see the fabricated-consent note in the
 * narration nudge below).
 */
export const NUDGE_AFTER_LOST_CALL =
    "Your previous turn reported that a tool call was coming, but its payload arrived empty. " +
    "Re-issue the same tool call now, with no further prose.";

/**
 * Recovery text for a turn that described what it was about to do and then stopped. The nudge must
 * not read like user approval: a non-anchored or eager rule used to fire on ordinary answers and
 * the fabricated consent changed what the model did next.
 */
export const NUDGE_AFTER_PROMISE =
    "Your previous turn described an action but made no tool call. Make the tool call now, with no " +
    "further prose.";

export const MAX_EMPTY_READ_NUDGES = 1;

/**
 * Recovery text for a turn that called a read tool (e.g. get_document_state) to inspect the scene
 * but then returned an empty response. A single generic nudge instructs the model to fulfill the
 * user's original request within the requested scope, performing only explicit actions or asking for
 * clarification while preserving read-only queries, negative constraints, and unclear intent.
 */
export const NUDGE_AFTER_EMPTY_READ =
    "You inspected the document state but produced no response. " +
    "Continue with the user's original request: answer their question, perform only the actions explicitly requested, " +
    "or ask for any missing information. Preserve read-only queries, negative constraints, and unclear intent without executing unrequested modifications.";

/** What one streamed model turn produced — what the loop reads, and `endingOf` judges. */
export interface TurnParts {
    text: string;
    toolCalls: ToolCall[];
    thinking: ThinkingBlock[];
    /** Why the model stopped — the one thing that tells a cut-off turn from an empty answer. */
    stopReason?: string;
    usage?: TokenUsage;
}

export interface RunAgentOptions {
    config: LLMConfig;
    system: SystemPrompt;
    messages: ChatMessage[];
    tools: Tool[];
    callbacks: ChatCallbacks;
    signal?: AbortSignal;
    provider?: LLMProvider;
    /**
     * Shrink the history after the endpoint rejected it as too long. `limit` is the window the
     * endpoint itself named, when its error named one. Returns whether anything was actually
     * dropped — retrying when it was not would send the same oversized request again.
     */
    compact?(reason: "context-overflow", limit?: number): boolean;
    /**
     * Rebuild the system prompt after compaction. Condensing the history also condenses it into
     * the prompt's volatile section, so a retry that kept the old prompt would not see the record.
     */
    refreshSystem?(): SystemPrompt;
}

export type ToolOutput = { toolCallId: string; name: string; content: string; images?: ImagePart[] };
