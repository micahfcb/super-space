// How much does a build sway, and how hard a push does it take? `analyze` calls seams perfect hinges. Here they give.
// Tiles are stiff plates with weight. Seams are springs that let go above a limit. The floor pushes up only and tiles can slide on it.
// Pure maths, no DOM. The numbers in MODEL are reasoned, not measured: trust the order of builds, not the inches.
import type { Panel, Shape, Vec3 } from './types.ts';
import { add, centre, cross, dot, len, mid, mul, normal, seams, sub, unit } from './analyze.ts';

/** All forces in lb, all lengths in inches. Seam numbers are for one 20 in seam. */
export interface Model {
  press: number;   // lb/in, two sides pushed together
  open: number;    // lb/in, two sides pulled apart
  slide: number;   // lb/in, one side sliding along the other
  step: number;    // lb/in, one side stepping out of line with the other
  turn: number;    // lb in per radian, folding the seam
  pull: number;    // lb that opens a seam
  grip: number;    // lb that makes a seam slide or step
  floor: number;   // lb/in, one corner pressed on the floor
  rub: number;     // lb/in, one corner dragged sideways before it slips
  mu: number;      // friction on the floor
  weight: number;  // lb for a square
  touch: number;   // lb, the light push that `sway` uses
}
export const MODEL: Model = {
  press: 60, open: 20, slide: 8, step: 8, turn: 4, pull: 5, grip: 3, floor: 100, rub: 20, mu: 0.25, weight: 1.2, touch: 0.5,
};

const INCH = 20;
const AREA: Record<Shape, number> = { square: 1, window: 0.65, triangle: 0.433, trapezoid: 1.299, rectangle: 2, door: 1.35 };
const GAUSS = [0.5 - Math.sqrt(1 / 12), 0.5 + Math.sqrt(1 / 12)]; // two points act like the whole seam

interface Spring { a: number; b: number; seam: number; ra: Vec3; rb: Vec3; n: Vec3; u: Vec3; t: Vec3; kp: number; ko: number; ku: number; kt: number; pull: number; grip: number }
interface Foot { a: number; r: Vec3 }
interface Turn { a: number; b: number; u: Vec3; k: number; seam: number }
export interface Push { at: { i: number; r: Vec3 }[]; dir: Vec3; lb: number }
/** Springs as they are now: how stiff, and the force each one holds. */
interface Now { kn: Float64Array; kf: Float64Array; kr: Float64Array; fs: Vec3[]; ff: Vec3[]; gone: Uint8Array }
export interface State { ok: boolean; x: Float64Array; now: Now; opened: number; slips: number; lifts: number }

const zero: Vec3 = [0, 0, 0];

/** One build as weights and springs. */
export class Frame {
  n: number; N: number; c: Vec3[]; w: number[]; springs: Spring[] = []; feet: Foot[] = []; turns: Turn[] = [];
  K: Float64Array; F: Float64Array; first: Int32Array; m: Model; panels: Panel[]; links: { a: number; b: number; p: Vec3; q: Vec3 }[] = [];
  constructor(panels: Panel[], m: Model = MODEL) {
    this.panels = panels; this.m = m; this.n = panels.length; this.N = 6 * this.n;
    this.c = panels.map((p) => mul(centre(p), INCH));
    this.w = panels.map((p) => AREA[p.shape] * m.weight);
    this.K = new Float64Array(this.N * this.N); this.F = new Float64Array(this.N); this.first = new Int32Array(this.N);
    const away = (i: number, s: Vec3, u: Vec3) => { const d = sub(this.c[i], s); return unit(sub(d, mul(u, dot(d, u)))); };
    for (const s of seams(panels)) {
      const p = mul(s.p, INCH), q = mul(s.q, INCH), o = mid(p, q), u = unit(sub(q, p));
      if (s.p[1] < 1e-3 && s.q[1] < 1e-3) for (const i of s.tiles) this.turns.push({ a: i, b: -1, u, k: m.turn / 2, seam: -1 });
      const k = s.tiles.length > 2 ? 2 / 3 : 1; // three tiles share the same magnets
      s.tiles.forEach((a, x) => s.tiles.slice(x + 1).forEach((b) => {
        const seam = this.links.length;
        this.links.push({ a, b, p: s.p, q: s.q });
        let n = sub(away(a, o, u), away(b, o, u));
        n = len(n) < 1e-6 ? normal(panels[a]) : unit(n);
        const t = cross(u, n);
        this.turns.push({ a, b, u, k: m.turn * k, seam });
        for (const g of GAUSS) {
          const at = add(p, mul(sub(q, p), g));
          this.springs.push({ a, b, seam, ra: sub(at, this.c[a]), rb: sub(at, this.c[b]), n, u, t,
            kp: m.press * k / 2, ko: m.open * k / 2, ku: m.slide * k / 2, kt: m.step * k / 2, pull: m.pull * k / 2, grip: m.grip * k / 2 });
        }
      }));
    }
    panels.forEach((p, a) => p.v.forEach((v) => { if (v[1] < 1e-3) this.feet.push({ a, r: sub(mul(v, INCH), this.c[a]) }); }));
    for (let i = 0; i < this.n; i++) {                       // the first column that is not empty in each row
      let low = i;
      for (const l of this.links) { if (l.a === i) low = Math.min(low, l.b); if (l.b === i) low = Math.min(low, l.a); }
      this.first.fill(6 * low, 6 * i, 6 * i + 6);
    }
  }

