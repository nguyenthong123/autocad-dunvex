// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import type { IDocument } from "../document";
import type { XYZ } from "../math";

export const AnnotationTypes = ["dimension", "text", "refInfiniteLine", "refSegment"] as const;
export type AnnotationType = (typeof AnnotationTypes)[number];

export interface AnnotationOptionsBase {
    document: IDocument;
    annotationType: AnnotationType;
    name: string;
    id?: string;
    color?: number;
    visible?: boolean;
}

export type DimensionType = "linear" | "angular" | "radial" | "diameter";

export interface DimensionAnnotationOptions extends AnnotationOptionsBase {
    annotationType: "dimension";
    startPoint: XYZ;
    endPoint: XYZ;
    /** Where the user placed the dimension text; fixes the dimension plane and offset side. */
    textPoint: XYZ;
    /** The angle vertex — only an angular dimension carries one. */
    centerPoint?: XYZ;
    /**
     * The circle's axis — only radial/diameter dimensions carry one. Their three
     * points are collinear by construction, so the dimension plane cannot be
     * rederived from them; this pins it.
     */
    planeNormal?: XYZ;
    dimensionType?: DimensionType;
    /** World-space text height (mm); arrows and gaps scale with it. Defaults to `DIMENSION_TEXT_HEIGHT`. */
    textHeight?: number;
    /** Text shown instead of the measured value; `<>` inside it stands for that value. */
    textOverride?: string;
}

export interface TextAnnotationOptions extends AnnotationOptionsBase {
    annotationType: "text";
    content: string;
    position: XYZ;
    /** Where the leader points; leave it out for text that stands on its own. */
    leaderPoint?: XYZ;
    /** World-space text height (mm). Defaults to `DIMENSION_TEXT_HEIGHT`. */
    textHeight?: number;
}

export interface RefInfiniteLineAnnotationOptions extends AnnotationOptionsBase {
    annotationType: "refInfiniteLine";
    point: XYZ;
    direction: XYZ;
}

export interface RefSegmentAnnotationOptions extends AnnotationOptionsBase {
    annotationType: "refSegment";
    startPoint: XYZ;
    endPoint: XYZ;
}

export type AnnotationOptions =
    | DimensionAnnotationOptions
    | TextAnnotationOptions
    | RefInfiniteLineAnnotationOptions
    | RefSegmentAnnotationOptions;
