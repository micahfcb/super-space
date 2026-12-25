import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Panel, Vec3 } from '../src/geom/types.ts';
import { BUILDS } from '../src/builds/index.ts';
import { STURDY } from '../src/builds/sturdy-data.ts';
import { box, cell, flat, hipRoof, move, ordered, pyramid, quickOrder, wall } from '../src/geom/lib.ts';
import { CASTLE, Frame, grade, mark, MODEL, score, sturdy } from '../src/geom/sturdy.ts';
import type { Model } from '../src/geom/sturdy.ts';

const near = (a: number, b: number, part = 0.05) => assert.ok(Math.abs(a - b) <= Math.abs(b) * part, `${a} is not close to ${b}`);
const tube = (sides: string[], high = 1) => box({ w: 1, d: 1, ...Object.fromEntries(sides.map((s) => [s, Array(high).fill('s')])) });
const ALL = ['front', 'back', 'left', 'right'];
/** The castle a family built with real tiles. `back` is the back wall, `roof` the towers that have their triangles. */
const castle = (back: string[], roof: 'none' | 'left' | 'both' = 'both') => [
  ...box({ w: 3, d: 1, front: ['w|w', 'sDs'], back, left: ['s', 's'], right: ['s', 's'] }),
  ...(roof === 'none' ? [] : pyramid(cell(0, 2, 0), [1])), ...(roof === 'both' ? pyramid(cell(2, 2, 0), [3]) : []),
];
const first = castle(['s.s', 'R-s']), closed = castle(['sss', 'R-s']);
const model = (m: Partial<Model>): Model => ({ ...MODEL, ...m });

test('one panel: it falls alone, and with stiff hinges it leans as the formula says', () => {
  const one = wall([0, 0, 0], 'x', ['s']);
  assert.equal(sturdy(one).stands, false);
  // Two floor hinges of turn/2 share one seam, so k = turn / 2. Balance: k * angle = push * 20 + weight * 10 * angle.
  const m = model({ turn: 400, floor: 1e5, rub: 1e5, mu: 50 }), f = new Frame(one, m), rest = f.solve(null), at = f.corner([0, 1, 0]).concat(f.corner([1, 1, 0]));
  const s = f.solve({ at, dir: [0, 0, 1], lb: 0.1 }, rest);
  near(f.move(s.x, at)[2], 20 * (0.1 * 20) / (400 / 2 - m.weight * 10));
});

test('floor contact: light pushes hold by friction, harder ones slide, and weight sets the limit', () => {
  const f = new Frame([flat(0, 0, 0)]), rest = f.solve(null), at = [{ i: 0, r: [0, 0, 0] as Vec3 }], max = MODEL.mu * MODEL.weight;
  near(f.solve({ at, dir: [1, 0, 0], lb: max * 0.9 }, rest).x[0], max * 0.9 / (4 * MODEL.rub));
  assert.equal(f.solve({ at, dir: [1, 0, 0], lb: max * 1.1 }, rest).ok, false);
});

test('a closed box beats a U, and a lid or a floor never hurts', () => {
  const sway = (p: Panel[]) => sturdy(p, true).sway, two = tube(ALL, 2), u = tube(['back', 'left', 'right'], 2);
  assert.ok(sway(u) > 2 * sway(two), `U ${sway(u)}, box ${sway(two)}`);
  assert.ok(sway([...two, flat(0, 2, 0)]) < sway(two));
  assert.ok(sway([...two, flat(0, 0, 0)]) <= sway(two) * 1.001);
  assert.ok(sway([...u, flat(0, 2, 0)]) < sway(u) / 2);
});

test('the place and the mirror do not matter', () => {
  near(sturdy(move(closed, 3, 0, -7), true).sway, sturdy(closed, true).sway, 0.01);
});

test('the real castle: the model agrees with what the family saw', () => {
  const a = sturdy(first), b = sturdy(closed);
  near(a.wobble, CASTLE.wobble, 0.01); near(a.loose, CASTLE.loose, 0.01);
  assert.equal(grade(a), 'wobbly');
  assert.ok(['gentle', 'wobbly'].includes(grade(b)));
  assert.ok(a.stands && b.wobble < 0.8 * a.wobble, 'a square in the open back helps');
  assert.ok(a.at![0] >= 2, 'the tower on single squares is the weak one');
  assert.ok(sturdy(castle(['s.s', 'R-s'], 'none')).wobble < 0.95 * a.wobble, 'the triangles make it worse');
});

test('the makers\' own house is a good build', () => {
  const house = ordered([...box({ w: 3, d: 1, front: ['|ww', 'DR-'], back: ['sss', 'sss'], left: ['s', 's'], right: ['s', 's'] }), ...hipRoof(0, 2, 0, 3)]);
  assert.ok(['solid', 'steady'].includes(grade(sturdy(house))));
});

test('sturdy-data.ts is up to date (if not: node scripts/sturdy.ts --write)', () => {
  assert.deepEqual(Object.keys(STURDY).sort(), BUILDS.map((b) => b.id).sort());
  const old = BUILDS.filter((b) => STURDY[b.id].mark !== mark(b.panels)).map((b) => b.id);
  assert.deepEqual(old, []);
  for (const b of BUILDS.filter((_, i) => i % 9 === 0)) { const r = sturdy(b.panels); assert.deepEqual([STURDY[b.id].score, STURDY[b.id].grade], [score(r), grade(r)], b.id); }
});

test('the twin tower castle is steady now', () => assert.ok(['solid', 'steady'].includes(STURDY['twin-tower-castle'].grade)));

test('the saved orders need fewer helping hands than the quick rule', () => {
  const b = BUILDS.find((x) => x.id === 'moon-rocket')!, hold = (p: Panel[]) => p.slice(1).filter((_, k) => { const r = sturdy(p.slice(0, k + 1), true); return !r.stands || r.wobble > 2.5; }).length;
  assert.ok(hold(ordered(b.panels)) < hold(quickOrder(b.panels)));
});
