// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

export function errorMessage(err: unknown): string {
    if (!err || typeof err !== "object") return "";
    const e = err as { message?: unknown; error?: unknown };
    const nested = (e.error ?? {}) as { message?: unknown };
    return [
        typeof e.message === "string" ? e.message : "",
        typeof nested.message === "string" ? nested.message : "",
    ]
        .filter(Boolean)
        .join(" ");
}

/**
 * Whether a provider error is the endpoint refusing an oversized request. The message is what
 * separates this from every other 400: a bare status check would treat a malformed parameter as a
 * reason to shrink the history and send the same bad request again.
 */
export function isContextOverflowError(err: unknown): boolean {
    if (!err || typeof err !== "object") return false;
    const e = err as { code?: unknown; status?: unknown; error?: unknown };
    const nested = (e.error ?? {}) as { code?: unknown; status?: unknown };
    if ((e.code ?? nested.code) === "context_length_exceeded") return true;
    const status = e.status ?? nested.status;
    if (status !== 400 && status !== 413) return false;
    return /context[_ -]?length|prompt is too long|too many tokens|maximum context|input is too long|request too large/i.test(
        errorMessage(err),
    );
}

/**
 * The real context window named by an overflow error, when it names one. The configured window is
 * a fallback, not the truth: a 1M default facing a 200K endpoint would size the compaction at
 * 500K and leave the history untouched. Both common wordings are read:
 *   Anthropic: "prompt is too long: 210000 tokens > 200000 maximum"
 *   OpenAI:    "This model's maximum context length is 128000 tokens. However, you requested 210000 tokens"
 */
export function contextLimitFromError(err: unknown): number | undefined {
    const message = errorMessage(err);
    if (!message) return undefined;
    const number = (raw: string | undefined) => {
        const value = Number(raw?.replace(/,/g, ""));
        return Number.isFinite(value) && value > 0 ? value : undefined;
    };

    const over = /(\d[\d,]*)\s*tokens?\s*>\s*(\d[\d,]*)\s*(?:maximum|max|limit)/i.exec(message);
    if (over) return number(over[2]);
    const maximum = /maximum context length is\s*(\d[\d,]*)/i.exec(message);
    if (maximum) return number(maximum[1]);
    const only = /context length of only\s*(\d[\d,]*)\s*tokens/i.exec(message);
    if (only) return number(only[1]);
    const window = /context window (?:is|of)\s*(\d[\d,]*)/i.exec(message);
    if (window) return number(window[1]);
    return undefined;
}