  /** Adds a spring k along d between a point on tile a and a point on tile b (b = -1: the floor). Lower half only. */
  private put(a: number, ra: Vec3, b: number, rb: Vec3, d: Vec3, k: number) {
    if (!k) return;
    const { K, N } = this, ga = grad(ra, d), i0 = 6 * a;
    for (let i = 0; i < 6; i++) { const f = k * ga[i], r = (i0 + i) * N + i0; if (f) for (let j = 0; j <= i; j++) K[r + j] += f * ga[j]; }
    if (b < 0) return;
    const gb = grad(rb, d), j0 = 6 * b;
    for (let i = 0; i < 6; i++) { const f = k * gb[i], r = (j0 + i) * N + j0; if (f) for (let j = 0; j <= i; j++) K[r + j] += f * gb[j]; }
    const [lo, glo, hi, ghi] = a < b ? [i0, ga, j0, gb] : [j0, gb, i0, ga];
    for (let i = 0; i < 6; i++) { const f = k * ghi[i], r = (hi + i) * N + lo; if (f) for (let j = 0; j < 6; j++) K[r + j] -= f * glo[j]; }
  }
  /** A force f at arm r stays upright while the tile turns: this makes a top-heavy form worse as it leans. */
  private lean(a: number, r: Vec3, f: Vec3) {
    const { K, N } = this, o = 6 * a + 3, rf = dot(r, f);
    for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) K[(o + i) * N + o + j] += (i === j ? rf : 0) - 0.5 * (r[i] * f[j] + f[i] * r[j]);
  }

  /** The stiffness of the whole build. `weak` is a seam that is not clicked in, `grease` softens the grip on the floor. */
  private build(s: Now, push: Push | null, weak = -1, grease = 1): boolean {
    const { K, N } = this, S = this.springs, T = this.feet;
    K.fill(0);
    for (let i = 0; i < S.length; i++) if (!s.gone[i]) {
      const { a, b, ra, rb, n, u, t, ku, kt, seam } = S[i], q = seam === weak ? LOOSE : 1;
      this.put(a, ra, b, rb, n, s.kn[i] * q); this.put(a, ra, b, rb, u, ku * q); this.put(a, ra, b, rb, t, kt * q);
      const f = s.fs[i]; if (f !== zero) { this.lean(a, ra, f); this.lean(b, rb, mul(f, -1)); }
    }
    for (const { a, b, u, k, seam } of this.turns) this.fold(a, b, u, seam >= 0 && seam === weak ? k * LOOSE : k);
    for (let i = 0; i < T.length; i++) {
      const { a, r } = T[i];
      this.put(a, r, -1, r, [0, 1, 0], s.kf[i]); this.put(a, r, -1, r, [1, 0, 0], s.kr[i] * grease); this.put(a, r, -1, r, [0, 0, 1], s.kr[i] * grease);
      if (s.ff[i] !== zero) this.lean(a, r, s.ff[i]);
    }
    if (push) for (const p of push.at) this.lean(p.i, p.r, mul(push.dir, push.lb / push.at.length));
    for (let i = 0; i < N; i++) K[i * N + i] += 1e-7;
    return factor(K, N, this.first);
  }
  private fold(a: number, b: number, u: Vec3, k: number) {
    const { K, N } = this, A = 6 * a + 3, B = 6 * b + 3;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const v = k * u[i] * u[j];
      if (j <= i) { K[(A + i) * N + A + j] += v; if (b >= 0) K[(B + i) * N + B + j] += v; }
      if (b >= 0) { if (a > b) K[(A + i) * N + B + j] -= v; else K[(B + i) * N + A + j] -= v; }
    }
  }

  /** Where it comes to rest under its own weight and a push. Seams past their limit stay open. `ok` false: it falls or slides away. */
  solve(push: Push | null, start?: State): State {
    const { F, N, m } = this, S = this.springs, T = this.feet;
    const now: Now = start ? { ...start.now, kn: start.now.kn.slice(), kf: start.now.kf.slice(), kr: start.now.kr.slice(), fs: [...start.now.fs], ff: [...start.now.ff], gone: start.now.gone.slice() }
      : { kn: Float64Array.from(S, (s) => s.ko), kf: new Float64Array(T.length).fill(m.floor), kr: new Float64Array(T.length).fill(m.rub), fs: S.map(() => zero), ff: T.map(() => zero), gone: new Uint8Array(S.length) };
    F.fill(0);
    for (let i = 0; i < this.n; i++) F[6 * i + 1] = -this.w[i];
    if (push) for (const p of push.at) grad(p.r, mul(push.dir, push.lb / push.at.length)).forEach((g, k) => { F[6 * p.i + k] += g; });
    let x: Float64Array = start ? start.x : new Float64Array(N), seen = { slips: 0, lifts: 0 };
    const end = (ok: boolean): State => ({ ok, x, now, opened: now.gone.reduce((a, b) => a + b, 0), ...seen });
    for (let round = 0; round < 70; round++) {
      if (!this.build(now, push)) return end(false);
      const y = back(this.K, N, F, this.first);
      let step = 0, size = 0;
      for (let i = 0; i < N; i++) { const k = i % 6 > 2 ? 15 : 1; step = Math.max(step, Math.abs(y[i] - x[i]) * k); size = Math.max(size, Math.abs(y[i]) * k); }
      x = y;
      if (!(size < 30)) return end(false);
      seen = this.read(x, now, round);
      let open = -1, worst = 1;
      if (round > 1) for (let i = 0; i < S.length; i++) if (!now.gone[i]) { const l = this.strain(i, x); if (l > worst) { worst = l; open = i; } }
      if (open >= 0 && (step < 0.1 || worst > 1.5)) { now.gone[open] = 1; now.fs[open] = zero; continue; }
      if (round > 0 && step < Math.min(round > 25 ? 0.03 : 4e-3, 0.02 * size)) return end(true); // the share of size: a slow slide is not rest
    }
    return end(false);
  }

  /** How a point on tile i moves. */
  shift(x: Float64Array, i: number, r: Vec3): Vec3 {
    const o = 6 * i;
    return [x[o] + x[o + 4] * r[2] - x[o + 5] * r[1], x[o + 1] + x[o + 5] * r[0] - x[o + 3] * r[2], x[o + 2] + x[o + 3] * r[1] - x[o + 4] * r[0]];
  }
  private gap(s: Spring, x: Float64Array): Vec3 { return sub(this.shift(x, s.a, s.ra), this.shift(x, s.b, s.rb)); }

  /** The load on one end of a seam. At 1 it lets go. */
  strain(i: number, x: Float64Array): number {
    const s = this.springs[i], d = this.gap(s, x); // n points from b to a, so a move along +n opens the seam
    return Math.hypot(Math.max(0, dot(d, s.n)) * s.ko / s.pull, Math.hypot(dot(d, s.u) * s.ku, dot(d, s.t) * s.kt) / s.grip);
  }

  private read(x: Float64Array, now: Now, round: number) {
    const soft = (was: number, is: number) => (round > 12 ? was + (is - was) * 0.4 : is); // stops a tile from chattering between two states
    this.springs.forEach((s, i) => {
      if (now.gone[i]) return;
      const d = this.gap(s, x), g = dot(d, s.n);
      now.kn[i] = soft(now.kn[i], g > 0 ? s.ko : s.kp);
      now.fs[i] = add(add(mul(s.n, -g * now.kn[i]), mul(s.u, -dot(d, s.u) * s.ku)), mul(s.t, -dot(d, s.t) * s.kt));
    });
    let slips = 0, lifts = 0;
    this.feet.forEach((t, i) => {
      const d = this.shift(x, t.a, t.r), N = -d[1] * this.m.floor, side = Math.hypot(d[0], d[2]), max = this.m.mu * N;
      const hold = N <= 0 ? 0 : side * this.m.rub > max ? max / side : this.m.rub;
      now.kf[i] = soft(now.kf[i], N > 0 ? this.m.floor : 0); now.kr[i] = soft(now.kr[i], hold);
      if (N <= 0) lifts++; else if (hold < this.m.rub) slips++;
      now.ff[i] = N > 0 ? [-d[0] * hold, N, -d[2] * hold] : zero;
    });
    return { slips, lifts };
  }

  /** The tiles that meet at a corner, as places to push. */
  corner(v: Vec3): Push['at'] {
    return this.panels.flatMap((p, i) => (p.v.some((q) => Math.hypot(q[0] - v[0], q[1] - v[1], q[2] - v[2]) < 1e-3) ? [{ i, r: sub(mul(v, INCH), this.c[i]) }] : []));
  }
  move(x: Float64Array, at: Push['at']): Vec3 { return mul(at.map((p) => this.shift(x, p.i, p.r)).reduce(add), 1 / at.length); }

  /** For a tiny push of 1 lb: how far each corner gives in its weakest direction. Empty when it falls. */
  give(rest: State, spots: Push['at'][], weak = -1, grease = 1): { sway: number; dir: Vec3 }[] {
    if (!this.build(rest.now, null, weak, grease)) return [];
    const load = (at: Push['at'], d: Vec3) => {
      const f = new Float64Array(this.N);
      for (const p of at) grad(p.r, d).forEach((g, k) => { f[6 * p.i + k] += g / at.length; });
      return f;
    };
    return spots.map((at) => {
      const [fx, fz] = [load(at, [1, 0, 0]), load(at, [0, 0, 1])], ux = back(this.K, this.N, fx, this.first), uz = back(this.K, this.N, fz, this.first);
      let a = 0, b = 0, c = 0;
      for (let i = 0; i < this.N; i++) { a += fx[i] * ux[i]; b += fx[i] * uz[i]; c += fz[i] * uz[i]; }
      const angle = 0.5 * Math.atan2(2 * b, a - c);
      return { sway: (a + c) / 2 + Math.hypot((a - c) / 2, b), dir: [Math.cos(angle), 0, Math.sin(angle)] as Vec3 };
    });
  }

  /** Seconds for one slow swing. Call it after `give`: it uses the same stiffness. */
  period(): number {
    const M = new Float64Array(this.N);
    this.panels.forEach((p, i) => {
      const m = this.w[i] / 386, e = Math.max(...p.v.map((v) => len(sub(mul(v, INCH), this.c[i]))));
      M.fill(m, 6 * i, 6 * i + 3); M.fill(m * e * e / 5, 6 * i + 3, 6 * i + 6);
    });
    let y: Float64Array = Float64Array.from({ length: this.N }, (_, i) => Math.sin(i * 7.3 + 1)), size = 0;
    for (let k = 0; k < 25; k++) {
      y = back(this.K, this.N, y.map((v, i) => v * M[i]), this.first);
      size = Math.sqrt(y.reduce((s, v, i) => s + v * v * M[i], 0));
      y = y.map((v) => v / size);
    }
    return 2 * Math.PI * Math.sqrt(size);
  }
}

