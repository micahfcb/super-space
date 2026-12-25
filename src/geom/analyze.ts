// The honest promise lives here: `analyze` says whether a design works with the real tiles.
// Pure maths, no DOM. Tile numbers in messages start at 1, so "tile 5" is build step 5 (panels[4]).
import type { Analysis, Counts, Joint, Panel, Shape, Vec3 } from './types.ts';
import { BIG_SET, SHAPES } from './types.ts';

const TOL = 1e-3;          // 0.02 in: points closer than this are the same point
const LOOSE = 1e-2;        // a hinge direction weaker than this counts as free motion
const MIN_ANGLE = 30;      // degrees between two tiles at one seam (the tiles are 9 mm thick)
export const MAX_PER_SEAM = 3;
export const MAX_HEIGHT_IN = 80;
const INCH = 20;

const H3 = Math.sqrt(3) / 2;
const FLAT: Record<Shape, [number, number][]> = {
  square: [[0, 0], [1, 0], [1, 1], [0, 1]],
  window: [[0, 0], [1, 0], [1, 1], [0, 1]],
  triangle: [[0, 0], [1, 0], [0.5, H3]],
  trapezoid: [[0, 0], [2, 0], [1.5, H3], [0.5, H3]],
  rectangle: [[0, 0], [2, 0], [2, 1], [0, 1]],
  door: [[0, 0], [2, 0], [2, 1], [0, 1]],
};
// Rough weights: felt area less the hole.
const MASS: Record<Shape, number> = { square: 1, window: 0.65, triangle: 0.45, trapezoid: 1.3, rectangle: 2, door: 1.2 };

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a: Vec3, b: Vec3) => len(sub(a, b));
export const unit = (a: Vec3): Vec3 => mul(a, 1 / (len(a) || 1));
export const mid = (a: Vec3, b: Vec3): Vec3 => mul(add(a, b), 0.5);
const same = (a: Vec3, b: Vec3) => dist(a, b) < TOL;

/** Unit normal of a tile. */
export const normal = (p: Panel): Vec3 => unit(cross(sub(p.v[1], p.v[0]), sub(p.v[2], p.v[0])));

/** Centre of the tile's area. */
export function centre(p: Panel): Vec3 {
  let sum: Vec3 = [0, 0, 0], area = 0;
  for (let i = 1; i + 1 < p.v.length; i++) {
    const a = len(cross(sub(p.v[i], p.v[0]), sub(p.v[i + 1], p.v[0])));
    sum = add(sum, mul(add(add(p.v[0], p.v[i]), p.v[i + 1]), a / 3));
    area += a;
  }
  return mul(sum, 1 / (area || 1));
}

/** The 20-inch magnetic segments of a tile. A 40-inch side gives two. */
export function segments(p: Panel): [Vec3, Vec3][] {
  const out: [Vec3, Vec3][] = [];
  p.v.forEach((a, i) => {
    const b = p.v[(i + 1) % p.v.length];
    if (dist(a, b) > 1.5) { const m = mid(a, b); out.push([a, m], [m, b]); } else out.push([a, b]);
  });
  return out;
}

/** True when the four or three corners have exactly the shape of the real tile. */
export function fits(shape: Shape, v: Vec3[]): boolean {
  const want = FLAT[shape];
  if (v.length !== want.length) return false;
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
    const d = Math.hypot(want[i][0] - want[j][0], want[i][1] - want[j][1]);
    if (!(Math.abs(dist(v[i], v[j]) - d) < TOL)) return false;
  }
  return true;
}

export interface Seam { p: Vec3; q: Vec3; tiles: number[] }

/** Every place where 20-inch sides coincide, plus lone sides (one tile). Tiles are in build order. */
export function seams(panels: Panel[]): Seam[] {
  const out: Seam[] = [];
  panels.forEach((panel, i) => {
    for (const [p, q] of segments(panel)) {
      const hit = out.find((s) => (same(s.p, p) && same(s.q, q)) || (same(s.p, q) && same(s.q, p)));
      if (hit) hit.tiles.push(i); else out.push({ p, q, tiles: [i] });
    }
  });
  return out;
}

const n2 = (x: number) => String(+x.toFixed(2));
const where = (v: Vec3) => `(${v.map(n2).join(', ')})`;
export const label = (panels: Panel[], i: number) => `tile ${i + 1} (${panels[i].shape} at ${where(centre(panels[i]))})`;

// ---------- collisions ----------

