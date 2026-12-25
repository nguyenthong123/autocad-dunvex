// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { I18n } from "@chili3d/core";
import { isStreamParseError, recordRuntimeError } from "../diagnostics";
import { onRecentError, onVerificationCompleted, updateSessionMemory } from "../memory";
import { endingOf, type RecoveryState } from "./agentEnding";
import { contextLimitFromError, isContextOverflowError } from "./agentErrors";
import {
    type ChatCallbacks,
    CONTINUE_AFTER_TRUNCATION,
    MAX_AGENT_ITERATIONS,
    MAX_EMPTY_READ_NUDGES,
    NUDGE_AFTER_EMPTY_READ,
    NUDGE_AFTER_LOST_CALL,
    NUDGE_AFTER_PROMISE,
    type RunAgentOptions,
    type ToolOutput,
    type TurnParts,
} from "./agentNudges";
import {
    extractVerifiedEvidence,
    extractWriteTargets,
    isTargetVerified,
    MAX_VERIFY_NUDGES,
    NUDGE_AFTER_UNVERIFIED_WRITE,
    SHORT_STOPS,
    type ToolOutputShape,
    VERIFY_TOOLS,
    type VerificationTarget,
    WRITE_TOOLS,
} from "./agentVerify";
import { isMultimodalError } from "./completions";
import { dropAllImages, dropSupersededImages, dropSupersededThinking } from "./messages";
import { createProvider } from "./provider";
import { redactDataUrls } from "./redact";
import type {
    ChatMessage,
    ImagePart,
    LLMProvider,
    StreamEvent,
    ThinkingBlock,
    TokenUsage,
    Tool,
    ToolCall,
} from "./types";

export {
    type EndingAction,
    type EndingOfOptions,
    endingOf,
    promisedToAct,
    type RecoveryState,
} from "./agentEnding";
export { contextLimitFromError, isContextOverflowError } from "./agentErrors";
export {
    type ChatCallbacks,
    MAX_AGENT_ITERATIONS,
    MAX_EMPTY_READ_NUDGES,
    MAX_IDLE_NUDGES,
    MAX_LOST_CALL_NUDGES,
    MAX_TRUNCATION_CONTINUES,
    NUDGE_AFTER_EMPTY_READ,
} from "./agentNudges";
export {
    extractVerifiedEvidence,
    MAX_VERIFY_NUDGES,
    NUDGE_AFTER_UNVERIFIED_WRITE,
    VERIFY_TOOLS,
} from "./agentVerify";
export { dropSupersededThinking } from "./messages";
export { createProvider } from "./provider";
export { redactDataUrls } from "./redact";

