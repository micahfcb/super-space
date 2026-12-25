// Turns the geometry of a step into one short sentence for a 5-year-old. Every word must be true for the tile.
import type { Build, Panel, Shape, Vec3 } from './types.ts';
import { add, analyze, centre, dist, dot, mid, mul, normal, sub } from './analyze.ts';

export const SHAPE_NAMES: Record<Shape, string> = {
  square: 'square', window: 'window', triangle: 'triangle', trapezoid: 'trapezoid', rectangle: 'long rectangle', door: 'door',
};

const level = (a: Vec3, b: Vec3) => Math.abs(a[1] - b[1]) < 1e-3;
const low = (p: Panel) => Math.min(...p.v.map((v) => v[1]));
const high = (p: Panel) => Math.max(...p.v.map((v) => v[1]));

export function stepText(build: Build, i: number): string {
  const { panels } = build, p = panels[i], name = SHAPE_NAMES[p.shape], a = `a ${name}`;
  const the = p.shape === 'door' || p.shape === 'rectangle' ? `the ${name}` : a;
  const pick = (...list: string[]) => list[i % list.length];

  const sides = p.v.map((v, k) => [v, p.v[(k + 1) % p.v.length]] as const);
  const joins = analyze(panels).joints.filter((j) => (j.a === i && j.b < i) || (j.b === i && j.a < i)).map((j) => {
    const m = mid(j.p, j.q);
    return { other: j.a === i ? j.b : j.a, m, level: level(j.p, j.q), side: sides.findIndex(([s, e]) => dist(s, m) + dist(e, m) < dist(s, e) + 1e-3) };
  });
  const bottom = low(p), n = normal(p), isFlat = Math.abs(n[1]) > 0.999, upright = Math.abs(n[1]) < 1e-3;
  const floor = bottom < 1e-3;
  const foot = sides.find(([s, e]) => level(s, e) && Math.abs(s[1] - bottom) < 1e-3);
  const onTop = joins.some((j) => j.level && Math.abs(j.m[1] - bottom) < 1e-3 && low(panels[j.other]) < bottom - 1e-3);
  const beside = joins.filter((j) => !j.level);
  const count = (list: typeof joins) => new Set(list.map((j) => j.side)).size; // how many of its own sides click
  const gap = count(beside) > 1;
  const corner = beside.length > 1 && !gap && beside.every((j) => dist(j.m, beside[0].m) < 1e-3); // a third tile at one seam

  // The neighbour, when it is easy to point at
  const kin = beside.length ? beside : joins;
  const seen = kin.map((j) => panels[j.other].shape), last = kin.some((j) => j.other === i - 1);
  const special = (['door', 'window', 'rectangle'] as const).find((s) => seen.includes(s) && (s !== 'rectangle' || !last));
  const near = special ? `the ${special === p.shape ? 'other ' : ''}${SHAPE_NAMES[special]}` : last ? 'the last tile'
    : seen[0] === p.shape ? `another ${name}` : seen.length ? `a ${SHAPE_NAMES[seen[0]]}` : 'the others';

  if (isFlat) {
    if (floor) {
      if (!joins.length) return pick(`Lay ${the} flat on the floor.`, `Start here. Put ${the} flat on the floor.`);
      const wall = joins.some((j) => high(panels[j.other]) > 1e-3);
      return wall ? pick(`Lay ${the} flat on the floor. Click it to the bottom.`, `Put ${the} flat on the floor. Slide it in. Click!`)
        : `Lay ${the} flat on the floor, next to ${near}.`;
    }
    if (count(joins) > 2) return pick(`Lay ${the} flat on top, like a lid. Click!`, `Close the top. Lay ${the} flat.`);
    return pick(`Lay ${the} flat, up high. Click it on.`, `Hold ${the} flat. Click it to the top edge.`);
  }

  // Which way does it lean, away from or towards the middle of the build?
  const c = centre(p), all = mul(panels.map(centre).reduce(add), 1 / panels.length);
  const from = foot ? mid(foot[0], foot[1]) : c, tilt = sub(c, from), inward = sub(all, from);
  const flat = (v: Vec3): Vec3 => [v[0], 0, v[2]];
  const lean = dot(flat(tilt), flat(inward)) >= -1e-6 ? 'in' : 'out';

  const up = bottom > 0.9 ? ' up high' : '', Up = bottom > 0.9 ? 'Up high! ' : '';
  if (p.shape === 'triangle' && !foot) {
    const down = sides.some(([s, e]) => level(s, e));
    if (!down) return pick(`Click ${a} to ${near}. Point it sideways.`, `Now ${a}. Click it to ${near}, pointing sideways.`);
    return gap ? pick(`Point a triangle down. Fill the gap.`, `Fill the gap with a triangle, point down.`)
      : `Point a triangle down. Click it next to ${near}.`;
  }
  const long = p.shape === 'door' || p.shape === 'rectangle';
  const tall = long && foot && Math.hypot(...sub(foot[0], foot[1])) < 1.5;
  const wideDown = p.shape === 'trapezoid' && foot && Math.hypot(...sub(foot[0], foot[1])) > 1.5;
  const side = p.shape !== 'trapezoid' ? '' : wideDown ? ' Long side down.' : ' Long side up.';

  if (upright) {
    if (floor) {
      if (long) {
        const how = tall ? `Stand ${the} up tall` : `Stand ${the} on its long side`;
        return joins.length ? `${how}, next to ${near}.` : `${how}.`;
      }
      if (!joins.length) return pick(`Stand ${a} up on the floor.${side}`, `Put ${a} on the floor. Stand it up.${side}`);
      if (corner) return pick(`Click ${a} to the corner. It sticks out!`, `Now ${a}. Let it stick out from the corner.`);
      if (gap) return pick(`Stand ${a} in the gap. Click, click!`, `Fill the gap with ${a}.`);
      return pick(`Stand ${a} up next to ${near}.${side}`, `Click ${a} to ${near}. Stand it up.${side}`, `Now ${a}. Stand it next to ${near}.${side}`);
    }
    if (long) return onTop ? `Click ${the} on top${tall ? ', standing tall' : ', on its long side'}.` : `Click ${the}${up}, next to ${near}.`;
    if (onTop) {
      if (gap) return pick(`Put ${a} on top. Fill the gap.`, `Fill the gap on top with ${a}.`);
      return beside.length ? pick(`Click ${a} on top, next to ${near}.${side}`, `Go up! Put ${a} next to ${near}.${side}`, `Stack ${a} on top. Click it to ${near}.${side}`)
        : pick(`Click ${a} on top. Stand it up.${side}`, `Stack ${a} on top.${side}`, `Up we go! Put ${a} on top.${side}`);
    }
    return pick(`Click ${a}${up}, next to ${near}.`, `${Up}Click ${a} to ${near}.`);
  }

  // Leaning tiles
  if (floor && !onTop) {
    if (!joins.length) return pick(`Stand ${the} up. Lean it ${lean}.${side}`, `Put ${the} on the floor. Lean it ${lean}.${side}`);
    return pick(`Lean ${the} ${lean}, next to ${near}.${side}`, `Click ${the} to ${near}. Lean it ${lean}.${side}`);
  }
  if (onTop) {
    if (gap) return pick(`Fill the gap on top with ${the}. Click!`, `Lean ${the} into the gap. Click!`);
    return beside.length ? pick(`Lean ${the} ${lean}. Click it to ${near}.${side}`, `Next, ${the} on top. Lean it ${lean}.${side}`, `Click ${the} next to ${near}. Lean it ${lean}.${side}`)
      : pick(`Click ${the} on top. Lean it ${lean}.${side}`, `Put ${the} on top. Tip it ${lean}.${side}`);
  }
  return pick(`Click ${the}${up} to ${near}.${side || ' Make it slope.'}`, `${Up}Lean ${the} onto ${near}.${side}`);
}
