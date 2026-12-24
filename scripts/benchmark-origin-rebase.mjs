// TASK-45 dot 5: Float32 position precision at large coordinates + origin rebase cost.
for (const base of [1e5, 1e6, 1e7]) {
    const f = new Float32Array([base + 0.1]);
    console.log(`base ${base} float32 error mm ${(f[0] - (base + 0.1)).toFixed(4)}`);
}
const n = 50000;
const pos = new Float64Array(n * 3);
for (let i = 0; i < pos.length; i++) pos[i] = 1e6 + (i % 1000) * 0.1;
const t0 = performance.now();
const out = new Float32Array(pos.length);
for (let i = 0; i < pos.length; i++) out[i] = pos[i] - 1e6;
console.log(`rebase ${n} points ms ${(performance.now() - t0).toFixed(1)} sample ${out[1]}`);