/** Where the polygon meets the plane: a stretch along `dir`, and whether it is inside the tile or only its side. */
function cut(v: Vec3[], n: Vec3, d: number, dir: Vec3): { lo: number; hi: number; inside: boolean } | null {
  const h = v.map((p) => dot(p, n) - d);
  let lo = Infinity, hi = -Infinity;
  const take = (p: Vec3) => { const t = dot(p, dir); lo = Math.min(lo, t); hi = Math.max(hi, t); };
  for (let i = 0; i < v.length; i++) {
    const j = (i + 1) % v.length;
    if (Math.abs(h[i]) < TOL) take(v[i]);
    else if (Math.abs(h[j]) >= TOL && h[i] * h[j] < 0) take(add(v[i], mul(sub(v[j], v[i]), h[i] / (h[i] - h[j]))));
  }
  return hi < lo ? null : { lo, hi, inside: h.some((x) => x > TOL) && h.some((x) => x < -TOL) };
}

/** Depth of p inside the tile, measured in its plane (negative: outside). */
function depth(p: Vec3, v: Vec3[], n: Vec3): number {
  let best = Infinity;
  for (let i = 0; i < v.length; i++) {
    const e = unit(sub(v[(i + 1) % v.length], v[i]));
    best = Math.min(best, dot(sub(p, v[i]), cross(n, e)));
  }
  return best;
}

function flatOverlap(a: Vec3[], b: Vec3[], n: Vec3): boolean {
  for (const poly of [a, b]) for (let i = 0; i < poly.length; i++) {
    const axis = cross(n, unit(sub(poly[(i + 1) % poly.length], poly[i])));
    const A = a.map((p) => dot(p, axis)), B = b.map((p) => dot(p, axis));
    if (Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B)) < 0.01) return false;
  }
  return true;
}

function collide(A: Panel, B: Panel, na: Vec3, nb: Vec3): string | null {
  const line = cross(na, nb), da = dot(A.v[0], na), db = dot(B.v[0], nb);
  if (len(line) < 0.02) {
    const gap = Math.abs(dot(sub(B.v[0], A.v[0]), na));
    return gap < 0.03 && flatOverlap(A.v, B.v, na) ? 'lies on the same spot as' : null;
  }
  const dir = unit(line);
  const ca = cut(A.v, nb, db, dir), cb = cut(B.v, na, da, dir);
  if (!ca || !cb) return null;
  if (Math.min(ca.hi, cb.hi) - Math.max(ca.lo, cb.lo) > 0.01) {
    if (ca.inside && cb.inside) return 'cuts through';
    if (ca.inside || cb.inside) return 'touches the middle of the face (no magnets there) of';
    return null; // side against side: the seam rules judge it
  }
  const pokes = (X: Panel, Y: Panel, n: Vec3, d: number, ny: Vec3) =>
    X.v.some((p) => Math.abs(dot(p, n) - d) < TOL && depth(p, Y.v, ny) > 0.01);
  if (pokes(A, B, nb, db, nb) || pokes(B, A, na, da, na)) return 'pokes a corner into the face of';
  return null;
}

// ---------- does it stand? ----------

