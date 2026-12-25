// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { I18nKeys } from "../i18n";
import { BoundingBox, type XYZ } from "../math";
import { LENGTH_UNITS } from "../parameters/unitSpec";
import { property } from "../property";
import { serializable, serialize } from "../serialize";
import type {
    AnnotationAssociation,
    CircleEdgeAssociation,
    EdgePairAssociation,
    PointPairAssociation,
    ResolvedAssociation,
    ResolvedCircleEdge,
    ResolvedLine,
} from "./annotationAssociation";
import { Annotation, plain, rotateLeader } from "./annotationBase";
import type { DimensionAnnotationOptions, DimensionType } from "./annotationTypes";
import {
    angleFromLines,
    angleTextPlacement,
    angleTextPoint,
    angularDimensionSweep,
    DIMENSION_TEXT_HEIGHT,
    linearTextPlacement,
    linearTextPoint,
} from "./dimensionLayout";
import { type DimensionMeasurement, measurementText } from "./dimensionText";

@serializable()
export class DimensionAnnotation extends Annotation {
    declare readonly annotationType: "dimension";

    @serialize()
    get dimensionType(): DimensionType {
        return this.getPrivateValue("dimensionType", "linear");
    }
    set dimensionType(value: DimensionType) {
        this.setProperty("dimensionType", value);
    }

    @serialize()
    get startPoint(): XYZ {
        return this.getPrivateValue("startPoint");
    }
    set startPoint(value: XYZ) {
        this.setProperty("startPoint", value);
    }

    @serialize()
    get endPoint(): XYZ {
        return this.getPrivateValue("endPoint");
    }
    set endPoint(value: XYZ) {
        this.setProperty("endPoint", value);
    }

    @serialize()
    get textPoint(): XYZ {
        return this.getPrivateValue("textPoint");
    }
    set textPoint(value: XYZ) {
        this.setProperty("textPoint", value);
    }

    /** The angle vertex — set only on angular dimensions, undefined otherwise. */
    @serialize()
    get centerPoint(): XYZ | undefined {
        return this.getPrivateValue("centerPoint", undefined);
    }
    set centerPoint(value: XYZ | undefined) {
        this.setProperty("centerPoint", value);
    }

    /** The circle's axis — set only on radial/diameter dimensions, pinning their plane. */
    @serialize()
    get planeNormal(): XYZ | undefined {
        return this.getPrivateValue("planeNormal", undefined);
    }
    set planeNormal(value: XYZ | undefined) {
        this.setProperty("planeNormal", value);
    }

    /**
     * World-space height of the dimension text (mm) — the whole annotation
     * (arrows, extension gaps) scales with it. Non-positive values are refused:
     * they would make the layout collapse instead of drawing.
     */
    @serialize()
    @property("dimension.textHeight", { unit: LENGTH_UNITS })
    get textHeight(): number {
        return this.getPrivateValue("textHeight", DIMENSION_TEXT_HEIGHT);
    }
    set textHeight(value: number) {
        if (value > 0) this.setProperty("textHeight", value);
    }

    /**
     * Text shown instead of the measured value — a `<>` inside it expands to that
     * value, so "Ø<>" draws as "Ø10". Empty (the default) shows the measurement
     * with the dimension kind's affix (R / Ø / °).
     */
    @serialize()
    @property("dimension.textOverride")
    get textOverride(): string {
        return this.getPrivateValue("textOverride", "");
    }
    set textOverride(value: string) {
        this.setProperty("textOverride", value);
    }

    /**
     * The measured value, derived from the attachment points — never stored. An
     * angular dimension reports the drawn sweep in degrees (the text point picks
     * the reflex side, so the number and the arc never disagree); the rest report
     * a distance.
     */
    get value(): number {
        if (this.dimensionType === "angular" && this.centerPoint !== undefined) {
            const sweep = angularDimensionSweep(
                this.centerPoint,
                this.startPoint,
                this.endPoint,
                this.textPoint,
            );
            if (sweep !== undefined) return (Math.abs(sweep) * 180) / Math.PI;
        }
        return this.startPoint.distanceTo(this.endPoint);
    }

    /** How this dimension's kind reads: a radial dimension is a radius, an angular one an angle. */
    get measurement(): DimensionMeasurement {
        switch (this.dimensionType) {
            case "radial":
                return "radius";
            case "diameter":
                return "diameter";
            case "angular":
                return "angle";
            default:
                return "length";
        }
    }

    /**
     * The dimension text: the override as written (with `<>` expanded to the digits), or
     * the measured value with its kind's affix — `R12`, `Ø24`, `45°`. The digits
     * and affixes are the ones every dimension reads with; see `dimensionText`.
     */
    formattedValue(digits?: number): string {
        const text = measurementText(this.measurement, this.value, digits);
        if (this.textOverride !== "") return this.textOverride.replaceAll("<>", text.value);
        return `${text.prefix}${text.value}${text.suffix}`;
    }

