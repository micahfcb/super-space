// node scripts/sturdy.ts                  every build, worst first
// node scripts/sturdy.ts <id|file.ts>     one build (or a file with builds): grade, weakest spot, and what makes it sturdier
//      --any     also try tiles that the set does not have left
//      --mu 0.5  floor with more grip (a rug); 0.25 is smooth wood
//      --brief   no suggestions
// node scripts/sturdy.ts --write          writes src/builds/sturdy-data.ts
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Build, Counts, Panel, Shape, Vec3 } from '../src/geom/types.ts';
import { BIG_SET, SHAPES } from '../src/geom/types.ts';
import { add, analyze, centre, cross, dist, dot, len, mid, mul, normal, seams, sub, unit } from '../src/geom/analyze.ts';
import { canonical, tile } from '../src/geom/lib.ts';
import { HOLDS } from '../src/builds/holds.ts';
import { ORDER } from '../src/builds/sturdy-data.ts';
import { grade, GRADES, mark, MODEL, needsHand, score, sturdy } from '../src/geom/sturdy.ts';
import type { Model, Report } from '../src/geom/sturdy.ts';

type Job = { panels: Panel[]; kind: 'quick' | 'full' | 'hands' | 'order' };

// ---------- workers ----------
if (!isMainThread) {
  const m = workerData as Model;
  parentPort!.on('message', ({ id, jobs }: { id: number; jobs: Job[] }) => parentPort!.postMessage({
    id, out: jobs.map((j) => (j.kind === 'order' ? bestOrder(j.panels, m)
      : j.kind === 'hands' ? j.panels.slice(1).flatMap((_, k) => (needsHand(j.panels.slice(0, k + 1), m) ? [k + 1] : [])) : sturdy(j.panels, j.kind === 'quick', m))),
  }));
}
class Pool {
  workers: Worker[]; waiting: { jobs: Job[]; done: (r: unknown[]) => void }[] = []; free: Worker[]; busy = new Map<number, (r: unknown[]) => void>(); id = 0;
  constructor(m: Model) {
    this.workers = Array.from({ length: Math.max(2, availableParallelism() - 1) }, () => new Worker(new URL(import.meta.url), { workerData: m }));
    this.free = [...this.workers];
    for (const w of this.workers) w.on('message', ({ id, out }) => { this.free.push(w); this.busy.get(id)!(out); this.busy.delete(id); this.next(); });
  }
  next() { while (this.free.length && this.waiting.length) { const w = this.free.pop()!, { jobs, done } = this.waiting.shift()!; this.busy.set(++this.id, done); w.postMessage({ id: this.id, jobs }); } }
  async run<T>(jobs: Job[], chunk = 8): Promise<T[]> {
    const parts: Promise<unknown[]>[] = [];
    for (let i = 0; i < jobs.length; i += chunk) parts.push(new Promise((done) => this.waiting.push({ jobs: jobs.slice(i, i + chunk), done })));
    this.next();
    return (await Promise.all(parts)).flat() as T[];
  }
  close() { for (const w of this.workers) void w.terminate(); }
}

// ---------- build order ----------

