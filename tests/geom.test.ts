import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Panel, Vec3 } from '../src/geom/types.ts';
import { analyze, signature } from '../src/geom/analyze.ts';
import { box, cell, cupola4, flat, frustum, gable, hipRoof, mirrorX, move, ngon, ordered, pyramid, ring, tile, turn, wall } from '../src/geom/lib.ts';

const cube = () => box({ w: 1, d: 1, front: ['s'], back: ['s'], left: ['s'], right: ['s'] });
const fails = (p: Panel[], why: RegExp) => {
  const { errors } = analyze(p);
  assert.ok(errors.some((e) => why.test(e)), `expected ${why}, got: ${errors.join(' | ') || 'no errors'}`);
};
const passes = (p: Panel[]) => assert.deepEqual(analyze(p).errors, []);

test('good modules pass', () => {
  passes(cube());
  passes(ordered([...cube(), ...pyramid(cell(0, 1, 0))]));
  passes(ordered([...cube(), ...frustum(0, 1, 0, { flare: true })]));
  passes(ordered(frustum(0, 0, 0)));
  passes(ordered(cupola4(0, 0, 0)));
  passes(ordered([...ring(ngon(5), ['s', 's', 's', 's', 's']), ...pyramid(ngon(5, 0, 1))]));
  for (const w of [2, 3] as const) passes(ordered([...box({ w, d: 1, front: ['s'.repeat(w)], back: ['s'.repeat(w)], left: ['s'], right: ['s'] }), ...hipRoof(0, 1, 0, w)]));
  passes(ordered([...cube(), ...gable(0, 1, 0, { left: ['square'], right: ['window'], front: true, back: true })]));
});

test('wrong size or shape', () => {
  fails([tile('square', [0, 0, 0], [1.1, 0, 0], [1.1, 1, 0], [0, 1, 0]), ...cube().slice(1)], /not a real square/);
  fails([{ shape: 'square', v: [[0, 0, 0], [1, 0, 0], [1.5, Math.sqrt(3) / 2, 0], [0.5, Math.sqrt(3) / 2, 0]] }], /not a real square/); // a rhombus
  fails([{ shape: 'trapezoid', v: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]] }], /not a real trapezoid/);
  fails([{ shape: 'triangle', v: [[0, 0, 0], [1, 0, 0]] }], /wrong number of corners/);
  fails([], /no tiles/);
});

test('overlap and cutting through', () => {
  fails([...cube(), wall([0, 0, 0], 'x', ['s'])[0]], /same spot/);
  fails([...cube(), ...wall([0.5, 0, -0.5], 'z', ['s'])], /cuts through/);
  fails([...wall([0, 0, 0], 'x', ['R-']), ...wall([0.5, 0, 0], 'z', ['s'])], /middle of the face|only part of a side/);
  fails([...wall([0, 0, 0], 'x', ['|', 'R']), flat(0, 0.5, 0)], /middle of the face/);
});

test('sides that miss the 20 in grid', () => fails([...cube(), ...move(cube(), 0.5, 1, 0)], /only part of a side/));
test('below the floor', () => fails(move(cube(), 0, -0.5, 0), /below the floor/));
test('too tall', () => fails(box({ w: 1, d: 1, front: ['s', 's', 's', 's', 's'] }), /Too tall/));
test('floating, and joined too late', () => {
  fails([...cube(), flat(0, 1.2, 0)], /floats.*4 in away/);
  const c = cube();
  fails([...c.slice(0, 3), flat(0, 2, 0), c[3], ...move(cube(), 0, 1, 0)], /floats.*later/);
});