    /**
     * Re-reads the label placement from the current points, for a grip drag of the text
     * point that must survive the next rebuild. Each association kind stores its own
     * placement shape; the points themselves say where the user put the label.
     */
    refreshAssociationPlacement(): void {
        const association = this.association;
        if (association === undefined) return;

        const world = this.worldTransform();
        const start = world.ofPoint(this.startPoint);
        const end = world.ofPoint(this.endPoint);
        const text = world.ofPoint(this.textPoint);

        switch (association.kind) {
            case "circleEdge": {
                if (this.planeNormal === undefined) return;
                const center = this.dimensionType === "diameter" ? start.add(end).multiply(0.5) : start;
                const axis = world.ofVector(this.planeNormal).normalize();
                const leader = text.sub(center).normalize();
                if (axis === undefined || leader === undefined) return;
                this.association = {
                    ...association,
                    axis: plain(axis),
                    leader: plain(leader),
                    distance: text.distanceTo(center),
                };
                return;
            }
            case "pointPair": {
                const placement = linearTextPlacement(start, end, text);
                if (placement !== undefined) this.association = { ...association, placement };
                return;
            }
            case "edgePair": {
                if (this.centerPoint === undefined) return;
                const vertex = world.ofPoint(this.centerPoint);
                const placement = angleTextPlacement(vertex, start, end, text);
                if (placement !== undefined) this.association = { ...association, placement };
                return;
            }
            default:
                return;
        }
    }

    protected override applyAssociation(
        association: AnnotationAssociation,
        resolved: ResolvedAssociation,
    ): boolean {
        switch (resolved.kind) {
            case "circleEdge":
                return association.kind === "circleEdge"
                    ? this.applyCircleEdge(association, resolved.circle)
                    : false;
            case "pointPair":
                return association.kind === "pointPair"
                    ? this.applyPointPair(association, resolved.start, resolved.end)
                    : false;
            case "edgePair":
                return association.kind === "edgePair"
                    ? this.applyEdgePair(association, resolved.first, resolved.second)
                    : false;
            default:
                return false;
        }
    }

    /**
     * Writes a resolved world-space circle back into the annotation's local points.
     *
     * The contract is explicit because the annotation's points are local while the
     * resolver answers in world space: the circle and its placement go through the
     * inverse of `worldTransform()`, never assuming an identity transform. The stored
     * leader is rotated with the axis so a rotated body carries the label along.
     */
    private applyCircleEdge(association: CircleEdgeAssociation, edge: ResolvedCircleEdge): boolean {
        const inverse = this.worldTransform().invert();
        const axisWorld = edge.axis.normalize();
        const leaderWorld = rotateLeader(association.leader, association.axis, axisWorld);
        if (inverse === undefined || axisWorld === undefined || leaderWorld === undefined) return false;

        const centerLocal = inverse.ofPoint(edge.center);
        const rimLocal = inverse.ofPoint(edge.center.add(leaderWorld.multiply(edge.radius)));
        const textLocal = inverse.ofPoint(edge.center.add(leaderWorld.multiply(association.distance)));
        const dirLocal = rimLocal.sub(centerLocal).normalize();
        const axisLocal = inverse.ofVector(axisWorld).normalize();
        if (dirLocal === undefined || axisLocal === undefined) return false;

        const radiusLocal = centerLocal.distanceTo(rimLocal);
        const startLocal =
            this.dimensionType === "diameter" ? centerLocal.sub(dirLocal.multiply(radiusLocal)) : centerLocal;
        const endLocal = centerLocal.add(dirLocal.multiply(radiusLocal));

        this.writeDerivedPoints({
            startPoint: startLocal,
            endPoint: endLocal,
            textPoint: textLocal,
            planeNormal: axisLocal,
        });
        return true;
    }

    /** A linear distance: the two anchored points, with the label kept in its frame. */
    private applyPointPair(association: PointPairAssociation, startWorld: XYZ, endWorld: XYZ): boolean {
        const inverse = this.worldTransform().invert();
        if (inverse === undefined) return false;

        const text = association.placement
            ? linearTextPoint(startWorld, endWorld, association.placement)
            : undefined;
        if (association.placement !== undefined && text === undefined) return false;

        this.writeDerivedPoints({
            startPoint: inverse.ofPoint(startWorld),
            endPoint: inverse.ofPoint(endWorld),
            ...(text !== undefined ? { textPoint: inverse.ofPoint(text) } : {}),
        });
        return true;
    }

    /** An angular dimension: the two edges' vertex and directions, and the label's sector. */
    private applyEdgePair(
        association: EdgePairAssociation,
        first: ResolvedLine,
        second: ResolvedLine,
    ): boolean {
        const angle = angleFromLines(first, second);
        if (angle === undefined) return false;

        const text = angleTextPoint(angle.vertex, angle.p1, angle.p2, association.placement);
        const inverse = this.worldTransform().invert();
        if (text === undefined || inverse === undefined) return false;

        this.writeDerivedPoints({
            centerPoint: inverse.ofPoint(angle.vertex),
            startPoint: inverse.ofPoint(angle.p1),
            endPoint: inverse.ofPoint(angle.p2),
            textPoint: inverse.ofPoint(text),
        });
        return true;
    }

    constructor(options: DimensionAnnotationOptions) {
        super(options);
        this.setPrivateValue("dimensionType", options.dimensionType ?? "linear");
        this.setPrivateValue("startPoint", options.startPoint);
        this.setPrivateValue("endPoint", options.endPoint);
        this.setPrivateValue("textPoint", options.textPoint);
        if (options.centerPoint !== undefined) {
            this.setPrivateValue("centerPoint", options.centerPoint);
        }
        if (options.planeNormal !== undefined) {
            this.setPrivateValue("planeNormal", options.planeNormal);
        }
        if (options.textHeight !== undefined && options.textHeight > 0) {
            this.setPrivateValue("textHeight", options.textHeight);
        }
        if (options.textOverride !== undefined) {
            this.setPrivateValue("textOverride", options.textOverride);
        }
    }

    override display(): I18nKeys {
        return "annotation.dimension";
    }

    override boundingBox(): BoundingBox | undefined {
        const points = [this.startPoint, this.endPoint, this.textPoint];
        if (this.centerPoint !== undefined) points.push(this.centerPoint);
        return BoundingBox.fromPoints(points);
    }
}