export async function runAgent(opts: RunAgentOptions): Promise<void> {
    const provider = opts.provider ?? createProvider(opts.config);
    // A new user turn is under way: what the last one thought is no longer replayed (see
    // dropSupersededThinking), so every request below is spared it.
    dropSupersededThinking(opts.messages);

    const state: RecoveryState = {
        continues: 0,
        lostCalls: 0,
        idleNudges: 0,
        verifyNudges: 0,
        emptyReadNudges: 0,
    };
    let needsVerification = false;
    let pendingVerificationTargets: VerificationTarget[] = [];
    let hasExecutedReadTools = false;
    let hasExecutedWriteTools = false;
    let lastTokenUsage: TokenUsage | undefined;
    let lastToolErrorSig: string | undefined;
    let repeatedToolErrorCount = 0;
    // Whether the attempt in flight has already put text on screen. A retry after a context
    // overflow would replay that text, so the retry is only allowed before the first delta.
    let emittedText = false;
    let overflowRetried = false;
    const callbacks: ChatCallbacks = {
        ...opts.callbacks,
        onTextDelta: (text) => {
            emittedText = true;
            opts.callbacks.onTextDelta(text);
        },
    };
    const runOpts: RunAgentOptions = { ...opts, callbacks };
    let multimodalDisabled = false;

    try {
        for (let iteration = 0; ; iteration++) {
            if (opts.signal?.aborted) break;
            if (iteration >= MAX_AGENT_ITERATIONS) {
                // Always say so: the run stops wherever the plan happened to be, and this message
                // is the only thing telling the user it was a limit rather than a finished answer.
                callbacks.onTextDelta(I18n.translate("ai.stepLimit"));
                break;
            }
            emittedText = false;

            let turn: TurnParts;
            try {
                turn = await streamTurn(provider, runOpts);
            } catch (err) {
                if (opts.signal?.aborted) return;
                if (isMultimodalError(err)) {
                    dropAllImages(runOpts.messages);
                    multimodalDisabled = true;
                    turn = await streamTurn(provider, runOpts);
                } else if (!overflowRetried && !emittedText && isContextOverflowError(err) && opts.compact) {
                    overflowRetried = true;
                    if (opts.compact("context-overflow", contextLimitFromError(err))) {
                        const refreshed = opts.refreshSystem?.();
                        if (refreshed) runOpts.system = refreshed;
                        continue;
                    }
                    throw err;
                } else {
                    const normReason = isStreamParseError(err) ? "stream-parse-error" : "provider-error";
                    recordRuntimeError({
                        toolName: "runAgent",
                        operation: "streamTurn",
                        error: err,
                        diagnostics: {
                            provider: opts.config.provider,
                            model: opts.config.model,
                            normalizedStopReason: normReason,
                            iterationCount: iteration,
                            terminationReason: normReason,
                        },
                    });
                    throw err;
                }
            }

            if (turn.usage) lastTokenUsage = turn.usage;
            if (opts.signal?.aborted) break;

            runOpts.messages.push(assistantMessage(turn.text, turn.toolCalls, turn.thinking));
            const hasRunReadToolOnly = hasExecutedReadTools && !hasExecutedWriteTools;
            const ending = endingOf(turn, state, { hasRunReadToolOnly });
            if (ending.notice !== undefined) callbacks.onTextDelta(I18n.translate(ending.notice));

            if (ending.kind === "continue") {
                state.continues++;
                runOpts.messages.push({
                    role: "user",
                    content: CONTINUE_AFTER_TRUNCATION,
                    synthetic: true,
                });
                continue;
            }
            if (ending.kind === "lost-call") {
                state.lostCalls++;
                runOpts.messages.push({ role: "user", content: NUDGE_AFTER_LOST_CALL, synthetic: true });
                continue;
            }
            if (ending.kind === "idle") {
                state.idleNudges++;
                runOpts.messages.push({ role: "user", content: NUDGE_AFTER_PROMISE, synthetic: true });
                continue;
            }
            if (ending.kind === "empty-read") {
                state.emptyReadNudges++;
                runOpts.messages.push({ role: "user", content: NUDGE_AFTER_EMPTY_READ, synthetic: true });
                continue;
            }
            if (turn.toolCalls.length === 0) {
                if (
                    hasRunReadToolOnly &&
                    turn.text.trim() === "" &&
                    state.emptyReadNudges >= MAX_EMPTY_READ_NUDGES
                ) {
                    recordRuntimeError({
                        toolName: "runAgent",
                        operation: "empty-response-recovery",
                        errorClass: "ai-planning",
                        error: new Error(
                            "Model returned empty response after reading document state; recovery nudge exhausted",
                        ),
                        diagnostics: {
                            provider: opts.config.provider,
                            model: opts.config.model,
                            rawStopReason: turn.stopReason,
                            normalizedStopReason: "empty-response",
                            textLength: 0,
                            textPartsCount: 0,
                            thinkingCount: turn.thinking.length,
                            toolCallCount: 0,
                            tokenUsage: lastTokenUsage,
                            iterationCount: iteration,
                            terminationReason: "empty-after-read-exhausted",
                        },
                        suspectedCause:
                            "Model completed with empty text and no tool calls after inspecting document state.",
                        suggestedFixForDeveloper:
                            "Verify model parameters, ensure prompt provides dimensions in mm, or check token limit.",
                    });
                }
                if (needsVerification) {
                    if (state.verifyNudges < MAX_VERIFY_NUDGES) {
                        state.verifyNudges++;
                        runOpts.messages.push({
                            role: "user",
                            content: NUDGE_AFTER_UNVERIFIED_WRITE,
                            synthetic: true,
                        });
                        continue;
                    }
                    needsVerification = false;
                    pendingVerificationTargets = [];
                    updateSessionMemory({
                        lastVerification: {
                            timestamp: Date.now(),
                            toolName: "none",
                            summary: "UNVERIFIED",
                            verified: false,
                        },
                    });
                }
                break;
            }

            const results = await runToolCalls(runOpts, turn.toolCalls);
            // The user may have switched conversations while a tool was running. Appending now
            // would put a tool_result into whatever history the panel installed in the meantime.
            if (opts.signal?.aborted) break;
            appendToolResults(runOpts, results, multimodalDisabled);

            const READ_TOOLS = new Set(["get_document_state", "get_selection"]);
            let batchRepeatedErrorMsg: string | undefined;
            // Update verification state based on tool outputs
            for (const res of results) {
                if (READ_TOOLS.has(res.name)) {
                    hasExecutedReadTools = true;
                }
                let isError = false;
                let parsedContent: ToolOutputShape | undefined;
                try {
                    parsedContent = JSON.parse(res.content) as ToolOutputShape;
                    if (
                        parsedContent &&
                        typeof parsedContent === "object" &&
                        typeof parsedContent.error === "string"
                    ) {
                        isError = true;
                    }
                } catch {
                    // Non-JSON output
                }
                if (isError) {
                    const sig = `${res.name}:${parsedContent?.error ?? ""}`;
                    if (sig === lastToolErrorSig) {
                        repeatedToolErrorCount++;
                    } else {
                        lastToolErrorSig = sig;
                        repeatedToolErrorCount = 1;
                    }
                    batchRepeatedErrorMsg = `${res.name}: ${parsedContent?.error ?? ""}`;
                    continue;
                }
                lastToolErrorSig = undefined;
                repeatedToolErrorCount = 0;

                const tc = turn.toolCalls.find((c) => c.id === res.toolCallId);
                const rawArgs = tc?.arguments ?? "{}";

                if (res.name === "run_program") {
                    const createdCount = Array.isArray(parsedContent?.created)
                        ? parsedContent.created.length
                        : 0;
                    const removedList = Array.isArray(parsedContent?.removed) ? parsedContent.removed : [];
                    const createdNodeIds = Array.isArray(parsedContent?.createdNodeIds)
                        ? parsedContent.createdNodeIds
                        : [];

                    // When Boolean or edit ops succeed, evict consumed/removed IDs from pending targets
                    if (removedList.length > 0) {
                        const removedIds = new Set<string>();
                        for (const r of removedList) {
                            const rId = (typeof r === "string" ? r : (r.nodeId ?? r.id))?.trim();
                            if (rId) removedIds.add(rId);
                        }
                        pendingVerificationTargets = pendingVerificationTargets.filter(
                            (p) => !p.id || !removedIds.has(p.id),
                        );
                    }

                    if (createdCount > 0 || createdNodeIds.length > 0 || removedList.length > 0) {
                        hasExecutedWriteTools = true;
                        const targets = extractWriteTargets(res.name, rawArgs, parsedContent);
                        if (targets.length > 0) {
                            needsVerification = true;
                            for (const t of targets) {
                                if (
                                    !pendingVerificationTargets.some(
                                        (p) => (p.id && p.id === t.id) || (!p.id && p.name === t.name),
                                    )
                                ) {
                                    pendingVerificationTargets.push(t);
                                }
                            }
                        } else if (pendingVerificationTargets.length > 0) {
                            needsVerification = true;
                        } else {
                            needsVerification = false;
                        }
                    } else if (parsedContent?.results) {
                        // Query-only run_program can serve as verification
                        const evidence = extractVerifiedEvidence(res.name, rawArgs, parsedContent);
                        if (evidence.ids.size > 0 || evidence.names.size > 0) {
                            pendingVerificationTargets = pendingVerificationTargets.filter(
                                (t) => !isTargetVerified(t, evidence),
                            );
                            if (pendingVerificationTargets.length === 0) {
                                needsVerification = false;
                                onVerificationCompleted(res.name, "verified via query ops");
                            }
                        }
                    }
                } else if (res.name === "delete_node") {
                    hasExecutedWriteTools = true;
                    if (parsedContent && typeof parsedContent.deleted === "string") {
                        const delId = parsedContent.deleted;
                        pendingVerificationTargets = pendingVerificationTargets.filter((p) => p.id !== delId);
                        if (pendingVerificationTargets.length === 0) {
                            needsVerification = false;
                        }
                    }
                } else if (WRITE_TOOLS.has(res.name)) {
                    hasExecutedWriteTools = true;
                    needsVerification = true;
                    const targets = extractWriteTargets(res.name, rawArgs, parsedContent);
                    if (targets.length > 0) {
                        for (const t of targets) {
                            if (
                                !pendingVerificationTargets.some(
                                    (p) => (p.id && p.id === t.id) || (!p.id && p.name === t.name),
                                )
                            ) {
                                pendingVerificationTargets.push(t);
                            }
                        }
                    } else {
                        pendingVerificationTargets.push({});
                    }
                }

                if (VERIFY_TOOLS.has(res.name)) {
                    const evidence = extractVerifiedEvidence(res.name, rawArgs, parsedContent);
                    if (evidence.ids.size > 0 || evidence.names.size > 0) {
                        pendingVerificationTargets = pendingVerificationTargets.filter(
                            (t) => !isTargetVerified(t, evidence),
                        );
                        if (pendingVerificationTargets.length === 0) {
                            needsVerification = false;
                            onVerificationCompleted(res.name, "verified post-write state");
                        }
                    }
                }
            }
            if (batchRepeatedErrorMsg !== undefined) {
                if (repeatedToolErrorCount >= 3) {
                    callbacks.onTextDelta(
                        `\n\n[Dừng do lỗi lặp lại] Công cụ gặp lỗi tương đương liên tiếp ${repeatedToolErrorCount} lần (${batchRepeatedErrorMsg}). Đã dừng để tránh lặp lại các biến thể tương đương; vui lòng kiểm tra tham số theo schema hoặc quyền truy cập.`,
                    );
                    break;
                }
                if (repeatedToolErrorCount === 2) {
                    runOpts.messages.push({
                        role: "user",
                        content: `Repeated tool error (${batchRepeatedErrorMsg}). Do NOT retry equivalent parameter variants (key order, float/string variations). Fix the call strictly per the tool schema (or use set_node_properties / booleanCut for member resizing/cutting) or stop and report the blocker clearly to the user.`,
                        synthetic: true,
                    });
                }
            }
        }
    } catch (err) {
        // The SDKs surface user cancellation as an AbortError mid-stream; treat it as a clean stop.
        if (opts.signal?.aborted) return;
        throw err;
    }
}

