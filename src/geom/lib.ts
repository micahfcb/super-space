// Helpers for design writers. Everything returns plain panels. See src/builds/HOWTO.md.
// 1 unit = 20 in. Front is +z, right is +x, up is +y.
import type { Panel, Shape, Vec3 } from './types.ts';
import { add, centre, dist, dot, fits, len, mul, seams, sub, unit } from './analyze.ts';
import type { Seam } from './analyze.ts';
import { ORDER } from '../builds/sturdy-data.ts';

export const TRI_H = Math.sqrt(3) / 2;            // 0.8660 height of a flat triangle or trapezoid, and of a gable roof
export const PYR4 = Math.SQRT1_2;                 // 0.7071 height of a 4-triangle pyramid, a frustum, a hip roof, a cupola4
export const PYR5 = Math.sqrt((5 - Math.sqrt(5)) / 10); // 0.5257 height of a 5-triangle pyramid
export const PYR3 = Math.sqrt(2 / 3);             // 0.8165 height of a 3-triangle pyramid, and of a cupola3

const X: Vec3 = [1, 0, 0], Y: Vec3 = [0, 1, 0], Z: Vec3 = [0, 0, 1];

/** One tile from its corners, in any order. The corners get sorted into the order the contract wants. */
export function tile(shape: Shape, ...v: Vec3[]): Panel {
  if (fits(shape, v)) return { shape, v };
  const perms = (list: Vec3[]): Vec3[][] => (list.length < 2 ? [list]
    : list.flatMap((x, i) => perms([...list.slice(0, i), ...list.slice(i + 1)]).map((r) => [x, ...r])));
  return { shape, v: perms(v).find((p) => fits(shape, p)) ?? v }; // no match: the checker explains it
}

const four = (shape: Shape, o: Vec3, a: Vec3, b: Vec3) => tile(shape, o, add(o, a), add(add(o, a), b), add(o, b));

/** A flat tile at height y with its corner at (x, z). `long` is the direction of a rectangle or a door. */
export function flat(x: number, y: number, z: number, shape: Shape = 'square', long: 'x' | 'z' = 'x'): Panel {
  const big = shape === 'rectangle' || shape === 'door';
  return four(shape, [x, y, z], mul(X, big && long === 'x' ? 2 : 1), mul(Z, big && long === 'z' ? 2 : 1));
}

const LETTER: Record<string, Shape> = { s: 'square', w: 'window', D: 'door', R: 'rectangle' };

/**
 * An upright wall drawn with letters, top row first. It starts at `o` and runs along +x, +z or your own direction.
 * s square, w window, `.` nothing. D door or R rectangle: put the letter in its lowest left cell, then
 * `|` in the cell above (standing tall) or `-` in the next cell (on its side).
 */
export function wall(o: Vec3, along: 'x' | 'z' | Vec3, rows: string[]): Panel[] {
  const dir = along === 'x' ? X : along === 'z' ? Z : unit(along), out: Panel[] = [];
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    const shape = LETTER[ch];
    if (!shape) { if (!'.|-'.includes(ch)) throw new Error(`wall: unknown letter "${ch}"`); return; }
    const at = add(add(o, mul(dir, c)), mul(Y, rows.length - 1 - r));
    const big = shape === 'door' || shape === 'rectangle', lying = row[c + 1] === '-';
    if (big && !lying && rows[r - 1]?.[c] !== '|') throw new Error(`wall: "${ch}" needs "-" after it or "|" above it`);
    out.push(four(shape, at, mul(dir, big && lying ? 2 : 1), mul(Y, big && !lying ? 2 : 1)));
  }));
  return out;
}

export interface Walls { x?: number; y?: number; z?: number; w: number; d: number; front?: string[]; back?: string[]; left?: string[]; right?: string[] }
/** Up to four walls round a w by d floor. Front and back rows read along +x, left and right rows read along +z (back to front). */
export function box({ x = 0, y = 0, z = 0, w, d, front, back, left, right }: Walls): Panel[] {
  return [
    ...(back ? wall([x, y, z], 'x', back) : []), ...(left ? wall([x, y, z], 'z', left) : []),
    ...(right ? wall([x + w, y, z], 'z', right) : []), ...(front ? wall([x, y, z + d], 'x', front) : []),
  ];
}

