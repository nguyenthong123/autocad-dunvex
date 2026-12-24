// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.
// TASK-45 dot 1: fixed-sample large-drawing benchmark (no code changes).
// Measures serialize/parse/gzip size+time and heap for 1k/10k/50k entities
// shaped like serialized document nodes, against the 10MB storage PUT cap.
import { gunzipSync, gzipSync } from "node:zlib";

const CAP = 10 * 1024 * 1024;
function makeDocument(count) {
    const nodes = [];
    for (let i = 0; i < count; i++) {
        const x = (i % 250) * 1200;
        const y = Math.floor(i / 250) * 1200;
        nodes.push({
            __cla$$__: i % 3 === 0 ? "BoxNode" : "EditableShapeNode",
            id: `node-${i.toString(36)}-task45bench`,
            name: `Chi tiết ${i}`,
            visible: true,
            materialId: "mat-nano-400",
            transform: { origin: { x, y, z: 0 }, rotation: { x: 0, y: 0, z: 0 } },
            params: { length: 400, width: 3000, height: 9, x, y, z: 0 },
            shape: { kind: "box", bounds: [x, y, 0, x + 400, y + 3000, 9] },
        });
    }
    return { id: "task45-bench", name: "TASK-45 benchmark", version: "0.7.1", nodes };
}
function time(fn) {
    const t0 = performance.now();
    const out = fn();
    return [out, performance.now() - t0];
}
for (const count of [1000, 10000, 50000]) {
    const heapBefore = process.memoryUsage().heapUsed;
    const doc = makeDocument(count);
    const [json, serMs] = time(() => JSON.stringify(doc));
    const [gz, gzMs] = time(() => gzipSync(json, { level: 6 }));
    const [parsed, parseMs] = time(() => JSON.parse(gunzipSync(gz).toString("utf8")));
    const heapMb = (process.memoryUsage().heapUsed - heapBefore) / 1048576;
    console.log(
        JSON.stringify({
            entities: count,
            nodesParsed: parsed.nodes.length,
            jsonBytes: Buffer.byteLength(json),
            gzipBytes: gz.length,
            gzipRatio: +(gz.length / Buffer.byteLength(json)).toFixed(3),
            serializeMs: +serMs.toFixed(1),
            gzipMs: +gzMs.toFixed(1),
            gunzipParseMs: +parseMs.toFixed(1),
            heapDeltaMb: +heapMb.toFixed(1),
            jsonOverCap: Buffer.byteLength(json) > CAP,
            gzipOverCap: gz.length > CAP,
        }),
    );
}