/**
 * The reasons a turn stops short of an answer, in the vocabulary each provider uses. Anthropic
 * says `max_tokens`, the completions API says `length`, the Responses API reports the state
 * `incomplete`; and a turn that claimed a call is coming says `tool_use` / `tool_calls`.
 */

function assistantMessage(text: string, toolCalls: ToolCall[], thinking: ThinkingBlock[]): ChatMessage {
    return {
        role: "assistant",
        content: text,
        toolCalls: toolCalls.length ? toolCalls : undefined,
        thinking: thinking.length ? thinking : undefined,
    };
}

function appendToolResults(opts: RunAgentOptions, results: ToolOutput[], multimodalDisabled = false): void {
    opts.messages.push(
        ...results.map((r) => ({
            role: "tool" as const,
            toolCallId: r.toolCallId,
            name: r.name,
            content: r.content,
            images: multimodalDisabled ? undefined : r.images,
        })),
    );
    dropSupersededImages(opts.messages);
}

/** Fold one stream event into the turn, forwarding text deltas to the UI as they arrive. */
function collectEvent(parts: TurnParts, ev: StreamEvent, callbacks: ChatCallbacks): void {
    if (ev.type === "text") {
        parts.text += ev.text;
        callbacks.onTextDelta(ev.text);
    } else if (ev.type === "tool_call") {
        parts.toolCalls.push({ id: ev.id, name: ev.name, arguments: ev.arguments });
    } else if (ev.type === "thinking") {
        parts.thinking.push(ev.block);
    } else if (ev.type === "thinking_delta") {
        // Display only: the block that carries it is what `parts.thinking` keeps for the replay.
        callbacks.onThinkingDelta(ev.text);
    } else if (ev.type === "done") {
        parts.stopReason = ev.stopReason;
    }
}