/** Corners of a regular polygon with 20 in sides. Side 0 faces the front (+z). */
export function ngon(n: number, cx = 0, y = 0, cz = 0): Vec3[] {
  const r = 0.5 / Math.sin(Math.PI / n);
  return Array.from({ length: n }, (_, i) => {
    const a = Math.PI / 2 + Math.PI / n - (i * 2 * Math.PI) / n;
    return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)] as Vec3;
  });
}

/** Upright walls round a polygon. One string per side, bottom tile first: 'sw', 'D' (2 high), '' for an opening. */
export function ring(base: Vec3[], sides: string[]): Panel[] {
  return base.flatMap((p, i) => {
    let y = 0;
    const dir = sub(base[(i + 1) % base.length], p);
    return [...(sides[i] ?? '')].flatMap((ch) => {
      const shape = LETTER[ch], h = shape === 'door' || shape === 'rectangle' ? 2 : 1, o = add(p, mul(Y, y));
      y += h;
      return shape ? [four(shape, o, dir, mul(Y, h))] : [];
    });
  });
}

/** Triangles from each side of a 3, 4 or 5 sided base to one point. `skip` leaves sides out (side 0 is base[0]-base[1]). */
export function pyramid(base: Vec3[], skip: number[] = [], down = false): Panel[] {
  const c = mul(base.reduce(add), 1 / base.length);
  const top = add(c, mul(Y, Math.sqrt(1 - dist(c, base[0]) ** 2) * (down ? -1 : 1)));
  return base.map((p, i) => tile('triangle', p, base[(i + 1) % base.length], top)).filter((_, i) => !skip.includes(i));
}

/** The corners of a 1 by 1 cell, side 0 front, 1 right, 2 back, 3 left. */
export const cell = (x: number, y: number, z: number): Vec3[] => [[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z], [x, y, z]];

export type Side = 'front' | 'right' | 'back' | 'left';
const SIDES: Side[] = ['front', 'right', 'back', 'left'];

/** Four trapezoids from a 2x2 square at (x, y, z) up to a 1x1 square, 0.7071 higher. `flare` turns it upside down: x, y, z is then the 1x1 corner. */
export function frustum(x: number, y: number, z: number, opts: { flare?: boolean; skip?: Side[] } = {}): Panel[] {
  const e = opts.flare ? -0.5 : 0, big = opts.flare ? y + PYR4 : y, small = opts.flare ? y : y + PYR4;
  const X0 = x + e, Z0 = z + e;
  const B: Vec3[] = [[X0, big, Z0 + 2], [X0 + 2, big, Z0 + 2], [X0 + 2, big, Z0], [X0, big, Z0]];
  const S = cell(X0 + 0.5, small, Z0 + 0.5);
  return SIDES.flatMap((s, i) => (opts.skip?.includes(s) ? []
    : [tile('trapezoid', B[i], B[(i + 1) % 4], S[(i + 1) % 4], S[i])]));
}

/** A roof over a `long` by 1 floor (2 or 3 along x), 0.7071 high. 2: 2 trapezoids + 2 triangles. 3: 2 trapezoids + 6 triangles. */
export function hipRoof(x: number, y: number, z: number, long: 2 | 3): Panel[] {
  const t = y + PYR4, r0: Vec3 = [x + 0.5, t, z + 0.5], r1: Vec3 = [x + long - 0.5, t, z + 0.5];
  const out = [tile('triangle', [x, y, z], [x, y, z + 1], r0), tile('triangle', [x + long, y, z], [x + long, y, z + 1], r1)];
  for (const k of [z, z + 1]) {
    if (long === 2) out.push(tile('trapezoid', [x, y, k], [x + 2, y, k], r1, r0));
    else out.push(tile('triangle', [x, y, k], [x + 1, y, k], r0), tile('triangle', [x + 2, y, k], [x + 3, y, k], r1),
      tile('trapezoid', r0, r1, [x + 2, y, k], [x + 1, y, k]));
  }
  return out;
}

