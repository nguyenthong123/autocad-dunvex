// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { DimensionAnnotation, type IDocument, Id, TextAnnotation, Transaction, XYZ } from "@chili3d/core";
import type { JsonSchema, Tool } from "../llm/types";
import { buildCapabilityTools } from "./capabilityEngine";
import { getDocument } from "./documentContext";

const POINT_2D_SCHEMA: JsonSchema = {
    type: "object",
    properties: {
        x: { type: "number", description: "X coordinate in millimetres." },
        y: { type: "number", description: "Y coordinate in millimetres." },
    },
    required: ["x", "y"],
    additionalProperties: false,
};

const ENTITY_VARIANTS = [
    {
        type: "object",
        properties: {
            type: { const: "line" },
            start: POINT_2D_SCHEMA,
            end: POINT_2D_SCHEMA,
            name: { type: "string" },
        },
        required: ["type", "start", "end"],
        additionalProperties: false,
    },
    {
        type: "object",
        properties: {
            type: { const: "rectangle" },
            origin: POINT_2D_SCHEMA,
            width: { type: "number", exclusiveMinimum: 0 },
            height: { type: "number", exclusiveMinimum: 0 },
            name: { type: "string" },
        },
        required: ["type", "origin", "width", "height"],
        additionalProperties: false,
    },
    {
        type: "object",
        properties: {
            type: { const: "circle" },
            center: POINT_2D_SCHEMA,
            radius: { type: "number", exclusiveMinimum: 0 },
            name: { type: "string" },
        },
        required: ["type", "center", "radius"],
        additionalProperties: false,
    },
    {
        type: "object",
        properties: {
            type: { const: "arc" },
            center: POINT_2D_SCHEMA,
            radius: { type: "number", exclusiveMinimum: 0 },
            startAngle: { type: "number", minimum: 0, maximum: 360 },
            endAngle: { type: "number", minimum: 0, maximum: 360 },
            name: { type: "string" },
        },
        required: ["type", "center", "radius", "startAngle", "endAngle"],
        additionalProperties: false,
    },
    {
        type: "object",
        properties: {
            type: { const: "text" },
            content: { type: "string", minLength: 1, maxLength: 5000 },
            position: POINT_2D_SCHEMA,
            textHeight: { type: "number", exclusiveMinimum: 0 },
            color: { type: "integer", minimum: 0, maximum: 16777215 },
            name: { type: "string" },
        },
        required: ["type", "content", "position"],
        additionalProperties: false,
    },
    {
        type: "object",
        properties: {
            type: { const: "dimension" },
            startPoint: POINT_2D_SCHEMA,
            endPoint: POINT_2D_SCHEMA,
            textPoint: POINT_2D_SCHEMA,
            textHeight: { type: "number", exclusiveMinimum: 0 },
            textOverride: { type: "string", maxLength: 200 },
            color: { type: "integer", minimum: 0, maximum: 16777215 },
            name: { type: "string" },
        },
        required: ["type", "startPoint", "endPoint", "textPoint"],
        additionalProperties: false,
    },
];

const SINGLE_ENTITY_SCHEMA: JsonSchema = {
    type: "object",
    properties: {
        type: { type: "string", enum: ["line", "rectangle", "circle", "arc", "text", "dimension"] },
    },
    required: ["type"],
    oneOf: ENTITY_VARIANTS,
};

const BATCH_SCHEMA: JsonSchema = {
    type: "object",
    properties: {
        entities: {
            type: "array",
            minItems: 1,
            maxItems: 100,
            items: { oneOf: ENTITY_VARIANTS },
        },
    },
    required: ["entities"],
    additionalProperties: false,
};

interface EntityInput extends Record<string, unknown> {
    type?: unknown;
    name?: unknown;
    start?: unknown;
    end?: unknown;
    origin?: unknown;
    width?: unknown;
    height?: unknown;
    center?: unknown;
    radius?: unknown;
    startAngle?: unknown;
    endAngle?: unknown;
    content?: unknown;
    position?: unknown;
    textHeight?: unknown;
    color?: unknown;
    startPoint?: unknown;
    endPoint?: unknown;
    textPoint?: unknown;
    textOverride?: unknown;
}

interface PreparedEntity {
    index: number;
    op?: Record<string, unknown>;
    annotation?: DimensionAnnotation | TextAnnotation;
}