/** Tries the next tile in every place and keeps the few best starts: least falling, least sway, short walks between steps. */
function bestOrder(panels: Panel[], m: Model): string {
  const T = canonical(panels).tiles, n = T.length, at = T.map(centre), sm = seams(T), lines = T.map((_, i) => sm.filter((s) => s.tiles.includes(i)));
  const ground = (p: Panel) => p.v.filter((v) => v[1] < 1e-3).length;
  // A tile with no level edge below hangs from the tiles at its top.
  const low = T.map((p) => { const y = p.v.map((v) => v[1]), min = Math.min(...y); return y.filter((k) => k - min < 1e-3).length > 1 ? min : Math.max(...y); });
  const flat = T.map((p) => ground(p) === p.v.length);
  const outside = T.map((_, i) => flat[i] && lines[i].filter((s) => s.tiles.some((t) => !flat[t])).length < 2); // a doorstep or a path comes last
  const known = new Map<string, number>();
  const cost = (id: string, tiles: number[]) => {
    let c = known.get(id);
    if (c === undefined) { const r = sturdy(tiles.map((i) => T[i]), true, m); known.set(id, (c = !r.stands || r.wobble > 2.5 ? 12 : r.wobble)); }
    return c;
  };
  let states: { out: number[]; cost: number }[] = [{ out: [], cost: 0 }];
  for (let k = 0; k < n; k++) {
    const next = new Map<string, { out: number[]; cost: number }>();
    for (const s of states) {
      const has = new Set(s.out), joined = (i: number) => lines[i].some((l) => l.tiles.some((t) => has.has(t)));
      let can = T.map((_, i) => i).filter((i) => !has.has(i) && (joined(i) || ground(T[i]) > 1));
      if (can.some((i) => !outside[i])) can = can.filter((i) => !outside[i]);
      if (can.some(joined)) can = can.filter(joined);
      if (!can.length) can = T.map((_, i) => i).filter((i) => !has.has(i));      // floats: the checker reports it
      for (const i of can) {
        const out = [...s.out, i], id = [...out].sort((a, b) => a - b).join(), walk = s.out.length ? dist(at[i], at[s.out[s.out.length - 1]]) : 0;
        const hangs = low[i] > 1e-3 && !lines[i].some((l) => Math.max(l.p[1], l.q[1]) < low[i] + 0.01 && l.tiles.some((t) => has.has(t)));
        const c = s.cost + (k === n - 1 ? 0 : cost(id, out)) + 0.5 * walk + 0.8 * low[i] + (hangs ? 2 : 0), old = next.get(id);
        if (!old || c < old.cost - 1e-9) next.set(id, { out, cost: c });
      }
    }
    states = [...next.values()].sort((a, b) => a.cost - b.cost).slice(0, 4);
  }
  return states[0].out.map((i) => String.fromCharCode(97 + i)).join('');
}

// ---------- words ----------
const inches = (y: number) => `${Math.round(y * 20)} in`;
function place(v: Vec3, all: Panel[]): string {
  const part = (k: 0 | 2, low: string, high: string) => {
    const c = all.flatMap((p) => p.v.map((q) => q[k])), lo = Math.min(...c), hi = Math.max(...c), t = (v[k] - lo) / (hi - lo || 1);
    return t < 0.34 ? low : t > 0.66 ? high : '';
  };
  return [part(2, 'back', 'front'), part(0, 'left', 'right')].filter(Boolean).join(' ') || 'middle';
}
const wayOf = (d: Vec3) => {
  const x = Math.abs(d[0]) > 0.38 ? (d[0] > 0 ? 'the right' : 'the left') : '', z = Math.abs(d[2]) > 0.38 ? (d[2] > 0 ? 'the front' : 'the back') : '';
  return [z, x].filter(Boolean).join(' and ');
};
function weakest(b: Panel[], r: Report): string {
  if (!r.at) return r.stands ? 'nothing stands up here, so nothing can sway' : 'it does not stay up on its own weight';
  const s = `the ${b[r.tile].shape} of step ${r.tile + 1}, corner at the ${place(r.at, b)}, ${inches(r.at[1])} up, pushed to ${wayOf(r.dir)}`;
  return r.looseSeam ? `${s}. Click this seam in with care: step ${r.looseSeam[0] + 1} to step ${r.looseSeam[1] + 1}` : s;
}
const line = (r: Report) => `score ${String(score(r)).padStart(3)}  sway ${r.sway.toFixed(2)} in  swing ${r.period.toFixed(2)} s  push limit ${r.limit > 90 ? 'over 12' : r.limit.toFixed(1)} lb${r.how ? ` (${r.how})` : ''}  one loose seam x${(r.loose / (r.wobble || 1)).toFixed(1)}`;

// ---------- ideas for bracing tiles ----------
interface Idea { panel: Panel; text: string; notes: string[] }
const same = (a: Vec3, b: Vec3) => dist(a, b) < 1e-3;
const key = (v: Vec3[]) => v.map((q) => q.map((x) => Math.round(x * 100) + 0).join()).sort().join('|');