test('floppy forms', () => {
  fails(wall([0, 0, 0], 'x', ['s']), /Floppy: 1 loose/);
  fails(wall([0, 0, 0], 'x', ['ss', 'ss']), /Floppy/);
  // One tile on top of a box has a single hinge, and the message names exactly that tile.
  const flag = [...cube(), ...wall([0, 1, 0], 'x', ['s'])];
  assert.match(analyze(flag).errors.join(), /Floppy: 1 loose hinge motion\. These can move: tile 5 \(square at \(0\.5, 1\.5, 0\)\)\. /);
  // Six flat triangles round a point dish in and out like a drum skin.
  const hex = ngon(6, 0, 1), wheel = hex.map((p, i) => tile('triangle', p, hex[(i + 1) % 6], [0, 1, 0]));
  fails(ordered([...ring(ngon(6), ['s', 's', 's', 's', 's', 's']), ...wheel]), /Floppy: 1 loose/);
  // The same hole closed with two trapezoids is stiff: the rim holds both ends of the fold.
  const lid = [tile('trapezoid', hex[5], hex[2], hex[1], hex[0]), tile('trapezoid', hex[2], hex[5], hex[4], hex[3])];
  passes(ordered([...ring(ngon(6), ['s', 's', 's', 's', 's', 's']), ...lid]));
});

test('too many tiles, and too many at one seam', () => {
  fails(box({ w: 3, d: 2, front: ['sss'], back: ['sss'], left: ['ss'], right: ['sss'] }), /needs 11 x square, the set has 10/);
  const star = [0, 90, 180, 270].flatMap((d) => turn(wall([0, 0, 0], 'x', ['s']), d));
  fails(star, /4 tiles share the seam/);
  passes(star.slice(0, 3));
});

test('tipping', () => {
  // A 1 wide tower with a heavy arm of closed boxes on one side, 20 in above the floor.
  const arm = [...box({ x: 1, y: 1, w: 2, d: 1, front: ['R-'], back: ['D-'], right: ['s'] }), flat(1, 2, 0), flat(2, 2, 0), flat(1, 1, 0), flat(2, 1, 0)];
  fails(ordered([...box({ w: 1, d: 1, front: ['w', 's'], back: ['w', 's'], left: ['.', 's'], right: ['.', 's'] }), ...arm]), /can tip over|tips over/);
});

test('separate parts must stand on their own', () => {
  passes([...cube(), ...move(cube(), 3, 0, 0)]);
  fails([...cube(), ...move(wall([0, 0, 0], 'x', ['s']), 3, 0, 0)], /Floppy/);
});

test('steady follows the build order', () => {
  assert.deepEqual(analyze(cube()).steady, [false, true, true, true]);
  assert.deepEqual(analyze([flat(0, 0, 0)]).steady, [true]);
});

test('joints and size', () => {
  const a = analyze(cube());
  assert.equal(a.joints.length, 4);
  assert.deepEqual(a.size, { w: 20, d: 20, h: 20 });
});

test('signature ignores place, turn, mirror, order and tile choice', () => {
  const L = [...box({ w: 2, d: 1, front: ['ss'], back: ['ss'], left: ['s'], right: ['s'] }), ...hipRoof(0, 1, 0, 2), flat(0, 0, 1)];
  const s = signature(L);
  assert.equal(signature(mirrorX(move(turn(L, 37), 5, 0, -2)).reverse()), s);
  const other = [...box({ w: 2, d: 1, front: ['D-'], back: ['sw'], left: ['s'], right: ['s'] }), ...hipRoof(0, 1, 0, 2), flat(1, 0, 1)];
  assert.equal(signature(other), s);
  assert.notEqual(signature(L.slice(0, -1)), s);
  assert.notEqual(signature([...L.slice(0, -1), flat(0, 0, 1), flat(1, 0, 1)]), s);
});

test('tile sorts corners in any order', () => {
  const v: Vec3[] = [[0, 0, 0], [1, 1, 0], [2, 0, 0], [0, 1, 0], [2, 1, 0], [1, 0, 0]];
  assert.deepEqual(analyze([tile('square', v[0], v[1], v[5], v[3])]).errors.filter((e) => /real/.test(e)), []);
  assert.deepEqual(analyze([tile('door', v[3], v[4], v[0], v[2])]).errors.filter((e) => /real/.test(e)), []);
});