const LOOSE = 0.1; // a seam that is not clicked in keeps a tenth of its stiffness
const grad = (r: Vec3, d: Vec3) => [d[0], d[1], d[2], r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]];

/** Cholesky in place, lower half. False when the form has no rest there: it falls. */
function factor(K: Float64Array, N: number, first: Int32Array): boolean {
  for (let i = 0; i < N; i++) {
    const ri = i * N, fi = first[i];
    for (let j = fi; j <= i; j++) {
      const rj = j * N; let s = K[ri + j];
      for (let k = Math.max(fi, first[j]); k < j; k++) s -= K[ri + k] * K[rj + k];
      if (i === j) { if (!(s > 1e-9)) return false; K[ri + i] = Math.sqrt(s); } else K[ri + j] = s / K[rj + j];
    }
  }
  return true;
}
function back(L: Float64Array, N: number, f: Float64Array, first: Int32Array): Float64Array {
  const y = Float64Array.from(f);
  for (let i = 0; i < N; i++) { let s = y[i]; for (let k = first[i]; k < i; k++) s -= L[i * N + k] * y[k]; y[i] = s / L[i * N + i]; }
  for (let i = N - 1; i >= 0; i--) { const v = (y[i] /= L[i * N + i]); for (let k = first[i]; k < i; k++) y[k] -= L[i * N + k] * v; }
  return y;
}

