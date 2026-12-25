// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { I18nKeys } from "@chili3d/core";
import {
    MAX_EMPTY_READ_NUDGES,
    MAX_IDLE_NUDGES,
    MAX_LOST_CALL_NUDGES,
    MAX_TRUNCATION_CONTINUES,
    type TurnParts,
} from "./agentNudges";
import { REFUSALS, TOOL_STOPS, TRUNCATED } from "./agentVerify";

export interface RecoveryState {
    continues: number;
    lostCalls: number;
    idleNudges: number;
    verifyNudges: number;
    emptyReadNudges: number;
}

export interface EndingOfOptions {
    hasRunReadToolOnly?: boolean;
}

/**
 * What the turn that just ended asks of the loop. Everything it can ask used to be decided inline
 * in the loop, which put a truncation, a lost call and the ordinary end of a turn in the same three
 * lines of control flow. The rule lives in one place now:
 *
 * - Cut off with a call in hand: work in hand — the call runs and the run carries on.
 * - Cut off with nothing at all: ask for the rest, up to `MAX_TRUNCATION_CONTINUES` times. The
 *   output limit is not the model's answer, it is where its answer was cut, and nothing it produced
 *   so far is kept as work.
 * - A stop that claimed a call and delivered none: ask for the call again, up to
 *   `MAX_LOST_CALL_NUDGES` times. A dropped payload is not an answer.
 * - A turn that only narrated its next action: ask it to act, up to `MAX_IDLE_NUDGES` times.
 * - An empty reply after inspecting document state during modeling: ask it to proceed, up to
 *   `MAX_EMPTY_READ_NUDGES` times.
 * - Anything else (a plain `end_turn`, a turn that called a tool): stop. An empty reply is the
 *   panel's to report, not a limit to announce.
 */
export type EndingAction = {
    kind: "continue" | "lost-call" | "idle" | "empty-read" | "stop";
    notice?: I18nKeys;
};

export function endingOf(turn: TurnParts, state: RecoveryState, options?: EndingOfOptions): EndingAction {
    const stop = turn.stopReason;
    if (stop !== undefined && TRUNCATED.has(stop)) {
        // A call the turn did carry is work in hand — the loop runs it and carries on, so the
        // cut cost the run nothing and there is nothing to announce.
        if (turn.toolCalls.length > 0) return { kind: "stop" };
        return state.continues < MAX_TRUNCATION_CONTINUES
            ? { kind: "continue" }
            : { kind: "stop", notice: "ai.truncated" };
    }

    if (turn.toolCalls.length === 0 && stop !== undefined && TOOL_STOPS.has(stop)) {
        return state.lostCalls < MAX_LOST_CALL_NUDGES
            ? { kind: "lost-call" }
            : { kind: "stop", notice: "ai.lostToolCall" };
    }

    if (turn.toolCalls.length === 0 && !REFUSALS.has(stop ?? "") && promisedToAct(turn.text)) {
        if (state.idleNudges < MAX_IDLE_NUDGES) return { kind: "idle" };
    }

    if (
        turn.toolCalls.length === 0 &&
        turn.text.trim() === "" &&
        !REFUSALS.has(stop ?? "") &&
        options?.hasRunReadToolOnly
    ) {
        return state.emptyReadNudges < MAX_EMPTY_READ_NUDGES
            ? { kind: "empty-read" }
            : { kind: "stop", notice: "ai.emptyAfterReadActionable" };
    }

    return { kind: "stop" };
}

/** Phrases that announce an action the model is about to take (not a closing). */
const INTENT_PATTERNS = [
    /\b(let me|let['’]s|i['’]ll|i will|i['’]m going to|now i['’]ll|next i['’]ll)\b/i,
    /(我来|让我|我先|接下来|然后|接着|现在我|我将|我要|马上)/,
    /\b(vou|vamos|irei|farei|criarei|começarei)\b/i,
];

/** Verbs that name something the model can actually do to the document. */
const ACTION_PATTERNS = [
    /\b(build|create|make|add|draw|model|construct|modify|edit|apply|run|insert|place|move|rotate|scale|extrude|revolve|fillet|chamfer|cut|subtract|fuse|combine|generate|sketch|start|begin)\b/i,
    /(创建|建|画|做|拉伸|旋转|切割|切|加|修改|移动|放|生成|建模|开始|执行)/,
    /\b(criar|crie|fazer|faço|adicionar|desenhar|modelar|construir|mover|rotacionar|escalar|extrudar|revolucionar|arredondar|chanfrar|cortar|gerar|começar)\b/i,
];

/** Forward-looking words that make a colon-ending a lead-in rather than a finished answer. */
const PLAN_PATTERNS = [/\b(plan|steps?|approach)\b/i, /(计划|步骤|方案|下一步)/, /\b(plano|etapas?)\b/i];

function announcesAction(text: string): boolean {
    return INTENT_PATTERNS.some((p) => p.test(text)) && ACTION_PATTERNS.some((p) => p.test(text));
}

/**
 * Whether the turn's last sentence promises an action it did not take. The check is deliberately
 * conservative and anchored to the end of the text: an earlier version matched anywhere in the
 * reply, fired on complete answers, and the nudge then read as user approval ("fabricated-consent
 * failure"). A question and "let me know" are never promises, and neither is a closing that names
 * no action.
 */
export function promisedToAct(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed) return false;
    if (/[?？]\s*$/.test(trimmed)) return false;
    // The last sentence, without its terminator: "Let me build that." still promises. CJK
    // terminators are sentence boundaries too, or a Chinese reply stays one long "sentence".
    const tail = trimmed
        .split(/[.!?\n。！？；]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .pop();
    if (!tail) return false;
    if (/\blet me know\b/i.test(tail)) return false;
    // Waiting or negating is not a promise: "I'll wait for your confirmation", "I will not delete
    // that", "我先等你确认" all match an intent verb, and nudging them reads as consent the user
    // never gave — the failure this whole check exists to avoid. Non-English terms are matched
    // without word boundaries because CJK has none; each set is deliberately narrow.
    const waiting =
        /\b(wait|waiting|not|won['’]t|unless|confirm|confirmation|approve|approval)\b/i.test(tail) ||
        /(等待|等我|等你|等您|稍等|确认|除非|不会|不要)/.test(tail) ||
        /\b(aguardo|aguardando|espero|esperando|confirme|confirmação|não)\b/i.test(tail);
    if (waiting) return false;
    // A colon is only a lead-in when the text still says who will do what: "Here is the plan:"
    // qualifies; "Here is what I changed:" and "The remaining options are:" do not. The intent
    // and action may sit on different lines of a plan list, so this check reads the whole text.
    if (/[:：]\s*$/.test(trimmed)) {
        return announcesAction(trimmed) || PLAN_PATTERNS.some((pattern) => pattern.test(trimmed));
    }
    return announcesAction(tail);
}

/** The provider error's text, whether the SDK put it at the top or under `.error`. */
