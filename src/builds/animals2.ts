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

/** `order` is a build order found by a search. Without it, `ordered` picks one. */
const b = (id: string, name: string, level: 1 | 2 | 3, view: number, blurb: string, tip: string, panels: Panel[], order?: number[]): Build =>
  ({ id, name, category: 'animals', level, view, blurb, tip, panels: order ? order.map((i) => panels[i]) : ordered(panels) });

export const animals2: Build[] = [
  b('sea-monster', 'Sea Monster', 3, 20, 'It swims with its humps up high. Can you walk in through its neck?',
    'Lay a blue blanket along the humps for waves, and tape on two paper eyes.', [
    ...hump(-2), ...hump(-4), ...pyramid(cell(-5, 0, 0)),
    ...box({ w: 1, d: 1, front: ['|', 'D'], back: ['|', 'R'], left: ['s', 's'] }), flat(0, 2, 0), ...wedge(1, 1, 0, 1),
  ]),
  b('elephant', 'Elephant', 3, 30, 'Big floppy ears and a trunk that reaches the floor. Toot!',
    'Crawl in at the back. Tape on paper tusks and a wool tail.', [
    ...box({ w: 2, d: 1, front: ['sw', 'D-'], back: ['sw', 'R-'], right: ['.', 's'], left: ['s', '.'] }), flat(0, 2, 0), flat(1, 2, 0),
    ...both('trapezoid', [2, 2], [2 + 2 * H, 1], [2 + H, 0.5], [2, 1]), ...both('triangle', [2 + 2 * H, 1], [2 + H, 0.5], [2 + 2 * H, 0]),
    ...across([2, 2], [2 + H, 1.5], [2 + 2 * H, 1], [2 + 2 * H, 0]), ...ears(1, 1),
  ], [4, 7, 2, 16, 12, 15, 10, 1, 14, 9, 6, 5, 0, 3, 8, 19, 20, 11, 13, 18, 17]),
  b('crocodile', 'Snappy Crocodile', 3, 25, 'Snap, snap! Feed it a sock, but keep your fingers out.',
    'Tape white paper teeth along both jaws.', [
    ...box({ w: 3, d: 1, front: ['.w.', 'D-s'], back: ['.w.', 'R-s'], left: ['s'] }), ...wedge(0, 0, 0, -1), ...wedge(3, 0, 0, 1), ...wedge(2, 1, 0, 1, true),
    ...across([0, 1], [1, 1], [1, 2], [2, 2]),
    ...[0, 2].flatMap((x) => [1, -1].map((s) => { const z = s > 0 ? 1 : 0; return tile('trapezoid', [x, 0, z], [x + 1, 0, z], [x + 1.5, 0, z + s * H], [x - 0.5, 0, z + s * H]); })),
  ]),
  b('turtle', 'Turtle', 2, 25, 'Slow and steady, with a house on its back.',
    'Tape paper shapes on the shell and round eyes on the head.', [
    ...box({ w: 3, d: 1, front: ['D-w'], back: ['R-w'], right: ['s'] }), flat(2, 1, 0), ...wedge(0, 0, 0, -1),
    ...both('trapezoid', [0, 1], [2, 1], [1.5, 1 + H], [0.5, 1 + H]), ...across([0, 1], [0.5, 1 + H], [1.5, 1 + H], [2, 1]), ...feet(0), ...feet(1),
  ]),
  b('snail', 'Snail', 2, 20, 'It is never late for bed, because it carries its bed along.',
    'Draw a big paper spiral for the shell and tape on two paper feelers.', [
    ...both('trapezoid', [-1, H], [1, H], [0.5, 0], [-0.5, 0]), ...both('trapezoid', [-1, H], [1, H], [0.5, 2 * H], [-0.5, 2 * H]),
    ...both('triangle', [0.5, 0], [1.5, 0], [1, H]), ...both('triangle', [1.5, 0], [1, H], [2, H]),
    ...across([-0.5, 0], [-1, H], [-0.5, 2 * H], [0.5, 2 * H], [1, H], [2, H], [1.5, 0]), ...plate(1, H),
  ]),
  b('big-fish', 'Big Fish', 2, 20, 'Blub, blub! Its mouth is wide open. Is it hungry?',
    'Tape on a round paper eye and paper-plate scales.', [
    ...both('trapezoid', [0, 0], [0, 2], [H, 1.5], [H, 0.5]), ...both('trapezoid', [0, 0], [0, 2], [-H, 1.5], [-H, 0.5]),
    ...both('triangle', [-H, 0.5], [-H, 1.5], [-2 * H, 1]), ...both('triangle', [-H, 1.5], [-2 * H, 1], [-2 * H, 2]), ...both('triangle', [-H, 0.5], [-2 * H, 1], [-2 * H, 0]),
    ...across([H, 0.5], [0, 0], [-H, 0.5], [-2 * H, 0], [-2 * H, 1], [-2 * H, 2], [-H, 1.5], [0, 2], [H, 1.5]),
  ], [11, 12, 13, 8, 9, 3, 2, 16, 0, 10, 1, 5, 4, 6, 14, 7, 15, 17]),
  b('penguin', 'Penguin', 2, 50, 'A round tummy, big feet, and a waddle, waddle walk.',
    'Tape white paper on the tummy and dark paper wings on the sides.', [
    ...both('trapezoid', [-1, H], [1, H], [0.5, 0], [-0.5, 0]), ...both('trapezoid', [-1, H], [1, H], [0.5, 2 * H], [-0.5, 2 * H]),
    ...across([-0.5, 0], [-1, H], [-0.5, 2 * H]), ...across([0.5, 0], [1, H], [0.5, 2 * H]),
    ...box({ x: -0.5, y: 2 * H, w: 1, d: 1, back: ['s'], left: ['w'], right: ['w'] }), flat(-0.5, 1 + 2 * H, 0),
    ...turn(wedge(1, 2 * H, 0, 1, true), -90, 0.5, 0.5).map((p) => ({ ...p, v: p.v.map(([x, y, z]): Vec3 => [x - 0.5, y, z]) })),
    tile('triangle', [-0.5, 0, 0], [-0.5, 0, 1], [-0.5 - H, 0, 0.5]), tile('triangle', [0.5, 0, 0], [0.5, 0, 1], [0.5 + H, 0, 0.5]),
  ]),
  b('mouse', 'Mouse', 1, 30, 'Squeak! Those big ears can hear cheese.',
    'Tape on a pink paper nose, paper whiskers and a paper tail.', [
    ...box({ w: 1, d: 1, front: ['s'], back: ['s'], left: ['s'] }), ...wedge(1, 0, 0, 1), ...ears(0, 0),
  ]),
  b('chick', 'Little Chick', 1, 25, 'Cheep, cheep! It just woke up, and its hair sticks up.',
    'Tape on yellow paper feathers.', [
    ...box({ w: 1, d: 1, front: ['w'], back: ['w'], left: ['s'] }), flat(0, 1, 0), ...wedge(1, 0, 0, 1), ...plate(0, 1),
  ]),
  b('whale', 'Whale', 2, 20, 'The biggest animal in the sea came to visit your room.',
    'Lay a blue blanket round it, and tape paper water drops on top.', [
    ...box({ w: 2, d: 1, front: ['D-'], back: ['R-'], right: ['s'] }), ...both('trapezoid', [0, 1], [2, 1], [1.5, 1 + H], [0.5, 1 + H]),
    ...both('triangle', [0, 0], [0, 1], [-H, 0.5]), ...both('triangle', [0, 1], [-H, 0.5], [-H, 1.5]),
    ...across([2, 1], [1.5, 1 + H], [0.5, 1 + H], [0, 1], [-H, 1.5], [-H, 0.5], [0, 0]),
  ]),
  b('ladybug', 'Ladybug', 1, 25, 'A tiny bug grew bigger than a puppy. Say hello!',
    'Tape on dark paper dots. Toys can creep in at the back.', [
    ...frustum(0, 0, 0, { skip: ['back'] }), flat(0.5, PYR4, 0.5, 'window'),
    ...[0, 1].flatMap((z) => [tile('triangle', [0, 0, z], [0, 0, z + 1], [-H, 0, z + 0.5]), tile('triangle', [2, 0, z], [2, 0, z + 1], [2 + H, 0, z + 0.5])]),
    ...[0, 1].map((x) => tile('triangle', [x, 0, 2], [x + 1, 0, 2], [x + 0.5, 0, 2 + H])),
  ]),
  b('dog', 'Sausage Dog', 3, 25, 'So long that its tail wags one minute later. Woof!',
    'Tape on a black paper nose and a paper tail.', [
    ...box({ w: 3, d: 1, front: ['..w', 'D-s'], back: ['..w', 'R-s'], left: ['s'] }), ...across([0, 1], [1, 1], [2, 1], [2, 2], [3, 2]), ...wedge(3, 1, 0, 1, true), ...ears(2, 1),
  ]),
  b('shark', 'Shark', 2, 25, 'See the fin? Quick, everybody out of the water!',
    'Tape on white paper teeth, and lay a blue blanket under it.', [
    ...box({ w: 3, d: 1, front: ['D-w'], back: ['R-w'], left: ['s'] }), ...across([0, 1], [1, 1], [2, 1], [3, 1]), ...wedge(3, 0, 0, 1), ...wedge(0, 0, 0, -1), ...plate(1, 1),
  ]),
];