// ---------- the report ----------

export interface Report {
  stands: boolean;      // on its own, nobody touches it
  sway: number;         // inches at the weakest high corner for a 1 lb push, up to MAX_SWAY
  at: Vec3 | null;      // that corner, in units
  tile: number;         // a tile at that corner (0-based)
  dir: Vec3;            // the push that moves it most
  period: number;       // seconds for one swing
  wobble: number;       // sway with slow swings counted more: what people see. The grade uses it
  limit: number;        // lb at the weakest corner before a seam opens, or it tips or slides away
  how: 'opens' | 'tips' | 'slides' | '';
  loose: number;        // the same wobble when the worst single seam is not clicked in
  looseSeam: [number, number] | null; // its two tiles (0-based)
}
export const MAX_SWAY = 10;

/** The high corners of each part: the upper half of its height, from 16 in up. */
export function highSpots(panels: Panel[]): Vec3[] {
  const root = panels.map((_, i) => i), find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  for (const s of seams(panels)) for (const t of s.tiles) root[find(t)] = find(s.tiles[0]);
  const top = new Map<number, number>();
  panels.forEach((p, i) => { const r = find(i); top.set(r, Math.max(top.get(r) ?? 0, ...p.v.map((v) => v[1]))); });
  const out = new Map<string, Vec3>();
  panels.forEach((p, i) => p.v.forEach((v) => { if (v[1] > 0.8 && v[1] > top.get(find(i))! / 2 - 1e-3) out.set(v.map((q) => Math.round(q * 100)).join(), v); }));
  return [...out.values()];
}

