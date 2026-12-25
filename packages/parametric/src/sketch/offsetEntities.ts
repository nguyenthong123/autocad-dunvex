// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { Precision, Result } from "@chili3d/core";
import { pointLineReading } from "./editor/dimensionLayout";
import { distanceRefs, planOffset } from "./offsetPlan";
import type { CopyPoint, LineTies, OffsetCopy, OffsetOutcome } from "./offsetShared";
import { type SketchOperationResult, SketchSolveError } from "./sketchError";
import { ConstraintKind, type SketchEntityData, type SketchPointRef } from "./sketchModel";
import type { SketchSolver } from "./solver";
import { centerRef, lineRefs } from "./solverEntities";

export function offsetEntities(
    solver: SketchSolver,
    sourceIds: readonly number[],
    distance: number,
    tolerance: number,
): SketchOperationResult<OffsetOutcome> {
    const tol = Math.max(tolerance, 1e-6);
    if (Math.abs(distance) <= Precision.Distance) {
        return Result.err("The offset distance is too small");
    }

    const plan = planOffset(solver, sourceIds, distance, tol);
    if (!plan.isOk) return Result.err(plan.error);
    const { copies, joints, lines: lineTies, branched, noJoin } = plan.value;

    const snapshot = solver.toData();
    const copyIds = copies.map((copy) => addCopy(solver, copy));
    for (const [first, second] of joints) {
        solver.addConstraint({
            kind: ConstraintKind.P2PCoincident,
            refs: [copyPointRef(copyIds, first), copyPointRef(copyIds, second)],
        });
    }
    const dimensions = tieLines(solver, lineTies, copyIds);
    if (!dimensions.isOk) {
        solver.reset(snapshot);
        return Result.err(dimensions.error);
    }
    tieRoundCopies(solver, copies, copyIds);

    const outcome = solver.solve(true);
    if (outcome.result === "Conflicting" || outcome.result === "Diverged" || outcome.result === "Stalled") {
        solver.reset(snapshot);
        return Result.err(
            new SketchSolveError(`The sketch could not solve after the offset (${outcome.result})`),
        );
    }
    return Result.ok({
        createdEntityIds: copyIds,
        dimensions: dimensions.value,
        branched,
        noJoin,
    });
}

/** One of a copy's points as a ref the solver takes — its id is known only after creation. */
function copyPointRef(copyIds: readonly number[], point: CopyPoint): SketchPointRef {
    return { entityId: copyIds[point.copyIndex], pointIndex: point.pointIndex };
}

/**
 * Holds every line copy to its source, one `tieLine` at a time, and collects the
 * dimensions they land as for the caller to anchor.
 */
function tieLines(
    solver: SketchSolver,
    ties: readonly LineTies[],
    copyIds: readonly number[],
): Result<OffsetOutcome["dimensions"]> {
    const dimensions: OffsetOutcome["dimensions"][number][] = [];
    for (const tie of ties) {
        const tied = tieLine(solver, tie, copyIds);
        if (!tied.isOk) return Result.err(tied.error);
        dimensions.push(tied.value);
    }
    return Result.ok(dimensions);
}

/**
 * One line copy held to its source: `Parallel` for the direction, a `P2LDistance` for the
 * offset — a datum, so it lands as an editable dimension — and a `Perpendicular` per free
 * end, which is what stops the copy sliding along its own line (see `LineTies`).
 *
 * A copy whose measuring point ended up on the source line (a distance under the sketch's
 * own coincidence scale) is refused rather than tied to nothing.
 */
function tieLine(
    solver: SketchSolver,
    tie: LineTies,
    copyIds: readonly number[],
): Result<OffsetOutcome["dimensions"][number]> {
    const copyId = copyIds[tie.copyIndex];
    solver.addConstraint({
        kind: ConstraintKind.Parallel,
        refs: [...lineRefs(tie.source.id), ...lineRefs(copyId)],
    });
    const point = copyPointRef(copyIds, { copyIndex: tie.copyIndex, pointIndex: 0 });
    const line = distanceRefs(solver, point, tie.source);
    const { datum, reading } = pointLineReading(
        solver.pointOf(point),
        solver.pointOf(line[0]),
        solver.pointOf(line[1]),
    );
    if (reading <= Precision.Distance) {
        return Result.err("The offset distance is too small");
    }
    const constraintId = solver.addConstraint({
        kind: ConstraintKind.P2LDistance,
        refs: [point, line[0], line[1]],
        datum,
    });
    tieFreeEnds(solver, tie, copyId);
    return Result.ok({ constraintId, point, line });
}

/**
 * Pins every end no corner did, so a copy cannot slide along its own line or change
 * length behind the source's back — the reason each is a `Perpendicular` rather than a
 * distance is in `LineTies`.
 */
function tieFreeEnds(solver: SketchSolver, tie: LineTies, copyId: number): void {
    for (const pointIndex of tie.freePoints) {
        solver.addConstraint({
            kind: ConstraintKind.Perpendicular,
            refs: [
                ...lineRefs(tie.source.id),
                { entityId: tie.source.id, pointIndex },
                { entityId: copyId, pointIndex },
            ],
        });
    }
}

/**
 * Holds every circle and arc copy concentric with its source. It is all there is to tie
 * them by: a radius that follows the source's would take a "difference of radii" the
 * solver has no constraint for (see the module header).
 */
function tieRoundCopies(
    solver: SketchSolver,
    copies: readonly OffsetCopy[],
    copyIds: readonly number[],
): void {
    for (const [index, copy] of copies.entries()) {
        const kind = copy.source.type;
        // a circle or an arc reads "centre" and nothing else; an `offsetCurve` copy's point 0
        // would be its first *control point* (of the source it reads), not a centre
        if (kind !== "circle" && kind !== "arc") continue;
        solver.addConstraint({
            kind: ConstraintKind.P2PCoincident,
            refs: [centerRef(copy.source.id), centerRef(copyIds[index])],
        });
    }
}

/** Adds one copy's geometry and keeps its construction flag; the ties come after. */
function addCopy(solver: SketchSolver, copy: OffsetCopy): number {
    const id = solver.addEntityFromParams(copy.type, copy.params, copy.nurbs, copy.offset);
    if (copy.construction) solver.setConstruction(id, true);
    return id;
}

/**
 * The meshes-to-be of an offset, as entity data in sketch coordinates — what the drag
 * handle previews. The preview and the op decide the geometry through the same
 * `planOffset`, so a preview can never show a copy the op would not make. The ids are
 * the sources' own: nothing addresses a preview copy, it is only ever meshed. An offset
 * the op would refuse previews as nothing at all, which is what refusing looks like
 * before the confirm rather than after it.
 */
export function offsetPreview(
    solver: SketchSolver,
    sourceIds: readonly number[],
    distance: number,
    tolerance: number,
): SketchEntityData[] {
    const tol = Math.max(tolerance, 1e-6);
    if (Math.abs(distance) <= Precision.Distance) return [];
    const plan = planOffset(solver, sourceIds, distance, tol);
    if (!plan.isOk) return [];
    return plan.value.copies.map((copy) => ({
        id: copy.source.id,
        // the copy's own kind, not the source's: an `offsetCurve` copy previews as the entity
        // it is, so the drawn curve is the one the op would build rather than the source's
        type: copy.type,
        params: copy.params,
        ...(copy.nurbs === undefined ? {} : { nurbs: copy.nurbs }),
        ...(copy.offset === undefined ? {} : { offset: copy.offset }),
        ...(copy.construction ? { construction: true } : {}),
    }));
}