/** A steep tent roof (60 degrees) over a 1 wide floor. The ridge runs along z. `left` and `right` list the slope tiles from back to front. */
export function gable(x: number, y: number, z: number, o: { left: Shape[]; right: Shape[]; front?: boolean; back?: boolean }): Panel[] {
  const out: Panel[] = [], end = { left: 0, right: 0 };
  for (const s of ['left', 'right'] as const) {
    const slope: Vec3 = [s === 'left' ? 0.5 : -0.5, TRI_H, 0];
    let k = z;
    for (const shape of o[s]) {
      const n = shape === 'rectangle' || shape === 'door' ? 2 : 1;
      out.push(four(shape, [s === 'left' ? x : x + 1, y, k], mul(Z, n), slope));
      k += n;
    }
    end[s] = k;
  }
  const tri = (k: number) => tile('triangle', [x, y, k], [x + 1, y, k], [x + 0.5, y + TRI_H, k]);
  if (o.back) out.push(tri(z));
  if (o.front) out.push(tri(end.left));
  return out;
}

/**
 * A beak, snout or tail: 2 triangles and a sloping square on the upright side of a box, 0.866 long.
 * (x, y) is the lower corner of the box edge, it covers z to z + 1, and `dir` 1 points right, -1 points left.
 * `under` adds the lower square. Leave the box wall behind it open or closed.
 */
export function wedge(x: number, y: number, z: number, dir: 1 | -1, under = false, shape: Shape = 'square'): Panel[] {
  const tip = x + dir * TRI_H, m = y + 0.5;
  const side = (k: number) => tile('triangle', [x, y, k], [x, y + 1, k], [tip, m, k]);
  const slope = (h: number, s: Shape) => tile(s, [x, h, z], [x, h, z + 1], [tip, m, z + 1], [tip, m, z]);
  return [side(z), side(z + 1), ...(under ? [slope(y, 'square')] : []), slope(y + 1, shape)];
}

/** An igloo dome on an 8-sided base (side 0 front): 4 leaning squares, 4 triangles and a lid, 0.7071 high. `lid` null leaves the top open. */
export function cupola4(cx: number, y: number, cz: number, o: { lid?: Shape | null; skip?: number[] } = {}): Panel[] {
  const base = ngon(8, cx, y, cz), top = cell(cx - 0.5, y + PYR4, cz - 0.5);
  const near = (p: Vec3) => top.reduce((a, b) => (dist(a, p) < dist(b, p) ? a : b));
  const out = base.flatMap((p, i) => {
    const q = base[(i + 1) % 8];
    if (o.skip?.includes(i)) return [];
    return i % 2 ? [tile('triangle', p, q, near(p))] : [tile('square', p, q, near(q), near(p))];
  });
  return o.lid === null ? out : [...out, tile(o.lid ?? 'square', ...top)];
}

// ---------- move things ----------
const map = (panels: Panel[], f: (v: Vec3) => Vec3): Panel[] => panels.map((p) => ({ shape: p.shape, v: p.v.map(f) }));
export const move = (panels: Panel[], x: number, y: number, z: number) => map(panels, (v) => add(v, [x, y, z]));
/** Turns round the upright line at (cx, cz). 90 brings the front (+z) to the right (+x). */
export function turn(panels: Panel[], deg: number, cx = 0, cz = 0): Panel[] {
  const a = (deg * Math.PI) / 180, exact = (n: number) => (Math.abs(n - Math.round(n)) < 1e-12 ? Math.round(n) : n);
  const c = exact(Math.cos(a)), s = exact(Math.sin(a));
  return map(panels, ([x, y, z]) => [cx + (x - cx) * c + (z - cz) * s, y, cz + (z - cz) * c - (x - cx) * s]);
}
export const mirrorX = (panels: Panel[], x = 0) => map(panels, (v) => [2 * x - v[0], v[1], v[2]]);
export const mirrorZ = (panels: Panel[], z = 0) => map(panels, (v) => [v[0], v[1], 2 * z - v[2]]);

// ---------- build order ----------