type P2 = [number, number];
function hull(points: P2[]): P2[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: P2[]) => {
    const h: P2[] = [];
    for (const p of list) {
      while (h.length > 1) {
        const [a, b] = [h[h.length - 2], h[h.length - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-9) break;
        h.pop();
      }
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(pts), ...half(pts.reverse())];
}

/** How far the weight is inside the footprint, and how far it must be. Tall parts need more. */
function balance(panels: Panel[], ids: number[], centres: Vec3[]): { inside: number; need: number } {
  let c: Vec3 = [0, 0, 0], m = 0;
  const floor: P2[] = [];
  for (const i of ids) {
    const k = MASS[panels[i].shape];
    c = add(c, mul(centres[i], k)); m += k;
    for (const p of panels[i].v) if (p[1] < TOL) floor.push([p[0], p[2]]);
  }
  c = mul(c, 1 / m);
  const need = 0.1 + 0.1 * c[1], h = hull(floor);
  if (h.length < 3) return { inside: -1, need };
  let inside = Infinity;
  h.forEach((a, i) => {
    const b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    inside = Math.min(inside, ((b[0] - a[0]) * (c[2] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l);
  });
  return { inside, need };
}

/**
 * Rigid plates on free hinges. Each tile has 6 unknowns (a small move and a small turn).
 * Seam ends must move together and floor corners must not move. If the equations leave no
 * unknown free, nothing can flap. Tiles are added one by one, so each step costs little.
 */
class Hinges {
  rows: Float64Array[] = [];
  pivot: number[] = [];
  cols = 0;
  centres: Vec3[];
  constructor(centres: Vec3[]) { this.centres = centres; }

  private push(row: Float64Array) {
    for (let k = 0; k < this.rows.length; k++) {
      const f = row[this.pivot[k]];
      if (f < 1e-12 && f > -1e-12) continue;
      const r = this.rows[k];
      for (let c = 0; c < r.length; c++) row[c] -= f * r[c];
      row[this.pivot[k]] = 0;
    }
    let best = 0;
    for (let c = 1; c < row.length; c++) if (Math.abs(row[c]) > Math.abs(row[best])) best = c;
    const f = row[best];
    if (Math.abs(f) < LOOSE) return;
    for (let c = 0; c < row.length; c++) row[c] /= f;
    this.rows.push(row); this.pivot.push(best);
  }

  private put(row: Float64Array, i: number, p: Vec3, axis: number, sign: number) {
    const r = sub(p, this.centres[i]), o = i * 6;
    row[o + axis] += sign;                                   // velocity = v + w x r
    const a = (axis + 1) % 3, b = (axis + 2) % 3;
    row[o + 3 + a] += sign * r[b];
    row[o + 3 + b] -= sign * r[a];
  }

  /** Adds tile i (tiles must come in order), its floor corners and its seams to one earlier tile each. */
  add(i: number, floor: Vec3[], links: { other: number; p: Vec3; q: Vec3 }[]) {
    this.cols = (i + 1) * 6;
    for (const p of floor) for (let ax = 0; ax < 3; ax++) {
      const row = new Float64Array(this.cols);
      this.put(row, i, p, ax, 1); this.push(row);
    }
    for (const { other, p, q } of links) for (const e of [p, q]) for (let ax = 0; ax < 3; ax++) {
      const row = new Float64Array(this.cols);
      this.put(row, i, e, ax, 1); this.put(row, other, e, ax, -1); this.push(row);
    }
  }

  get free() { return this.cols - this.rows.length; }

  /** The tiles that can still move. */
  movers(): number[] {
    const pivots = new Set(this.pivot), out = new Set<number>();
    for (let f = 0; f < this.cols; f++) {
      if (pivots.has(f)) continue;
      const x = new Float64Array(this.cols); x[f] = 1;
      for (let k = this.rows.length - 1; k >= 0; k--) {
        const r = this.rows[k]; let s = 0;
        for (let c = 0; c < r.length; c++) if (c !== this.pivot[k]) s += r[c] * x[c];
        x[this.pivot[k]] = -s;
      }
      for (let c = 0; c < this.cols; c++) if (Math.abs(x[c]) > 1e-3) out.add(Math.floor(c / 6));
    }
    return [...out].sort((a, b) => a - b);
  }
}

function parts(n: number, joints: Joint[]): number[][] {
  const root = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  for (const j of joints) if (j.a < n && j.b < n) root[find(j.a)] = find(j.b);
  const by = new Map<number, number[]>();
  for (let i = 0; i < n; i++) { const r = find(i); by.set(r, [...(by.get(r) ?? []), i]); }
  return [...by.values()];
}

// ---------- the whole check ----------

const memo = new WeakMap<Panel[], Map<string, Analysis>>();

/** Checks every rule in DESIGN.md. Results are remembered per panels array, so do not change an array after a check. */
export function analyze(panels: Panel[], inventory: Counts = BIG_SET): Analysis {
  const key = SHAPES.map((s) => inventory[s]).join();
  let seen = memo.get(panels);
  if (!seen) memo.set(panels, (seen = new Map()));
  let result = seen.get(key);
  if (!result) seen.set(key, (result = check(panels, inventory)));
  return result;
}

function check(panels: Panel[], inventory: Counts): Analysis {
  const errors: string[] = [];
  const needs = Object.fromEntries(SHAPES.map((s) => [s, 0])) as Counts;
  for (const p of panels) needs[p.shape]++;
  for (const s of SHAPES) if (needs[s] > inventory[s]) errors.push(`Too many tiles: needs ${needs[s]} x ${s}, the set has ${inventory[s]}.`);

  const broken = panels.length === 0 || panels.some((p) => p.v.length !== FLAT[p.shape].length || p.v.flat().some((x) => !Number.isFinite(x)));
  if (broken) {
    errors.push(panels.length ? 'A tile has the wrong number of corners, or a corner is not a number.' : 'The build has no tiles.');
    return { needs, joints: [], steady: panels.map(() => false), size: { w: 0, d: 0, h: 0 }, errors };
  }
  const name = (i: number) => label(panels, i);
  const Name = (i: number) => { const s = name(i); return s[0].toUpperCase() + s.slice(1); };

  panels.forEach((p, i) => {
    if (!fits(p.shape, p.v)) {
      const sides = p.v.map((a, k) => n2(dist(a, p.v[(k + 1) % p.v.length]))).join(', ');
      const want = p.shape === 'triangle' ? '1, 1, 1' : p.shape === 'trapezoid' ? '2, 1, 1, 1 with 60 degree corners'
        : p.shape === 'rectangle' || p.shape === 'door' ? '2, 1, 2, 1 with square corners' : '1, 1, 1, 1 with square corners';
      errors.push(`${Name(i)} is not a real ${p.shape}: its sides are ${sides}. It needs ${want}.`);
    }
    const low = Math.min(...p.v.map((q) => q[1]));
    if (low < -TOL) errors.push(`${Name(i)} is ${n2(-low * INCH)} in below the floor.`);
  });

  const box = [0, 1, 2].map((k) => {
    const c = panels.flatMap((p) => p.v.map((q) => q[k]));
    return [Math.min(...c), Math.max(...c)];
  });
  const size = {
    w: Math.round((box[0][1] - box[0][0]) * INCH),
    d: Math.round((box[2][1] - box[2][0]) * INCH),
    h: Math.round(box[1][1] * INCH),
  };
  if (box[1][1] * INCH > MAX_HEIGHT_IN + 0.01) errors.push(`Too tall: ${size.h} in. The limit is ${MAX_HEIGHT_IN} in.`);

  // Seams
  const normals = panels.map(normal), centres = panels.map(centre);
  const all = seams(panels), joints: Joint[] = [];
  for (const s of all) {
    if (s.tiles.length > MAX_PER_SEAM) errors.push(`${s.tiles.length} tiles share the seam ${where(s.p)}-${where(s.q)}: tiles ${s.tiles.map((t) => t + 1).join(', ')}. The most is ${MAX_PER_SEAM}.`);
    s.tiles.forEach((a, x) => s.tiles.slice(x + 1).forEach((b) => joints.push({ a, b, p: s.p, q: s.q })));
  }
  const pair = new Set<string>();
  const once = (a: number, b: number, text: string) => {
    const k = `${Math.min(a, b)}-${Math.max(a, b)}`;
    if (!pair.has(k)) { pair.add(k); errors.push(text); }
  };
  for (let a = 0; a < panels.length; a++) for (let b = a + 1; b < panels.length; b++) {
    if (dist(centres[a], centres[b]) > 2.3) continue;
    const hit = collide(panels[a], panels[b], normals[a], normals[b]);
    if (hit) once(a, b, `${Name(b)} ${hit} ${name(a)}.`);
  }
  for (let x = 0; x < all.length; x++) for (let y = x + 1; y < all.length; y++) {
    const s = all[x], t = all[y];
    if (dist(s.p, t.p) > 2.1) continue;
    const u = unit(sub(s.q, s.p)), off = (p: Vec3) => len(cross(sub(p, s.p), u));
    if (off(t.p) > 0.01 || off(t.q) > 0.01) continue;
    const g = [dot(sub(t.p, s.p), u), dot(sub(t.q, s.p), u)];
    if (Math.min(1, Math.max(...g)) - Math.max(0, Math.min(...g)) < 0.01) continue;
    for (const a of s.tiles) for (const b of t.tiles) if (a !== b) {
      once(a, b, `${Name(Math.max(a, b))} touches ${name(Math.min(a, b))} along only part of a side. Sides must line up on whole 20 in lengths.`);
    }
  }
  for (const j of joints) {
    const m = mid(j.p, j.q), u = unit(sub(j.q, j.p));
    const away = (i: number) => { const d = sub(centres[i], m); return unit(sub(d, mul(u, dot(d, u)))); };
    const angle = Math.acos(Math.max(-1, Math.min(1, dot(away(j.a), away(j.b))))) * 180 / Math.PI;
    if (angle < MIN_ANGLE) once(j.a, j.b, `${Name(j.b)} is folded almost flat onto ${name(j.a)} (${Math.round(angle)} degrees).`);
  }

  // Build order, hinges and balance, one tile at a time
  const hinges = new Hinges(centres), steady: boolean[] = [];
  panels.forEach((p, i) => {
    const floor = p.v.filter((q) => q[1] < TOL);
    const links = all.filter((s) => s.tiles.includes(i) && s.tiles[0] < i).map((s) => ({ other: s.tiles[0], p: s.p, q: s.q }));
    if (!links.length && floor.length < 2) {
      const later = joints.find((j) => j.a === i || j.b === i);
      errors.push(`${Name(i)} floats: no side is on the floor and it joins no earlier tile.${later
        ? ` It joins tile ${(later.a === i ? later.b : later.a) + 1} later, so change the order.` : nearest(panels, i)}`);
    }
    hinges.add(i, floor, links);
    steady.push(hinges.free === 0 && parts(i + 1, joints).every((ids) => {
      const b = balance(panels, ids, centres);
      return b.inside >= b.need;
    }));
  });
  if (hinges.free > 0) {
    const m = hinges.movers();
    errors.push(`Floppy: ${hinges.free} loose hinge motion${hinges.free > 1 ? 's' : ''}. These can move: ${m.map(name).join(', ')}. Brace them with a tile that joins a second side in another direction.`);
  }
  for (const ids of parts(panels.length, joints)) {
    const b = balance(panels, ids, centres);
    if (b.inside < b.need) {
      const who = ids.length === panels.length ? 'The build' : `The part with ${ids.length > 6 ? `${ids.length} tiles from ${name(ids[0])}` : ids.map(name).join(', ')}`;
      errors.push(b.inside === -1 ? `${who} tips over: it has no footprint on the floor, only a line or a point.`
        : `${who} can tip over: its weight is ${n2(b.inside * INCH)} in inside the footprint edge. It needs ${n2(b.need * INCH)} in.`);
    }
  }
  return { needs, joints, steady, size, errors };
}

/** Helps a design writer to find a near miss. */
function nearest(panels: Panel[], i: number): string {
  let best = Infinity, who = -1;
  for (const [p, q] of segments(panels[i])) panels.forEach((o, k) => {
    if (k === i) return;
    for (const [a, b] of segments(o)) {
      const d = Math.min(Math.max(dist(p, a), dist(q, b)), Math.max(dist(p, b), dist(q, a)));
      if (d < best) { best = d; who = k; }
    }
  });
  return who < 0 ? '' : ` The closest side belongs to ${label(panels, who)}, ${+(best * INCH).toFixed(2)} in away.`;
}

// ---------- duplicates ----------

/** Splits a tile into 20-inch squares and triangles, so the same surface from other tiles looks the same. */
function cells(p: Panel): { kind: number; v: Vec3[] }[] {
  const [a, b, c, d] = p.v;
  if (p.shape === 'triangle') return [{ kind: 3, v: p.v }];
  if (p.shape === 'trapezoid') { const m = mid(a, b); return [[a, m, d], [m, b, c], [m, c, d]].map((v) => ({ kind: 3, v })); }
  if (p.shape === 'square' || p.shape === 'window') return [{ kind: 4, v: p.v }];
  const m = mid(a, b), n = mid(c, d);
  return [[a, m, n, d], [m, b, c, n]].map((v) => ({ kind: 4, v }));
}

/** The same text for the same outer shape, whatever the place, turn, mirror, build order or choice of tiles. */
export function signature(panels: Panel[]): string {
  const q = (x: number) => Math.round(x * 50 + 0.1371); // the shift keeps common values away from the rounding edge
  const list = panels.flatMap(cells).map(({ kind, v }) => {
    const c = mul(v.reduce(add), 1 / v.length);
    return { kind, c, n: unit(cross(sub(v[1], v[0]), sub(v[2], v[0]))) };
  });
  const words = list.map((a) => `${a.kind}:${q(a.c[1])}:${q(Math.abs(a.n[1]))}`);
  const out = [...words];
  list.forEach((a, i) => list.slice(i + 1).forEach((b, k) => {
    out.push([words[i], words[i + 1 + k]].sort().join('/') + `~${q(dist(a.c, b.c))}~${q(Math.abs(dot(a.n, b.n)))}`);
  }));
  let h1 = 0x811c9dc5, h2 = 0x1b873593;
  for (const ch of out.sort().join(' ')) { h1 = Math.imul(h1 ^ ch.charCodeAt(0), 0x01000193); h2 = Math.imul(h2 ^ ch.charCodeAt(0), 0x5bd1e995) ^ (h2 >>> 15); }
  return `${list.length}-${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}
