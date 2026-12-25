// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { XYZ } from "../src/math";
import * as facade from "../src/model/annotation";
import {
    Annotation,
    type AnnotationOptions,
    type AnnotationType,
    AnnotationTypes,
    DimensionAnnotation,
    type DimensionAnnotationOptions,
    type DimensionType,
    RefInfiniteLineAnnotation,
    type RefInfiniteLineAnnotationOptions,
    RefSegmentAnnotation,
    type RefSegmentAnnotationOptions,
    TextAnnotation,
    type TextAnnotationOptions,
} from "../src/model/annotation";
import { InternalClassName, Serializer } from "../src/serialize";
import { TestDocument } from "../test-utils";

// Compile-time lock: the facade keeps all 13 historical exports (6 runtime + 7 types).
type FacadeTypes = [
    AnnotationType,
    DimensionType,
    DimensionAnnotationOptions,
    TextAnnotationOptions,
    RefInfiniteLineAnnotationOptions,
    RefSegmentAnnotationOptions,
    AnnotationOptions,
];
const facadeTypeCount: FacadeTypes["length"] = 7;

describe("annotation facade", () => {
    const doc = new TestDocument() as any;

    test("exports exactly the historical runtime surface", () => {
        expect(facadeTypeCount).toBe(7);
        expect(Object.keys(facade).sort()).toEqual(
            [
                "Annotation",
                "AnnotationTypes",
                "DimensionAnnotation",
                "RefInfiniteLineAnnotation",
                "RefSegmentAnnotation",
                "TextAnnotation",
            ].sort(),
        );
        expect(AnnotationTypes).toEqual(["dimension", "text", "refInfiniteLine", "refSegment"]);
    });

    test.each([
        [
            "DimensionAnnotation",
            "dimension",
            () =>
                new DimensionAnnotation({
                    document: doc,
                    annotationType: "dimension",
                    name: "facade-dimension",
                    startPoint: XYZ.zero,
                    endPoint: new XYZ({ x: 3, y: 4, z: 0 }),
                    textPoint: new XYZ({ x: 1.5, y: 6, z: 0 }),
                }),
            DimensionAnnotation,
        ],
        [
            "TextAnnotation",
            "text",
            () =>
                new TextAnnotation({
                    document: doc,
                    annotationType: "text",
                    name: "facade-text",
                    content: "Hello",
                    position: new XYZ({ x: 1, y: 2, z: 3 }),
                }),
            TextAnnotation,
        ],
        [
            "RefInfiniteLineAnnotation",
            "refInfiniteLine",
            () =>
                new RefInfiniteLineAnnotation({
                    document: doc,
                    annotationType: "refInfiniteLine",
                    name: "facade-ref-line",
                    point: new XYZ({ x: 1, y: 0, z: 0 }),
                    direction: new XYZ({ x: 0, y: 1, z: 0 }),
                }),
            RefInfiniteLineAnnotation,
        ],
        [
            "RefSegmentAnnotation",
            "refSegment",
            () =>
                new RefSegmentAnnotation({
                    document: doc,
                    annotationType: "refSegment",
                    name: "facade-ref-segment",
                    startPoint: XYZ.zero,
                    endPoint: new XYZ({ x: 5, y: 0, z: 0 }),
                }),
            RefSegmentAnnotation,
        ],
    ])("%s survives a serializable roundtrip as an Annotation", (className, annotationType, create, ctor) => {
        const anno = create();
        expect(anno).toBeInstanceOf(Annotation);
        expect(anno).toBeInstanceOf(ctor);
        const serialized = Serializer.serializeObject(anno);
        expect(serialized[InternalClassName]).toBe(className);
        const restored = Serializer.deserializeObject(doc, serialized);
        expect(restored).toBeInstanceOf(ctor);
        expect(restored).toBeInstanceOf(Annotation);
        expect((restored as Annotation).annotationType).toBe(annotationType);
        expect((restored as Annotation).name).toBe(anno.name);
    });
});