function ideas(b: Panel[], shapes: Set<Shape>): Idea[] {
  const sm = seams(b), pts: Vec3[] = [];
  for (const s of sm) for (const p of [s.p, s.q]) if (!pts.some((o) => same(o, p))) pts.push(p);
  const taken = new Set(b.map((p) => key(p.v))), out = new Map<string, Idea>();
  const ends = (p: Vec3) => sm.flatMap((s) => (same(s.p, p) ? [sub(s.q, p)] : same(s.q, p) ? [sub(s.p, p)] : []));
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[2]), hi = [Math.max(...xs), Math.max(...zs)], lo = [Math.min(...xs), Math.min(...zs)];
  const offer = (shape: Shape, v: Vec3[]) => {
    if (!shapes.has(shape) || v.some((q) => q[1] < -1e-3 || q[1] > 4.001)) return;
    const k = key(v) + shape;
    if (taken.has(key(v)) || out.has(k)) return;
    const panel = tile(shape, ...v), sides = seams([panel]);
    const joins = sides.map((s) => sm.find((o) => (same(o.p, s.p) && same(o.q, s.q)) || (same(o.p, s.q) && same(o.q, s.p)))).filter((s) => !!s);
    if (!joins.length || joins.some((j) => j.tiles.length > 2)) return;
    const ground = sides.filter((s) => s.p[1] < 1e-3 && s.q[1] < 1e-3).length, n = normal(panel), c = centre(panel);
    const flat = Math.abs(n[1]) > 0.99, upright = Math.abs(n[1]) < 0.01;
    if (joins.length < 2 && !ground) return;
    const inside = c[0] > lo[0] + 0.05 && c[0] < hi[0] - 0.05 && c[2] > lo[1] + 0.05 && c[2] < hi[1] - 0.05;
    const notes: string[] = [];
    if (panel.v.some((q) => !pts.some((o) => same(o, q)))) notes.push('new outline');
    if (upright && ground && joins.length > 1) notes.push('closes an opening: check the way in');
    const what = flat && c[1] < 1e-3 ? (joins.length > 1 ? 'floor' : 'flat on the floor, outside') : flat ? `lid at ${inches(c[1])}`
      : upright ? (ground && joins.length < 2 ? 'fin on the floor' : inside ? 'inner wall' : 'closed gap') : 'sloping roof or brace';
    out.set(k, { panel, notes, text: `${shape}, ${what}, ${place(c, b)}${upright ? `, ${inches(Math.min(...v.map((q) => q[1])))} to ${inches(Math.max(...v.map((q) => q[1])))} up, side to ${Math.abs(n[0]) > 0.9 ? 'left and right' : Math.abs(n[2]) > 0.9 ? 'front and back' : 'a slant'}` : ''}` });
  };
  const AX: Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const s of sm) {
    const e = sub(s.q, s.p), side = unit(cross(e, [0, 1, 0]));
    const dirs = [...AX, side, mul(side, -1), ...ends(s.p), ...ends(s.q)].filter((d) => len(d) > 0.9 && Math.abs(dot(d, e)) < 1e-3);
    for (const d of dirs) {
      for (const sq of ['square', 'window'] as const) offer(sq, [s.p, s.q, add(s.q, d), add(s.p, d)]);
      offer('rectangle', [s.p, s.q, add(s.q, mul(d, 2)), add(s.p, mul(d, 2))]);
      for (const f of [e, mul(e, -1)]) { const a = f === e ? s.p : s.q; offer('rectangle', [a, add(a, mul(f, 2)), add(add(a, mul(f, 2)), d), add(a, d)]); }
    }
    for (const r of pts) if (Math.abs(dist(r, s.p) - 1) < 1e-3 && Math.abs(dist(r, s.q) - 1) < 1e-3) offer('triangle', [s.p, s.q, r]);
    if (s.p[1] < 1e-3 && s.q[1] < 1e-3) for (const d of [side, mul(side, -1)]) {        // flat on the floor
      const m = add(mid(s.p, s.q), mul(d, Math.sqrt(3) / 2));
      offer('triangle', [s.p, s.q, m]);
      offer('trapezoid', [s.p, s.q, add(m, e), sub(m, e)]);
    }
    for (const f of [e, mul(e, -1)]) {                                                  // a long side along two seams
      const a = f === e ? s.p : s.q, z = add(a, mul(f, 2));
      if (!pts.some((o) => same(o, z))) continue;
      const near = (o: Vec3) => pts.filter((r) => Math.abs(dist(r, o) - 1) < 1e-3 && Math.abs(dot(unit(sub(r, o)), unit(f)) - (o === a ? 0.5 : -0.5)) < 1e-3);
      for (const c of near(a)) for (const d of near(z)) if (Math.abs(dist(c, d) - 1) < 1e-3) offer('trapezoid', [a, z, d, c]);
    }
  }
  return [...out.values()];
}

