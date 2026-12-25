// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { BoundingBox, type XYZ } from "../math";
import { LENGTH_UNITS } from "../parameters/unitSpec";
import { property } from "../property";
import { serializable, serialize } from "../serialize";
import type { AnnotationAssociation, ResolvedAssociation } from "./annotationAssociation";
import { Annotation } from "./annotationBase";
import type { TextAnnotationOptions } from "./annotationTypes";
import { DIMENSION_TEXT_HEIGHT } from "./dimensionLayout";

/**
 * A note: a line of text placed in space, with a leader back to whatever it is
 * about. The leader is what makes it an annotation rather than a floating label —
 * without one the text stands alone, which the model allows and the visual draws.
 * The text faces the camera (see the visual), so a note reads from any side.
 */
@serializable()
export class TextAnnotation extends Annotation {
    declare readonly annotationType: "text";

    @serialize()
    @property("text.content")
    get content(): string {
        return this.getPrivateValue("content");
    }
    set content(value: string) {
        this.setProperty("content", value);
    }

    /** Where the text sits — the free end of the leader. */
    @serialize()
    get position(): XYZ {
        return this.getPrivateValue("position");
    }
    set position(value: XYZ) {
        this.setProperty("position", value);
    }

    /** The point the leader points at; undefined draws no leader at all. */
    @serialize()
    get leaderPoint(): XYZ | undefined {
        return this.getPrivateValue("leaderPoint", undefined);
    }
    set leaderPoint(value: XYZ | undefined) {
        this.setProperty("leaderPoint", value);
    }

    /** World-space height of the text (mm), the same size a dimension reads at. */
    @serialize()
    @property("dimension.textHeight", { unit: LENGTH_UNITS })
    get textHeight(): number {
        return this.getPrivateValue("textHeight", DIMENSION_TEXT_HEIGHT);
    }
    set textHeight(value: number) {
        if (value > 0) this.setProperty("textHeight", value);
    }

    override boundingBox(): BoundingBox | undefined {
        const points = [this.position];
        if (this.leaderPoint !== undefined) points.push(this.leaderPoint);
        return BoundingBox.fromPoints(points);
    }

    /**
     * The leader follows its anchored point, and the text keeps the offset the user
     * gave it: the whole callout moves with the geometry rather than stretching the
     * leader across the viewport to a stale text position.
     */
    protected override applyAssociation(
        _association: AnnotationAssociation,
        resolved: ResolvedAssociation,
    ): boolean {
        if (resolved.kind !== "point" || this.leaderPoint === undefined) return false;

        const inverse = this.worldTransform().invert();
        if (inverse === undefined) return false;

        const leader = inverse.ofPoint(resolved.point);
        const delta = leader.sub(this.leaderPoint);
        this.writeDerivedPoints({
            leaderPoint: leader,
            position: this.position.add(delta),
        });
        return true;
    }

    constructor(options: TextAnnotationOptions) {
        super(options);
        this.setPrivateValue("content", options.content);
        this.setPrivateValue("position", options.position);
        this.setPrivateValue("leaderPoint", options.leaderPoint);
        if (options.textHeight !== undefined) this.setPrivateValue("textHeight", options.textHeight);
    }
}