/**
 * One line per model turn: the cache counters are the only way to tell whether the stable
 * prompt prefix is being reused (cacheRead > 0 after the first turn) or silently invalidated —
 * and the stop reason with the elapsed time is what says whether a turn that ran long was cut
 * off, answered, or called a tool.
 *
 * A turn that ended short is printed at a level the console shows by default (the rest is
 * `debug`, which Chrome filters out as verbose): it is the explanation for a reply the user is
 * not getting, and looking for it should not require knowing to turn a level on.
 */
function logTokenUsage(
    usage: TokenUsage | undefined,
    stopReason: string | undefined,
    elapsedMs: number,
): void {
    const counters = usage
        ? `input=${usage.inputTokens} cacheRead=${usage.cacheReadTokens} ` +
          `cacheWrite=${usage.cacheCreationTokens} output=${usage.outputTokens} `
        : "usage=none ";
    const line = `[ai] tokens: ${counters}stop=${stopReason ?? "?"} ${Math.round(elapsedMs / 1000)}s`;
    if (stopReason !== undefined && SHORT_STOPS.has(stopReason)) console.warn(line);
    else console.debug(line);
}

/** Streams one model turn, forwarding text deltas to the UI and collecting tool calls. */
async function streamTurn(provider: LLMProvider, opts: RunAgentOptions): Promise<TurnParts> {
    const parts: TurnParts = { text: "", toolCalls: [], thinking: [] };
    let usage: TokenUsage | undefined;
    const startedAt = Date.now();
    for await (const ev of provider.streamChat({
        model: opts.config.model,
        effort: opts.config.reasoningEffort,
        system: opts.system,
        messages: opts.messages,
        tools: opts.tools,
        signal: opts.signal,
    })) {
        if (ev.type === "usage") usage = ev.usage;
        else collectEvent(parts, ev, opts.callbacks);
    }
    parts.usage = usage;
    logTokenUsage(usage, parts.stopReason, Date.now() - startedAt);
    if (usage) opts.callbacks.onUsage(usage);
    return parts;
}

