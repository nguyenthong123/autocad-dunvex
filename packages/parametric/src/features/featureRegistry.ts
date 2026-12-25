// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import {
    type FeatureParameter,
    type I18nKeys,
    type IShape,
    type ParameterValue,
    Result,
    type Scope,
} from "@chili3d/core";
import type { EdgeRef } from "./edgeRef";
import type { FeatureContext, ResolvedEndTargets } from "./featureContext";
import type { FeatureData } from "./featureData";
import type { ProfileRef } from "./profileRef";

/**
 * A node reference a feature declares — the body resolves `nodeId` against the
 * document to build the panel's link row (see `FeatureReference`).
 */
export interface FeatureNodeRef {
    readonly key: string;
    readonly display: I18nKeys;
    readonly nodeId: string;
}

/** Per-feature-kind behavior. Implementations live next to their feature file. */
export interface FeatureHandler<F extends FeatureData = any> {
    /** i18n key shown in the feature list; a function picks the key per feature (e.g. boolean operation). */
    readonly display: I18nKeys | ((feature: F) => I18nKeys);
    /** Iconfont key shown in the feature list; a function picks the icon per feature. */
    readonly icon?: string | ((feature: F) => string);
    /** Set when the user can re-pick the shapes the feature references (e.g. edges). */
    readonly reselectable?: boolean;
    evaluate(feature: F, context: FeatureContext): Result<IShape>;
    /** Ids of nodes this feature references — the body watches them for changes. */
    nodeIds(feature: F): string[];
    /**
     * Nodes the user is meant to reach from this feature (e.g. the sketch it
     * consumes), shown as link rows in its panel row. A subset of `nodeIds` in
     * practice: `nodeIds` is what the body must watch, this is what the user needs
     * a door to. Dangles are dropped, not rendered.
     */
    references?(feature: F): FeatureNodeRef[];
    parameters(feature: F): FeatureParameter[];
    setParameter(feature: F, key: string, value: ParameterValue | boolean): F;
    /**
     * Writes the refs the last evaluation actually matched back into the feature
     * (re-anchoring — see `ShapeTracking.resolvedProfiles`/`resolvedEdges`). Each
     * handler knows where its refs live; a feature whose entry is absent is
     * returned unchanged.
     */
    applyResolvedRefs?(
        feature: F,
        refs: {
            resolvedProfiles?: ProfileRef[];
            resolvedEdges?: (EdgeRef | undefined)[];
            resolvedTargets?: ResolvedEndTargets;
        },
    ): F;
}

const handlers = new Map<string, FeatureHandler>();

export function registerFeature(type: string, handler: FeatureHandler): void {
    handlers.set(type, handler);
}

export function featureHandler(type: string): FeatureHandler | undefined {
    return handlers.get(type);
}

export function evaluateFeature(feature: FeatureData, context: FeatureContext): Result<IShape> {
    const handler = handlers.get(feature.type);
    if (handler === undefined) return Result.err(`Unknown feature type: ${feature.type}`);
    return handler.evaluate(feature, context);
}

/**
 * Whether `feature.suppressBy` suppresses the feature under `scope` right now — the whole test, with
 * none of the bookkeeping a rebuild does around it (warning about a variable that will not resolve,
 * remembering which features a variable took out).
 *
 * `undefined` means the named variable is missing or not a finite number, and that suppresses
 * NOTHING: a typo'd name must never silently hide geometry, and the caller is the one that says so
 * (a rebuild warns, a preview has nothing to warn into).
 *
 * The distinction matters because a snapshot preview has to ask the SAME question the real run asks
 * (`evaluateChainSnapshot`) without writing the real run's records: reading only `feature.suppressed`
 * there left variable-suppressed features in the preview's chain, so the faces it offered to pick
 * were not the ones the chain would have.
 */
export function suppressionOf(feature: FeatureData, scope: Scope): boolean | undefined {
    const suppressBy = feature.suppressBy;
    if (suppressBy === undefined) return false;
    const value = scope.get(suppressBy.variable)?.value;
    if (value === undefined || !Number.isFinite(value)) return undefined;
    return suppressBy.invert === true ? value !== 0 : value === 0;
}
