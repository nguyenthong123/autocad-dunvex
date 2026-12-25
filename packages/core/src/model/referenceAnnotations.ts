// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { BoundingBox, type XYZ } from "../math";
import { serializable, serialize } from "../serialize";
import type { AnnotationAssociation, ResolvedAssociation } from "./annotationAssociation";
import { Annotation } from "./annotationBase";
import type { RefInfiniteLineAnnotationOptions, RefSegmentAnnotationOptions } from "./annotationTypes";

@serializable()
export class RefInfiniteLineAnnotation extends Annotation {
    declare readonly annotationType: "refInfiniteLine";

    @serialize()
    get point(): XYZ {
        return this.getPrivateValue("point");
    }
    set point(value: XYZ) {
        this.setProperty("point", value);
    }

    @serialize()
    get direction(): XYZ {
        return this.getPrivateValue("direction");
    }
    set direction(value: XYZ) {
        this.setProperty("direction", value);
    }

    constructor(options: RefInfiniteLineAnnotationOptions) {
        super(options);
        this.setPrivateValue("point", options.point);
        this.setPrivateValue("direction", options.direction);
    }
}

@serializable()
export class RefSegmentAnnotation extends Annotation {
    declare readonly annotationType: "refSegment";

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

    /** Both ends follow their anchors, each independently (one may be a free point). */
    protected override applyAssociation(
        _association: AnnotationAssociation,
        resolved: ResolvedAssociation,
    ): boolean {
        if (resolved.kind !== "pointPair") return false;

        const inverse = this.worldTransform().invert();
        if (inverse === undefined) return false;

        this.writeDerivedPoints({
            startPoint: inverse.ofPoint(resolved.start),
            endPoint: inverse.ofPoint(resolved.end),
        });
        return true;
    }

    constructor(options: RefSegmentAnnotationOptions) {
        super(options);
        this.setPrivateValue("startPoint", options.startPoint);
        this.setPrivateValue("endPoint", options.endPoint);
    }

    override boundingBox(): BoundingBox | undefined {
        return BoundingBox.fromPoints([this.startPoint, this.endPoint]);
    }
}