/** The tiles in a fixed sequence, and a key that is the same for every order of the same tiles. */
export function canonical(panels: Panel[]): { key: string; tiles: Panel[] } {
  const name = (p: Panel) => p.shape + p.v.map((v) => v.map((x) => Math.round(x * 50 + 0.1371)).join()).sort().join(';'); // the shift: see signature()
  const named = panels.map((p) => ({ p, n: name(p) })).sort((a, b) => (a.n < b.n ? -1 : a.n > b.n ? 1 : 0));
  let h1 = 0x811c9dc5, h2 = 0x1b873593;
  for (const ch of named.map((t) => t.n).join('|')) { h1 = Math.imul(h1 ^ ch.charCodeAt(0), 0x01000193); h2 = Math.imul(h2 ^ ch.charCodeAt(0), 0x5bd1e995) ^ (h2 >>> 15); }
  return { key: (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36), tiles: named.map((t) => t.p) };
}

/**
 * Sorts tiles into a build order. `node scripts/sturdy.ts --write` searches the order that stands best at every step and keeps it
 * in sturdy-data.ts. A new design that is not in there yet gets the order of a quick rule.
 */
export function ordered(panels: Panel[]): Panel[] {
  const { key, tiles } = canonical(panels), found = ORDER[key];
  return found?.length === tiles.length ? [...found].map((c) => tiles[c.charCodeAt(0) - 97]) : quickOrder(panels);
}

/**
 * From the ground up, always joined, with as few "hold it" steps as a quick rule can find.
 * The rule: a tile holds itself when two of its sides, in different directions, join the floor or held tiles.
 */
export function quickOrder(panels: Panel[]): Panel[] {
  const n = panels.length, sm: Seam[] = seams(panels), at = panels.map(centre);
  // A tile that hangs by its sides, with no level edge below, waits for the tiles at its top.
  const low = panels.map((p) => {
    const y = p.v.map((v) => v[1]), min = Math.min(...y);
    return y.filter((k) => k - min < 1e-3).length > 1 ? min : Math.max(...y);
  });
  const lying = panels.map((p) => p.v.every((v) => v[1] < 1e-3)); // floor decorations come after the walls
  const lines = panels.map((_, i) => sm.filter((s) => s.tiles.includes(i)));
  const onFloor = (s: Seam) => s.p[1] < 1e-3 && s.q[1] < 1e-3;
  const collinear = (a: Seam, b: Seam) => {
    const u = unit(sub(a.q, a.p));
    return [b.p, b.q].every((p) => { const d = sub(p, a.p); return len(sub(d, mul(u, dot(d, u)))) < 1e-3; });
  };
  const spread = (l: Seam[]) => l.some((a) => l.some((b) => !collinear(a, b)));

  const heldSet = (placed: Set<number>) => {
    const held = new Set<number>(), list = [...placed];
    const props = (i: number) => lines[i].filter((s) => onFloor(s) || s.tiles.some((t) => t !== i && held.has(t)));
    for (let again = true; again;) {
      again = false;
      for (const i of list) {
        if (held.has(i)) continue;
        const mine = props(i);
        if (spread(mine)) { held.add(i); again = true; continue; }
        if (!mine.length) continue;
        for (const s of lines[i]) for (const j of s.tiles) {      // two hinged tiles that share a side prop each other
          if (j === i || held.has(j) || !placed.has(j) || held.has(i)) continue;
          const other = props(j);
          if (other.length && !collinear(mine[0], s) && !collinear(other[0], s) && !collinear(mine[0], other[0])) { held.add(i); held.add(j); again = true; }
        }
      }
    }
    return held.size;
  };

  const placed = new Set<number>(), out: number[] = [];
  while (out.length < n) {
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < n; i++) {
      if (placed.has(i)) continue;
      const links = lines[i].filter((s) => s.tiles.some((t) => placed.has(t))).length;
      const floor = lines[i].some(onFloor);
      if (!links && !floor) continue;
      placed.add(i);
      const loose = placed.size - heldSet(placed);
      placed.delete(i);
      const last = out.length ? dist(at[i], at[out[out.length - 1]]) : 0;
      const score = low[i] * 40 + (lying[i] ? 24 : 0) + loose * 12 + (links || !out.length ? 0 : 60) - Math.min(links, 3) * 2 + last + i * 1e-3;
      if (score < bestScore) { bestScore = score; best = i; }
    }
    if (best < 0) best = panels.findIndex((_, i) => !placed.has(i)); // a floating tile: the checker reports it
    placed.add(best); out.push(best);
  }
  return out.map((i) => panels[i]);
}