// Runs tool calls sequentially: ref-chained ops (run_box -> run_fillet) depend on
// earlier results being registered in the session, so parallel execution breaks them.
async function runToolCalls(opts: RunAgentOptions, toolCalls: ToolCall[]): Promise<ToolOutput[]> {
    opts.callbacks.onToolBatchStart?.();
    const results: ToolOutput[] = [];
    for (const tc of toolCalls) {
        // Stop between calls: a Stop or a conversation switch during the first call must not let
        // the second one run geometry the user already cancelled.
        if (opts.signal?.aborted) break;
        const tool = opts.tools.find((t) => t.name === tc.name);
        const { content, images } = await invokeTool(tc, tool, opts.signal);
        opts.callbacks.onToolCall({ name: tc.name, arguments: tc.arguments, result: content });
        results.push({ toolCallId: tc.id, name: tc.name, content, images });
    }
    return results;
}

/** Executes a single tool call; unknown tools and thrown errors become JSON the model can read. */
async function invokeTool(
    tc: ToolCall,
    tool: Tool | undefined,
    signal?: AbortSignal,
): Promise<{ content: string; images?: ImagePart[] }> {
    let parsedArgs: unknown = tc.arguments;
    try {
        parsedArgs = JSON.parse(tc.arguments);
    } catch {
        // keep raw string if not json
    }

    if (!tool) {
        const errMsg = `unknown tool "${tc.name}"`;
        recordRuntimeError({ toolName: tc.name, error: new Error(errMsg), args: parsedArgs });
        onRecentError({ toolName: tc.name, errorMessage: errMsg });
        return { content: JSON.stringify({ error: errMsg }) };
    }
    try {
        const result = await tool.handler(parsedArgs as Record<string, unknown>, signal);
        const textContent = typeof result === "string" ? result : result.content;

        // If tool returned an explicit error object in JSON, capture it for diagnostics
        try {
            const parsedRes = JSON.parse(textContent);
            if (parsedRes && typeof parsedRes === "object" && typeof parsedRes.error === "string") {
                recordRuntimeError({
                    toolName: tc.name,
                    error: new Error(parsedRes.error),
                    args: parsedArgs,
                });
                onRecentError({ toolName: tc.name, errorMessage: parsedRes.error });
            }
        } catch {
            // Not a JSON error, normal result
        }

        if (typeof result === "string") {
            return { content: redactDataUrls(result) };
        }
        return { content: redactDataUrls(result.content), images: result.images };
    } catch (err) {
        // A thrown message can quote the rejected value in full (coercion errors do), so it is
        // held to the same rule as a result: image bytes stay out of the replayed history.
        const message = (err as Error).message;
        recordRuntimeError({ toolName: tc.name, error: err, args: parsedArgs });
        onRecentError({ toolName: tc.name, errorMessage: message });
        return { content: JSON.stringify({ error: redactDataUrls(message) }) };
    }
}
