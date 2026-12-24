// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.
// TASK-45 dot 4: large-drawing display guards (pure, unit-tested).

/** Cap DPR: phone DPR 3 renders 2.25x the pixels of DPR 2 for no CAD gain. */
export function cappedPixelRatio(devicePixelRatio: number, max = 2): number {
    if (!Number.isFinite(devicePixelRatio) || devicePixelRatio <= 0) return 1;
    return Math.min(devicePixelRatio, max);
}

/** LOD: hide a detail whose projected size is under `minPx` screen pixels. */
export function lodVisible(sizeMm: number, viewHeightMm: number, viewportPx: number, minPx = 2): boolean {
    if (sizeMm <= 0 || viewHeightMm <= 0 || viewportPx <= 0) return true;
    return (sizeMm / viewHeightMm) * viewportPx >= minPx;
}

/** Pattern/array guard: refuse counts that would freeze the tab. */
export const MAX_PATTERN_INSTANCES = 50000;
export function patternCountAllowed(count: number): boolean {
    return Number.isInteger(count) && count >= 0 && count <= MAX_PATTERN_INSTANCES;
}

/** Origin rebase: Float32 positions lose ~0.06mm at 1e6mm, ~0.5mm at 1e7mm. */
export function rebasePositions(
    positions: ArrayLike<number>,
    origin: { x: number; y: number; z: number },
): Float32Array {
    const out = new Float32Array(positions.length);
    for (let i = 0; i + 2 < positions.length; i += 3) {
        out[i] = positions[i] - origin.x;
        out[i + 1] = positions[i + 1] - origin.y;
        out[i + 2] = positions[i + 2] - origin.z;
    }
    return out;
}