export function buildEntityTools(): Tool[] {
    return [
        {
            name: "add_entity",
            description:
                "Create one 2D entity in the active document: line, rectangle, circle, arc, text, or linear dimension. Coordinates are XY millimetres on z=0; angles are degrees counter-clockwise. Required fields depend on type and are listed in the schema. Returns documentId and the created entity id. Common errors: no active document, non-finite/degenerate geometry, or non-positive size. Layers and polylines are not supported by the current document model.",
            parameters: SINGLE_ENTITY_SCHEMA,
            handler: async (args) => addEntities([args]),
        },
        {
            name: "batch_add_entities",
            description:
                "Create 1..100 2D entities in one atomic undoable operation. Supports line, rectangle, circle, arc, text, and linear dimension using the per-type fields in the schema. All coordinates are XY millimetres on z=0; angles are degrees counter-clockwise. Returns documentId and every created entity id with its zero-based input index. If any item is invalid or geometry creation fails, the whole batch rolls back and the error identifies the failing index when known. Layers and polylines are not supported by the current document model.",
            parameters: BATCH_SCHEMA,
            handler: async (args) => {
                const entities = args["entities"];
                if (!Array.isArray(entities)) {
                    return JSON.stringify({ error: "entities must be an array", index: 0 });
                }
                return addEntities(entities as EntityInput[]);
            },
        },
    ];
}

export async function applyAgentEntities(
    doc: IDocument,
    inputs: Record<string, unknown>[],
): Promise<{ created: Array<{ nodeId: string; index?: number }> }> {
    const created: Array<{ nodeId: string; index?: number }> = [];
    for (let i = 0; i < inputs.length; i += 100) {
        const text = await addEntities(inputs.slice(i, i + 100) as EntityInput[], doc);
        const parsed = JSON.parse(text);
        if (parsed.error) throw new Error(parsed.error);
        for (const item of parsed.created ?? [])
            created.push({ nodeId: item.nodeId, index: (item.index ?? 0) + i });
    }
    return { created };
}

async function addEntities(inputs: EntityInput[], docOverride?: IDocument): Promise<string> {
    const doc = docOverride ?? getDocument();
    if (!doc) return JSON.stringify({ error: "No active document." });
    if (inputs.length < 1 || inputs.length > 100) {
        return JSON.stringify({ error: "Expected between 1 and 100 entities.", index: 0 });
    }

    let prepared: PreparedEntity[];
    try {
        prepared = inputs.map((input, index) => prepareEntity(input, index, doc));
    } catch (error) {
        const index = Number((error as Error & { entityIndex?: number }).entityIndex ?? 0);
        return JSON.stringify({ error: errorMessage(error), index });
    }

    const shapeOps = prepared.flatMap((entity) => (entity.op ? [entity.op] : []));
    const opIndexes = new Map(
        prepared.flatMap((entity) => (entity.op ? [[String(entity.op["id"]), entity.index] as const] : [])),
    );
    let programResult: { created?: Array<{ id?: string; nodeId: string; name: string }> } = {};
    let currentAnnotationIndex: number | undefined;

    try {
        await Transaction.executeAsync(doc, "MCP batch add entities", async () => {
            for (const entity of prepared) {
                if (!entity.annotation) continue;
                currentAnnotationIndex = entity.index;
                doc.modelManager.addNode(entity.annotation);
            }
            if (prepared.some((entity) => entity.annotation)) doc.visual.update();

            if (shapeOps.length > 0) {
                currentAnnotationIndex = undefined;
                const programTool = buildCapabilityTools()[0];
                const result = await programTool.handler({ ops: shapeOps });
                const text = typeof result === "string" ? result : result.content;
                const parsed = JSON.parse(text);
                if (typeof parsed.error === "string") {
                    throw new Error(parsed.error);
                }
                programResult = parsed;
            }
        });
    } catch (error) {
        const message = errorMessage(error);
        const opId = /id "([^"]+)"/.exec(message)?.[1];
        const index = currentAnnotationIndex ?? (opId ? opIndexes.get(opId) : undefined);
        return JSON.stringify({
            error: message,
            ...(index !== undefined ? { index } : {}),
        });
    }

    const created = (programResult.created ?? []).map((item) => ({
        nodeId: item.nodeId,
        id: item.nodeId,
        name: item.name,
        index: item.id ? opIndexes.get(item.id) : undefined,
    }));
    for (const entity of prepared) {
        if (entity.annotation) {
            created.push({
                nodeId: entity.annotation.id,
                id: entity.annotation.id,
                name: entity.annotation.name,
                index: entity.index,
            });
        }
    }
    created.sort((left, right) => (left.index ?? 0) - (right.index ?? 0));
    return JSON.stringify({ documentId: doc.id, created });
}

