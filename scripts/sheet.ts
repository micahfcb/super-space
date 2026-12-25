// node scripts/sheet.ts <out.png> [ids or a file.ts]   A contact sheet: one row per build, best view, then the back, then the top.
// Text cannot be drawn here, so the row order is printed. A small z-buffer renderer, no packages.
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync, crc32 } from 'node:zlib';
import type { Build, Panel, Vec3 } from '../src/geom/types.ts';
import { centre, dot, normal, sub, unit, cross } from '../src/geom/analyze.ts';

const [out = '/tmp/sheet.png', ...args] = process.argv.slice(2);
const load = async (f: string) => Object.values(await import(pathToFileURL(resolve(f)).href)).flat().filter((b): b is Build => !!b && typeof b === 'object' && 'panels' in b);
const files = args.filter((a) => existsSync(a)), ids = args.filter((a) => !existsSync(a));
let list = files.length ? (await Promise.all(files.map(load))).flat() : await load(resolve(import.meta.dirname, '../src/builds/index.ts'));
if (ids.length) list = list.filter((b) => ids.includes(b.id));

const CELL = 340, PER = 2, VIEWS = 3;             // PER builds side by side
const W = CELL * VIEWS * PER, H = CELL * Math.ceil(list.length / PER);
const img = new Uint8Array(W * H * 3).fill(236);

function edge(p: Vec3, v: Vec3[], n: Vec3) {      // distance inside each side
  let best = Infinity;
  v.forEach((a, i) => { best = Math.min(best, dot(sub(p, a), cross(n, unit(sub(v[(i + 1) % v.length], a))))); });
  return best;
}
function hole(p: Vec3, t: Panel) {
  if (t.shape !== 'window' && t.shape !== 'door') return false;
  const c = centre(t), d = sub(p, c), u = unit(sub(t.v[1], t.v[0])), w = unit(sub(t.v[2], t.v[1]));
  const [a, b] = t.shape === 'door' ? [0.8, 0.3] : [0.32, 0.32];
  return Math.abs(dot(d, u)) < a && Math.abs(dot(d, w)) < b;
}
function draw(b: Build, ox: number, oy: number, az: number, el: number) {
  const A = az * Math.PI / 180, E = el * Math.PI / 180;
  const back: Vec3 = [Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E)];
  const right: Vec3 = [Math.cos(A), 0, -Math.sin(A)], up = cross(back, right), sun = unit([0.5, 1, 0.8]);
  const all = b.panels.flatMap((p) => p.v), X = all.map((v) => dot(v, right)), Yy = all.map((v) => dot(v, up));
  const [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Yy), Math.max(...Yy)];
  const k = (CELL - 40) / Math.max(x1 - x0, y1 - y0, 2.2), z = new Float32Array(CELL * CELL).fill(-1e9);
  for (const p of b.panels) {
    const n = normal(p), nd = dot(n, back);
    if (Math.abs(nd) < 1e-4) continue;
    const light = 0.62 + 0.38 * Math.abs(dot(nd < 0 ? [-n[0], -n[1], -n[2]] : n, sun));
    const sx = p.v.map((v) => dot(v, right)), sy = p.v.map((v) => dot(v, up));
    const px = (x: number) => CELL / 2 + (x - (x0 + x1) / 2) * k, py = (y: number) => CELL / 2 - (y - (y0 + y1) / 2) * k;
    for (let j = Math.max(0, Math.floor(py(Math.max(...sy)))); j <= Math.min(CELL - 1, py(Math.min(...sy)) + 1); j++)
      for (let i = Math.max(0, Math.floor(px(Math.min(...sx)))); i <= Math.min(CELL - 1, px(Math.max(...sx)) + 1); i++) {
        const rx = (i + 0.5 - CELL / 2) / k + (x0 + x1) / 2, ry = -(j + 0.5 - CELL / 2) / k + (y0 + y1) / 2;
        const q0: Vec3 = [right[0] * rx + up[0] * ry, right[1] * rx + up[1] * ry, right[2] * rx + up[2] * ry];
        const t = dot(sub(p.v[0], q0), n) / nd, q: Vec3 = [q0[0] + back[0] * t, q0[1] + back[1] * t, q0[2] + back[2] * t];
        const e = edge(q, p.v, n);
        if (e < 0 || hole(q, p) || t <= z[j * CELL + i]) continue;
        z[j * CELL + i] = t;
        const col = e < 0.015 ? [20, 90, 80] : e < 0.08 ? [71, 198, 174] : [150, 158, 168];
        for (let c = 0; c < 3; c++) img[((oy + j) * W + ox + i) * 3 + c] = col[c] * light;
      }
  }
}
list.forEach((b, i) => {
  const ox = (i % PER) * CELL * VIEWS, oy = Math.floor(i / PER) * CELL, v = b.view ?? 30;
  draw(b, ox, oy, v, 16); draw(b, ox + CELL, oy, v + 180, 22); draw(b, ox + CELL * 2, oy, v + 60, 50);
  console.log(`row ${Math.floor(i / PER) + 1}, ${i % PER ? 'right' : 'left'}: ${b.id}`);
});
const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type), data]), head = Buffer.alloc(4), tail = Buffer.alloc(4);
  head.writeUInt32BE(data.length); tail.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, tail]);
};
const raw = Buffer.alloc(H * (W * 3 + 1));
for (let y = 0; y < H; y++) raw.set(img.subarray(y * W * 3, (y + 1) * W * 3), y * (W * 3 + 1) + 1);
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr.set([8, 2, 0, 0, 0], 8);
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(out);
