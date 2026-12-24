// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import test from "node:test";
import { gzipSync } from "node:zlib";

process.env.DATA_DIR = "./data/test_gzip_body";
process.env.PORT = "3457";
const { readBody } = await import("../storageServer.mjs");

function req(body, encoding) {
    const stream = Readable.from([body]);
    stream.headers = encoding ? { "content-encoding": encoding } : {};
    return stream;
}

test("TASK-45 dot 2: gzip body decompresses", async () => {
    const json = JSON.stringify({ nodes: Array.from({ length: 5000 }, (_, i) => ({ id: i })) });
    const out = await readBody(req(gzipSync(json), "gzip"));
    assert.equal(out, json);
});

test("TASK-45 dot 2: plain body unchanged, oversize plain 413", async () => {
    assert.equal(await readBody(req(Buffer.from('{"a":1}'))), '{"a":1}');
    await assert.rejects(readBody(req(Buffer.alloc(2048)), 1024), /PAYLOAD_TOO_LARGE/);
});
