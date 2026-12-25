// Throwaway test page for the 3D stage. Not part of the app.
import type { Build, Panel, Vec3 } from '../src/geom/types.ts';
import { BUILDS } from '../src/builds/index.ts';
import { play2 } from '../src/builds/play2.ts';
import { createStage } from '../src/stage/index.ts';
const q = new URLSearchParams(location.search);
// ?pump: frames run by hand, so timing tests and mid-flight pictures do not depend on the browser's own frame rate.
let due: FrameRequestCallback[] = [], clock = 1000; const cost: number[] = [];
function adv(ms: number, measure = false) {
  const g = document.querySelector('canvas')!.getContext('webgl2')!, px = new Uint8Array(4);
  for (let t = 0; t < ms; t += 1000 / 60) { clock += 1000 / 60; const list = due; due = []; const t0 = performance.now(); for (const f of list) f(clock); if (measure && list.length) { g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); cost.push(performance.now() - t0); } }
  return due.length;
}
async function timed(ms = 1300) { cost.length = 0; for (let t = 0; t < ms; t += 1000 / 60) { adv(16, true); await new Promise((r) => setTimeout(r)); } const c = [...cost].sort((a, b) => a - b); return JSON.stringify({ n: c.length, avg: c.reduce((a, b) => a + b, 0) / c.length, p95: c[Math.floor(c.length * .95)], max: c.at(-1) }); }
if (q.has('pump')) { window.requestAnimationFrame = (f) => due.push(f); window.cancelAnimationFrame = () => { due = []; }; }
const h = Math.sqrt(3) / 2;
const P = (shape: Panel['shape'], ...v: Vec3[]): Panel => ({ shape, v });
// A look test only: hexagon tower like the reference photo.
const hex: Vec3[] = [[1, 0, 0], [.5, 0, h], [-.5, 0, h], [-1, 0, 0], [-.5, 0, -h], [.5, 0, -h]];
const up = (v: Vec3, y: number): Vec3 => [v[0], v[1] + y, v[2]];
const tower: Build = { id: 't-tower', name: 'Tower', category: 'forts', level: 3, blurb: '', view: 25, panels: [] };
for (let l = 0; l < 2; l++) for (let i = 0; i < 6; i++) { const a = up(hex[(i + 1) % 6], l), b = up(hex[i], l); tower.panels.push(P(l && (i === 1 || i === 2) ? 'window' : 'square', a, b, up(b, 1), up(a, 1))); }
for (let i = 0; i < 6; i++) { const a = up(hex[(i + 1) % 6], 2), b = up(hex[i], 2); tower.panels.push(P('triangle', a, b, [0, 2, 0])); }
const s = Math.SQRT1_2;
const house: Build = { id: 't-house', name: 'House', category: 'homes', level: 2, blurb: '', view: 28, panels: [
  P('door', [0, 0, 1], [0, 2, 1], [1, 2, 1], [1, 0, 1]), P('square', [1, 0, 1], [2, 0, 1], [2, 1, 1], [1, 1, 1]), P('window', [1, 1, 1], [2, 1, 1], [2, 2, 1], [1, 2, 1]),
  P('square', [2, 0, 1], [2, 0, 0], [2, 1, 0], [2, 1, 1]), P('window', [2, 1, 1], [2, 1, 0], [2, 2, 0], [2, 2, 1]),
  P('square', [0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]), P('square', [0, 1, 0], [0, 1, 1], [0, 2, 1], [0, 2, 0]),
  P('rectangle', [0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]), P('square', [1, 1, 0], [0, 1, 0], [0, 2, 0], [1, 2, 0]), P('square', [2, 1, 0], [1, 1, 0], [1, 2, 0], [2, 2, 0]),
  P('trapezoid', [0, 2, 1], [2, 2, 1], [1.5, 2 + s, .5], [.5, 2 + s, .5]), P('trapezoid', [2, 2, 0], [0, 2, 0], [.5, 2 + s, .5], [1.5, 2 + s, .5]),
  P('triangle', [2, 2, 1], [2, 2, 0], [1.5, 2 + s, .5]), P('triangle', [0, 2, 0], [0, 2, 1], [.5, 2 + s, .5]),
] };
const all = [house, tower, ...BUILDS, ...play2];
const log: unknown[] = [];
const stage = createStage(document.querySelector('#c')!, { theme: (q.get('theme') ?? 'charcoal') as never, reducedMotion: q.has('reduced'), onSnap: () => log.push(['snap', Math.round(performance.now())]) });
const ins = (q.get('insets') ?? '').split(',').map(Number);
if (ins.length === 4) stage.setInsets({ top: ins[0], right: ins[1], bottom: ins[2], left: ins[3] });
const pick = (k: string | null) => all.find((b) => b.id === k) ?? all[Number(k) || 0];
const b = pick(q.get('b'));
if (q.has('step')) void stage.guide(b, Number(q.get('step')), { instant: true }); else void stage.show(b, { instant: true });
async function fps(run: () => Promise<void>) {
  const t: number[] = []; let on = true, last = performance.now();
  const f = (n: number) => { t.push(n - last); last = n; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f);
  const t0 = performance.now(); await run(); on = false; const ms = performance.now() - t0; t.shift(); t.sort((a, b) => a - b);
  return { ms: Math.round(ms), frames: t.length, avg: t.reduce((a, b) => a + b, 0) / t.length, p95: t[Math.floor(t.length * .95)], max: t.at(-1) };
}
async function thumbs(list = all) {
  const el = document.querySelector<HTMLElement>('#t')!; el.style.display = 'flex'; el.replaceChildren(); const t0 = performance.now();
  for (const url of await Promise.all(list.map((x) => stage.thumbnail(x)))) { const i = new Image(); i.src = url; el.append(i); }
  return performance.now() - t0;
}
Object.assign(window, { stage, all, pick, fps, thumbs, log, adv, timed, ready: true });