/** `quick` leaves out the push limit and the loose seam. */
export function sturdy(panels: Panel[], quick = false, m: Model = MODEL): Report {
  const out: Report = { stands: false, sway: MAX_SWAY, at: null, tile: 0, dir: [0, 0, 1], period: 0, wobble: MAX_SWAY * 2, limit: 0, how: 'tips', loose: MAX_SWAY * 2, looseSeam: null };
  const f = new Frame(panels, m), rest = f.solve(null);
  if (!rest.ok) return out;
  out.stands = true;
  const high = highSpots(panels), spots = high.map((v) => f.corner(v));
  if (!high.length) return { ...out, sway: 0, wobble: 0, limit: 99, how: '', loose: 0 };
  const soft = f.give(rest, spots, -1, 0.15), base = f.give(rest, spots);
  if (!base.length) return out;
  out.period = f.period();
  const slow = Math.max(0.5, out.period / 0.4);
  const rank = (l: typeof base) => l.map((_, i) => i).sort((a, b) => l[b].sway - l[a].sway).slice(0, quick ? 2 : 3);
  const tries = [...rank(base).map((i) => ({ i, dir: base[i].dir })), ...rank(soft).map((i) => ({ i, dir: soft[i].dir }))]
    .filter((t, k, l) => !l.slice(0, k).some((o) => o.i === t.i && Math.abs(dot(o.dir, t.dir)) > 0.95));
  const hits: { i: number; dir: Vec3; sway: number }[] = [];
  for (const { i, dir } of tries) for (const d of [dir, mul(dir, -1)]) {
    const s = f.solve({ at: spots[i], dir: d, lb: m.touch }, rest), move = sub(f.move(s.x, spots[i]), f.move(rest.x, spots[i]));
    hits.push({ i, dir: d, sway: s.ok ? Math.min(MAX_SWAY, Math.hypot(move[0], move[2])) : MAX_SWAY });
  }
  hits.sort((a, b) => b.sway - a.sway);
  const w = hits[0];
  Object.assign(out, { sway: w.sway, at: high[w.i], tile: spots[w.i][0].i, dir: w.dir, wobble: w.sway * slow, loose: w.sway * slow });
  if (quick) return out;

  out.limit = 99; out.how = '';
  for (const h of hits.slice(0, 4)) {
    const push = (lb: number) => {
      const s = f.solve({ at: spots[h.i], dir: h.dir, lb }, rest);
      return !s.ok ? (s.opened ? 'opens' : s.lifts ? 'tips' : 'slides') : s.opened > rest.opened ? 'opens' : '';
    };
    let lo = 0, hi = Math.min(out.limit, 12), how = push(hi);
    if (!how) continue;
    for (let k = 0; k < 6; k++) { const c = (lo + hi) / 2, r = push(c); if (r) { hi = c; how = r; } else lo = c; }
    if (hi < out.limit) { out.limit = hi; out.how = how as Report['how']; }
  }
  // One seam at a time is not clicked in. The small-push stiffness shows how much more the worst corner gives.
  const before = Math.max(...base.map((b) => b.sway));
  let worst = before;
  f.links.forEach((l, k) => {
    const g = f.give(rest, spots, k), s = g.length ? Math.max(...g.map((b) => b.sway)) : MAX_SWAY * 2;
    if (s > worst) { worst = s; out.looseSeam = [l.a, l.b]; }
  });
  out.loose = Math.min(MAX_SWAY * 2, out.wobble * worst / before);
  return out;
}