const count = (b: Panel[]) => Object.fromEntries(SHAPES.map((s) => [s, b.filter((p) => p.shape === s).length])) as Counts;
const ALL: Counts = { square: 30, window: 9, triangle: 30, trapezoid: 9, rectangle: 9, door: 9 };
const fine = (b: Panel[], any: boolean) => !analyze(b, any ? ALL : BIG_SET).errors.length;

interface Plan { panels: Panel[]; text: string; notes: string[]; tiles: number; quick: number; full?: Report }

async function improve(b: Panel[], pool: Pool, any: boolean) {
  const used = count(b), spare = Object.fromEntries(SHAPES.map((s) => [s, any ? 9 : BIG_SET[s] - used[s]])) as Counts;
  const rate = async (plans: Omit<Plan, 'quick'>[]): Promise<Plan[]> => {
    const r = await pool.run<Report>(plans.map((p) => ({ panels: p.panels, kind: 'quick' })));
    return plans.map((p, i) => ({ ...p, quick: score(r[i], true) })).sort((x, y) => x.quick - y.quick);
  };
  const best = (plans: Plan[], n: number, limit = Infinity) => { const out: Plan[] = []; for (const p of plans) { if (out.length >= n || p.quick > limit) break; if (fine(p.panels, any)) out.push(p); } return out; };
  const now = score((await pool.run<Report>([{ panels: b, kind: 'quick' }]))[0], true);
  // A window braces as well as a square, so the text keeps them apart but the list shows one of the two.
  const shapes = (c: Counts) => new Set(SHAPES.filter((s) => c[s] > 0 && s !== 'door' && !(s === 'window' && c.square > 0)));
  const put = (from: Panel[], i: Idea, before = '', notes: string[] = []) => ({ panels: [...from, i.panel], text: `${before}${i.text}`, notes: [...new Set([...notes, ...i.notes])] });

  const list = ideas(b, shapes(spare));
  const one = best(await rate(list.map((i) => ({ ...put(b, i), tiles: 1 }))), 14, now - 1);
  const pairs: Omit<Plan, 'quick'>[] = [], seen = new Set<string>();
  for (const p of one.slice(0, 7)) {
    const last = p.panels[p.panels.length - 1], left = { ...spare, [last.shape]: spare[last.shape] - 1 };
    for (const i of ideas(p.panels, shapes(left))) {
      const k = [key(last.v), key(i.panel.v)].sort().join('/');
      if (!seen.has(k)) { seen.add(k); pairs.push({ ...put(p.panels, i, `${p.text}  +  `, p.notes), tiles: 2 }); }
    }
  }
  const two = best(await rate(pairs), 6, now - 1);

  // Free: move a tile that carries little, or change where the long rectangle goes.
  const free: Omit<Plan, 'quick'>[] = [];
  const gone = await rate(b.map((p, i) => ({ panels: b.filter((_, k) => k !== i), text: `${i}`, notes: [p.shape], tiles: 0 })));
  for (const g of gone.filter((q) => q.notes[0] !== 'door' && q.quick < now * 1.6 + 5).slice(0, 7)) {
    const i = +g.text, p = b[i], flat = p.v.every((v) => v[1] < 1e-3);
    const opens = flat ? [] : ['leaves a gap there'];
    for (const t of ideas(g.panels, new Set([p.shape]))) if (key(t.panel.v) !== key(p.v)) free.push({ ...put(g.panels, t, `move the ${p.shape} of step ${i + 1} (${place(centre(p), b)}, ${inches(centre(p)[1])} up): `, opens), tiles: 0 });
  }
  const long = b.findIndex((p) => p.shape === 'rectangle');
  b.forEach((p, i) => b.forEach((q, k) => {
    if (k <= i || p.shape !== 'square' || q.shape !== 'square' || Math.abs(dot(normal(p), normal(q))) < 0.999) return;
    const shared = p.v.filter((v) => q.v.some((w) => same(v, w)));
    if (shared.length !== 2 || Math.abs(dot(sub(centre(q), centre(p)), normal(p))) > 1e-3) return;
    const outer = [...p.v, ...q.v].filter((v) => !shared.some((w) => same(v, w))), rest = b.filter((_, n) => n !== i && n !== k && n !== long);
    const at = `the 2 squares of steps ${i + 1} and ${k + 1} (${place(mid(centre(p), centre(q)), b)}, ${inches(mid(centre(p), centre(q))[1])} up)`;
    if (long < 0) free.push({ panels: [...rest, tile('rectangle', ...outer)], text: `use the spare long rectangle for ${at}, which frees 2 squares`, notes: [], tiles: 0 });
    else {
      const [a, z, c, d] = b[long].v, m = mid(a, z), n = mid(c, d);
      free.push({ panels: [...rest, tile('rectangle', ...outer), tile('square', a, m, n, d), tile('square', m, z, c, n)], text: `swap the long rectangle (step ${long + 1}) with ${at}`, notes: [], tiles: 0 });
    }
  }));
  const moves = best(await rate(free), 8, now * 0.95);

  const all = [...moves, ...one.slice(0, 8), ...two];
  const full = await pool.run<Report>(all.map((p) => ({ panels: p.panels, kind: 'full' })), 1);
  all.forEach((p, i) => { p.full = full[i]; });
  return { moves, one: one.slice(0, 8), two };
}

