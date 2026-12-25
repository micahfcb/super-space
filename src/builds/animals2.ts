// Animals, part 2. Most are a side outline, cut twice (z = 0 and z = 1) and joined by squares across.
import type { Build, Panel, Shape, Vec3 } from '../geom/types.ts';
import { box, cell, flat, frustum, ordered, pyramid, tile, turn, wedge, PYR4, TRI_H as H } from '../geom/lib.ts';

type P2 = [number, number];
/** The same tile on both sides of the animal. */
const both = (shape: Shape, ...p: P2[]): Panel[] => [0, 1].map((z) => tile(shape, ...p.map(([x, y]): Vec3 => [x, y, z])));
/** Squares across the animal, one for each step along the outline. */
const across = (...p: P2[]): Panel[] => p.slice(1).map((b, i) => {
  const a = p[i];
  return tile('square', [a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], 1], [a[0], a[1], 1]);
});
/** Two triangles that prop each other: from corner c along two square sides to a point `out` from the middle of the square. */
const spike = (c: Vec3, a: Vec3, b: Vec3, out: Vec3): Panel[] => {
  const tip: Vec3 = [0, 1, 2].map((k) => (a[k] + b[k]) / 2 + out[k] * PYR4) as Vec3;
  return [tile('triangle', c, a, tip), tile('triangle', c, b, tip)];
};
/** Ears on both sides of a head whose lower left corner is (x, y). They hang from the top and the back. */
const ears = (x: number, y: number) => [0, 1].flatMap((z) =>
  spike([x, y + 1, z], [x, y, z], [x + 1, y + 1, z], [0, 0, z ? 1 : -1]));
/** A back plate on the lid at (x, y). */
const plate = (x: number, y: number) => spike([x, y, 1], [x + 1, y, 1], [x, y, 0], [0, 1, 0]);
/** A flat foot on the floor, on both sides. */
const feet = (x: number) => [
  tile('triangle', [x, 0, 1], [x + 1, 0, 1], [x + 0.5, 0, 1 + H]), tile('triangle', [x, 0, 0], [x + 1, 0, 0], [x + 0.5, 0, -H])];
const hump = (x: number) => [...both('trapezoid', [x, 0], [x + 2, 0], [x + 1.5, H], [x + 0.5, H]), ...across([x, 0], [x + 0.5, H], [x + 1.5, H], [x + 2, 0])];

const b = (id: string, name: string, level: 1 | 2 | 3, view: number, blurb: string, tip: string, panels: Panel[]): Build =>
  ({ id, name, category: 'animals', level, view, blurb, tip, panels: ordered(panels) });