function prepareEntity(input: EntityInput, index: number, doc: IDocument): PreparedEntity {
    try {
        if (!input || typeof input !== "object" || typeof input.type !== "string") {
            throw new Error("type is required");
        }
        const opId = `mcp_entity_${Id.generate()}_${index}`;
        const base = { index };
        switch (input.type) {
            case "line": {
                const start = point3(input.start);
                const end = point3(input.end);
                if (samePoint(start, end)) throw new Error("line start and end must differ");
                return {
                    ...base,
                    op: { id: opId, name: optionalName(input), method: "line", args: { start, end } },
                };
            }
            case "rectangle": {
                const origin = point3(input.origin);
                const width = positiveNumber(input.width, "width");
                const height = positiveNumber(input.height, "height");
                return {
                    ...base,
                    op: {
                        id: opId,
                        name: optionalName(input),
                        method: "rect",
                        args: {
                            plane: {
                                origin,
                                normal: { x: 0, y: 0, z: 1 },
                                xvec: { x: 1, y: 0, z: 0 },
                            },
                            dx: width,
                            dy: height,
                        },
                    },
                };
            }
            case "circle": {
                return {
                    ...base,
                    op: {
                        id: opId,
                        name: optionalName(input),
                        method: "circle",
                        args: {
                            normal: { x: 0, y: 0, z: 1 },
                            center: point3(input.center),
                            radius: positiveNumber(input.radius, "radius"),
                        },
                    },
                };
            }
            case "arc": {
                const center = point3(input.center);
                const radius = positiveNumber(input.radius, "radius");
                const startAngle = finiteNumber(input.startAngle, "startAngle");
                const endAngle = finiteNumber(input.endAngle, "endAngle");
                if (startAngle < 0 || endAngle > 360 || endAngle <= startAngle) {
                    throw new Error("arc angles must satisfy 0 <= startAngle < endAngle <= 360");
                }
                const radians = (startAngle * Math.PI) / 180;
                return {
                    ...base,
                    op: {
                        id: opId,
                        name: optionalName(input),
                        method: "arc",
                        args: {
                            normal: { x: 0, y: 0, z: 1 },
                            center,
                            start: {
                                x: center.x + radius * Math.cos(radians),
                                y: center.y + radius * Math.sin(radians),
                                z: 0,
                            },
                            angle: endAngle - startAngle,
                        },
                    },
                };
            }
            case "text": {
                const content = requireString(input.content, "content", 5000);
                const textHeight = optionalPositiveNumber(input.textHeight, "textHeight");
                const color = optionalColor(input.color);
                return {
                    ...base,
                    annotation: new TextAnnotation({
                        document: doc,
                        annotationType: "text",
                        name: optionalName(input) ?? "Text",
                        content,
                        position: point3(input.position),
                        ...(textHeight !== undefined ? { textHeight } : {}),
                        ...(color !== undefined ? { color } : {}),
                    }),
                };
            }
            case "dimension": {
                const startPoint = point3(input.startPoint);
                const endPoint = point3(input.endPoint);
                const textPoint = point3(input.textPoint);
                if (samePoint(startPoint, endPoint)) throw new Error("dimension points must differ");
                const textHeight = optionalPositiveNumber(input.textHeight, "textHeight");
                const textOverride =
                    input.textOverride === undefined
                        ? undefined
                        : requireString(input.textOverride, "textOverride", 200, true);
                const color = optionalColor(input.color);
                return {
                    ...base,
                    annotation: new DimensionAnnotation({
                        document: doc,
                        annotationType: "dimension",
                        dimensionType: "linear",
                        name: optionalName(input) ?? "Dimension",
                        startPoint,
                        endPoint,
                        textPoint,
                        ...(textHeight !== undefined ? { textHeight } : {}),
                        ...(textOverride !== undefined ? { textOverride } : {}),
                        ...(color !== undefined ? { color } : {}),
                    }),
                };
            }
            default:
                throw new Error(`unsupported entity type: ${input.type}`);
        }
    } catch (error) {
        throw Object.assign(new Error(errorMessage(error)), { entityIndex: index });
    }
}

function point3(value: unknown): XYZ {
    if (!value || typeof value !== "object") throw new Error("point must contain finite x and y values");
    const point = value as Record<string, unknown>;
    return new XYZ(finiteNumber(point["x"], "x"), finiteNumber(point["y"], "y"), 0);
}

function finiteNumber(value: unknown, name: string): number {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new Error(`${name} must be a finite number`);
    }
    return value;
}

function positiveNumber(value: unknown, name: string): number {
    const number = finiteNumber(value, name);
    if (number <= 0) throw new Error(`${name} must be greater than zero`);
    return number;
}

function optionalPositiveNumber(value: unknown, name: string): number | undefined {
    return value === undefined ? undefined : positiveNumber(value, name);
}

function optionalColor(value: unknown): number | undefined {
    if (value === undefined) return undefined;
    const color = finiteNumber(value, "color");
    if (!Number.isInteger(color) || color < 0 || color > 0xffffff) {
        throw new Error("color must be an integer from 0 to 16777215");
    }
    return color;
}

function requireString(value: unknown, name: string, maxLength: number, allowEmpty = false): string {
    if (typeof value !== "string" || value.length > maxLength || (!allowEmpty && !value.trim())) {
        throw new Error(
            `${name} must be a ${allowEmpty ? "string" : "non-empty string"} up to ${maxLength} characters`,
        );
    }
    return value;
}

function optionalName(input: EntityInput): string | undefined {
    return input.name === undefined ? undefined : requireString(input.name, "name", 200);
}

function samePoint(left: XYZ, right: XYZ): boolean {
    return left.isEqualTo(right);
}

function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}