// ---------- main ----------
function save(root: string, order: Record<string, string>, rows: string[]) {
  writeFileSync(resolve(root, 'src/builds/sturdy-data.ts'), `// Made by \`node scripts/sturdy.ts --write\`. Do not edit. Run it again after a change to a build or to the model.
// score: 100 is the first Twin Tower Castle, which stood but wobbled. Lower is sturdier. hold: steps (from 1) after which a helper holds the build.
import type { Grade } from '../geom/sturdy.ts';

export const STURDY: Record<string, { grade: Grade; score: number; hold: number[]; mark: string }> = {
${rows.join('\n')}
};

// The order that stands best at each step, for \`ordered()\`: one letter per tile. The key is the tiles in any order.
export const ORDER: Record<string, string> = {
${Object.entries(order).map(([k, o]) => `  '${k}': '${o}',`).join('\n')}
};
`);
}

const load = async (path: string) => Object.values(await import(pathToFileURL(path).href) as Record<string, unknown>).flat()
  .filter((b): b is Build => !!b && typeof b === 'object' && 'panels' in b);

if (isMainThread) {
  const args = process.argv.slice(2), flag = (n: string) => args.includes(n), mu = flag('--mu') ? +args[args.indexOf('--mu') + 1] : MODEL.mu;
  const arg = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--mu');
  const root = resolve(import.meta.dirname, '..'), file = arg && existsSync(arg) ? resolve(arg) : null;
  const all = await load(resolve(root, 'src/builds/index.ts'));
  let list = [...new Set(file ? await load(file) : arg ? all.filter((b) => b.id === arg) : all)];
  if (!list.length) { console.error(`No build found for "${arg}".`); process.exit(1); }
  const pool = new Pool({ ...MODEL, mu });
  const plain = flag('--write') || flag('--used');
  const reports = plain ? [] : await pool.run<Report>(list.map((b) => ({ panels: b.panels, kind: 'full' })), 1);
  const hands = plain ? [] : await pool.run<number[]>(list.map((b) => ({ panels: b.panels, kind: 'hands' })), 1);

  if (flag('--write')) {
    // First the orders. Then a fresh start drops the ones that a build does not use as they are, and the last one grades every build.
    const stands = list.filter((b) => b.panels.some((p) => p.v.some((v) => v[1] > 0.8)) && !HOLDS[b.id]);
    const orders = await pool.run<string>(stands.map((b) => ({ panels: b.panels, kind: 'order' })), 1);
    save(root, Object.fromEntries(stands.map((b, i) => [canonical(b.panels).key, orders[i]])), []);
    pool.close();
    for (const step of ['--used', '--grades']) console.log(execFileSync(process.execPath, [import.meta.filename, step], { encoding: 'utf8' }).trim());
    process.exit(0);
  } else if (flag('--used')) {
    const order: Record<string, string> = {};
    for (const b of list) {
      const c = canonical(b.panels), o = ORDER[c.key];
      if (o && [...o].every((ch, i) => c.tiles[ch.charCodeAt(0) - 97] === b.panels[i])) order[c.key] = o; // not for builds with their own order
    }
    save(root, order, []);
    console.log(`${Object.keys(order).length} orders.`);
  } else if (flag('--grades')) {
    save(root, ORDER, list.map((b, i) => `  '${b.id}': { grade: '${grade(reports[i])}', score: ${score(reports[i])}, hold: [${hands[i].join(', ')}], mark: '${mark(b.panels)}' },`));
    console.log(`Wrote ${list.length} builds: ${GRADES.map((g) => `${reports.filter((r) => grade(r) === g).length} ${g}`).join(', ')}. Steps with a helper: ${hands.flat().length}.`);
  } else if (!arg) {
    const order = list.map((_, i) => i).sort((x, y) => score(reports[y]) - score(reports[x]));
    for (const i of order) console.log(`${grade(reports[i]).padEnd(7)} ${list[i].id.padEnd(22)} ${line(reports[i])}  hold ${hands[i].length} of ${list[i].panels.length}`);
    console.log(GRADES.map((g) => `${reports.filter((r) => grade(r) === g).length} ${g}`).join(', '));
  } else for (const [i, b] of list.entries()) {
    const r = reports[i], spare = SHAPES.filter((s) => BIG_SET[s] > count(b.panels)[s]).map((s) => `${BIG_SET[s] - count(b.panels)[s]} ${s}`).join(', ');
    console.log(`\n${b.id}: ${grade(r).toUpperCase()}   ${line(r)}`);
    console.log(`  weakest: ${weakest(b.panels, r)}`);
    console.log(`  a helper holds after steps: ${hands[i].join(', ') || 'none'}   spare tiles: ${spare || 'none'}`);
    if (flag('--brief')) continue;
    const t = performance.now(), { moves, one, two } = await improve(b.panels, pool, flag('--any')), base = score(r);
    const show = (title: string, plans: Plan[], n: number) => {
      const good = plans.filter((p) => score(p.full!) < base - 1).sort((x, y) => score(x.full!) - score(y.full!)).slice(0, n);
      console.log(`  ${title}${good.length ? '' : ' nothing helps'}`);
      for (const p of good) {
        const s = score(p.full!), gain = p.tiles ? `, ${((base - s) / p.tiles).toFixed(0)} per tile` : '';
        console.log(`    ${String(base).padStart(3)} -> ${String(s).padStart(3)} ${grade(p.full!).padEnd(7)}${gain}  ${p.text}${p.notes.length ? `  [${p.notes.join('; ')}]` : ''}`);
      }
      return good[0];
    };
    show('free moves and swaps:', moves, 6);
    const a = show('one spare tile:', one, 7), c = show('two spare tiles:', two, 5);
    if (a) console.log(`  gain: first tile ${base - score(a.full!)}${c ? `, second tile ${score(a.full!) - score(c.full!)} more` : ''}.   (${((performance.now() - t) / 1000).toFixed(1)} s)`);
  }
  pool.close();
}