export const animals2: Build[] = [
  b('sea-monster', 'Sea Monster', 3, 20, 'x', 'x', [
    ...hump(-2), ...hump(-4), ...pyramid(cell(-5, 0, 0)),
    ...box({ w: 1, d: 1, front: ['|', 'D'], back: ['|', 'R'], left: ['s', 's'] }), flat(0, 2, 0), ...wedge(1, 1, 0, 1),
  ]),
  b('elephant', 'Elephant', 3, 30, 'x', 'x', [
    ...box({ w: 2, d: 1, front: ['sw', 'D-'], back: ['sw', 'R-'], right: ['.', 's'], left: ['s', '.'] }), flat(0, 2, 0), flat(1, 2, 0),
    ...both('trapezoid', [2, 2], [2 + 2 * H, 1], [2 + H, 0.5], [2, 1]), ...both('triangle', [2 + 2 * H, 1], [2 + H, 0.5], [2 + 2 * H, 0]),
    ...across([2, 2], [2 + H, 1.5], [2 + 2 * H, 1], [2 + 2 * H, 0]), ...ears(1, 1),
  ]),
  b('crocodile', 'Snappy Crocodile', 3, 25, 'x', 'x', [
    ...box({ w: 3, d: 1, front: ['.w.', 'D-s'], back: ['.w.', 'R-s'] }), ...wedge(0, 0, 0, -1), ...wedge(3, 0, 0, 1), ...wedge(2, 1, 0, 1, true),
    ...across([0, 1], [1, 1], [1, 2], [2, 2]),
    ...[0, 2].flatMap((x) => [1, -1].map((s) => { const z = s > 0 ? 1 : 0; return tile('trapezoid', [x, 0, z], [x + 1, 0, z], [x + 1.5, 0, z + s * H], [x - 0.5, 0, z + s * H]); })),
  ]),
  b('turtle', 'Turtle', 2, 25, 'x', 'x', [
    ...box({ w: 3, d: 1, front: ['D-w'], back: ['R-w'], right: ['s'] }), flat(2, 1, 0), ...wedge(0, 0, 0, -1),
    ...both('trapezoid', [0, 1], [2, 1], [1.5, 1 + H], [0.5, 1 + H]), ...across([0, 1], [0.5, 1 + H], [1.5, 1 + H], [2, 1]), ...feet(0), ...feet(1),
  ]),
  b('snail', 'Snail', 2, 20, 'x', 'x', [
    ...both('trapezoid', [-1, H], [1, H], [0.5, 0], [-0.5, 0]), ...both('trapezoid', [-1, H], [1, H], [0.5, 2 * H], [-0.5, 2 * H]),
    ...both('triangle', [-0.5, 0], [-1.5, 0], [-1, H]), ...both('triangle', [0.5, 0], [1.5, 0], [1, H]), ...both('triangle', [1.5, 0], [1, H], [2, H]),
    ...across([-1.5, 0], [-1, H], [-0.5, 2 * H], [0.5, 2 * H], [1, H], [2, H], [1.5, 0]),
  ]),
  b('big-fish', 'Big Fish', 2, 20, 'x', 'x', [
    ...both('trapezoid', [0, 0], [0, 2], [H, 1.5], [H, 0.5]), ...both('trapezoid', [0, 0], [0, 2], [-H, 1.5], [-H, 0.5]),
    ...both('triangle', [-H, 0.5], [-H, 1.5], [-2 * H, 1]), ...both('triangle', [-H, 1.5], [-2 * H, 1], [-2 * H, 2]), ...both('triangle', [-H, 0.5], [-2 * H, 1], [-2 * H, 0]),
    ...across([H, 0.5], [0, 0], [-H, 0.5], [-2 * H, 0], [-2 * H, 1], [-2 * H, 2], [-H, 1.5], [0, 2], [H, 1.5]),
  ]),
  b('penguin', 'Penguin', 2, 30, 'x', 'x', [
    ...both('trapezoid', [-1, H], [1, H], [0.5, 0], [-0.5, 0]), ...both('trapezoid', [-1, H], [1, H], [0.5, 2 * H], [-0.5, 2 * H]),
    ...across([-0.5, 0], [-1, H], [-0.5, 2 * H]), ...across([0.5, 0], [1, H], [0.5, 2 * H]),
    ...box({ x: -0.5, y: 2 * H, w: 1, d: 1, back: ['s'], left: ['w'], right: ['w'] }), flat(-0.5, 1 + 2 * H, 0),
    ...turn(wedge(1, 2 * H, 0, 1, true), -90, 0.5, 0.5).map((p) => ({ ...p, v: p.v.map(([x, y, z]): Vec3 => [x - 0.5, y, z]) })),
    tile('triangle', [-0.5, 0, 0], [-0.5, 0, 1], [-0.5 - H, 0, 0.5]), tile('triangle', [0.5, 0, 0], [0.5, 0, 1], [0.5 + H, 0, 0.5]), tile('triangle', [-0.5, 0, 1], [0.5, 0, 1], [0, 0, 1 + H]),
  ]),
  b('one-eye-monster', 'One-Eye Monster', 3, 20, 'x', 'x', [
    ...box({ w: 2, d: 1, front: ['D-'], back: ['R-'], left: ['s'], right: ['s'] }), ...wedge(0, 0, 0, -1), ...wedge(2, 0, 0, 1),
    ...both('trapezoid', [0, 1], [2, 1], [1.5, 1 + H], [0.5, 1 + H]), ...across([0, 1], [0.5, 1 + H]), ...across([2, 1], [1.5, 1 + H]),
    ...box({ x: 0.5, y: 1 + H, w: 1, d: 1, front: ['w'], back: ['s'], left: ['s'], right: ['s'] }), flat(0.5, 2 + H, 0), ...plate(0.5, 2 + H),
  ]),
  b('big-mouth', 'Big Mouth Monster', 2, 25, 'x', 'x', [
    ...both('trapezoid', [-1, H], [1, H], [0.5, 0], [-0.5, 0]), ...both('triangle', [0, H], [0.5, 2 * H], [-0.5, 2 * H]), ...both('triangle', [0, H], [-1, H], [-0.5, 2 * H]),
    ...across([0.5, 0], [1, H], [0, H], [0.5, 2 * H], [-0.5, 2 * H], [-1, H], [-0.5, 0]), ...plate(-0.5, 2 * H),
  ]),
  b('mouse', 'Mouse', 1, 30, 'x', 'x', [
    ...box({ w: 1, d: 1, front: ['s'], back: ['s'] }), flat(0, 1, 0), ...wedge(1, 0, 0, 1), ...ears(0, 0),
  ]),
  b('whale', 'Whale', 1, 20, 'x', 'x', [
    ...hump(0), ...both('trapezoid', [-2.5, H], [-0.5, H], [-1, 0], [-2, 0]), ...across([-2.5, H], [-2, 0]), ...across([-1, 0], [-0.5, H]),
  ]),
  b('bug', 'Bug', 1, 25, 'x', 'x', [
    ...frustum(0, 0, 0), flat(0.5, PYR4, 0.5, 'window'),
    ...[0, 1].flatMap((z) => [tile('triangle', [0, 0, z], [0, 0, z + 1], [-H, 0, z + 0.5]), tile('triangle', [2, 0, z], [2, 0, z + 1], [2 + H, 0, z + 0.5])]),
    ...[0, 1].map((x) => tile('triangle', [x, 0, 2], [x + 1, 0, 2], [x + 0.5, 0, 2 + H])),
  ]),
  b('dog', 'Sausage Dog', 3, 25, 'x', 'x', [
    ...box({ w: 3, d: 1, front: ['..w', 'D-s'], back: ['..w', 'R-s'], left: ['s'] }), ...across([0, 1], [1, 1], [2, 1], [2, 2], [3, 2]), ...wedge(3, 1, 0, 1, true), ...ears(2, 1),
  ]),
  b('giraffe', 'Giraffe', 3, 25, 'x', 'x', [
    ...box({ w: 2, d: 1, front: ['ss'], back: ['ss'] }), flat(0, 1, 0),
    ...box({ x: 1, y: 1, w: 1, d: 1, front: ['w', '|', 'D'], back: ['w', '|', 'R'], left: ['s', 's', 's'] }), flat(1, 4, 0), ...wedge(2, 3, 0, 1), ...feet(0), ...feet(1),
  ]),
  b('shark', 'Shark', 2, 25, 'x', 'x', [
    ...box({ w: 3, d: 1, front: ['D-w'], back: ['R-w'], left: ['s'] }), ...across([0, 1], [1, 1], [2, 1], [3, 1]), ...wedge(3, 0, 0, 1), ...plate(1, 1), ...plate(0, 1),
  ]),
  b('spiky-dino', 'Spiky Dino', 2, 20, 'x', 'x', [
    ...both('trapezoid', [0, 0], [2, 0], [1.5, H], [0.5, H]), ...both('trapezoid', [1.5, H], [3.5, H], [3, 0], [2, 0]),
    ...across([0, 0], [0.5, H], [1.5, H], [2.5, H], [3.5, H], [3, 0]), ...plate(0.5, H), ...plate(1.5, H), ...plate(2.5, H),
  ]),
];