// ---------- grades ----------

export const GRADES = ['solid', 'steady', 'gentle', 'wobbly'] as const;
export type Grade = (typeof GRADES)[number];
/** The first Twin Tower Castle, which a family built: it stood, and it wobbled. Its two numbers are 100 on our scale. A test checks them. */
export const CASTLE = { wobble: 0.764, loose: 1.965 };
const LIMITS = { solid: 33, steady: 62, gentle: 95 };

/** 100 is the first castle. More is worse. It takes the worse of two views: all seams clicked in, and one seam not clicked in. */
export const score = (r: Report, quick = false) =>
  !r.stands ? 999 : Math.min(999, Math.round(100 * Math.max(r.wobble / CASTLE.wobble, quick ? 0 : r.loose / CASTLE.loose)));

export function grade(r: Report): Grade {
  const s = score(r);
  const g = s <= LIMITS.solid ? 'solid' : s <= LIMITS.steady ? 'steady' : s <= LIMITS.gentle ? 'gentle' : 'wobbly';
  // A seam that opens, or a tall form that tips, at less than a child's bump is never better than gentle.
  return r.limit < 1 && r.how !== 'slides' && r.at && r.at[1] > 1.2 && (g === 'solid' || g === 'steady') ? 'gentle' : g;
}

/** A helper holds the build after this step: it falls, or a light touch moves it a hand's width. */
export function needsHand(panels: Panel[], m: Model = MODEL): boolean {
  const r = sturdy(panels, true, m);
  return !r.stands || r.wobble > 2.5;
}

/** Changes when the tiles, their order or the model change. `sturdy-data.ts` keeps it to notice old numbers. */
export function mark(panels: Panel[]): string {
  const text = JSON.stringify([MODEL, CASTLE, LIMITS, LOOSE, 1]) + panels.map((p) => p.shape + p.v.flat().map((x) => Math.round(x * 1000) + 0).join()).join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
