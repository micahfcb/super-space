import type { Build, Shape, Vec3 } from '../geom/types.ts';
import { box, cell, flat, frustum, ordered, pyramid, ring, tile, wall, PYR4, TRI_H } from '../geom/lib.ts';

const H = TRI_H;
/** A tile that lies on the floor: u runs right, v counts rows of 0.866 away from the viewer. */
const draw = (shape: Shape, ...p: [number, number][]) => tile(shape, ...p.map(([u, v]): Vec3 => [u, 0, -v * H]));
/** One side of a floor tent, `w` wide, from the floor at z to the ridge at z = 0.5. */
const slope = (shape: Shape, x: number, w: number, z: number) => tile(shape, [x, 0, z], [x + w, 0, z], [x + w, H, 0.5], [x, H, 0.5]);
/** Two leaning trapezoids, 2 deep at the floor from (x, z) and 1 deep at the top. The triangle at the back keeps the feet from sliding apart. */
const peak = (x: number, z: number) => [
  ...[0, 1].map((k) => tile('trapezoid', [x + k, 0, z], [x + k, 0, z + 2], [x + 0.5, PYR4, z + 1.5], [x + 0.5, PYR4, z + 0.5])),
  tile('triangle', [x, 0, z], [x + 1, 0, z], [x + 0.5, PYR4, z + 0.5]),
];
/** The corners of a 3-sided tower at height y. Side 0 faces the gate at x, side 1 is the front, side 2 the back. `d` points away from the gate. */
const post = (x: number, y: number, d: 1 | -1): Vec3[] => [[x, y, 0], [x, y, 1], [x + d * H, y, 0.5]];
/** A frog eye on a lid: a tent with a window in front and both ends closed. */
const eye = (x: number) => [
  flat(x, 1, 0), ...[0, 1].map((k) => tile(k ? 'window' : 'square', [x, 1, k], [x + 1, 1, k], [x + 1, 1 + H, 0.5], [x, 1 + H, 0.5])),
  ...[x, x + 1].map((k) => tile('triangle', [k, 1, 0], [k, 1, 1], [k, 1 + H, 0.5])),
];

export const games2: Build[] = [
  {
    id: 'sock-toss', name: 'Sock Toss', category: 'games', level: 1, view: 22,
    blurb: 'Two holes, one pile of socks. Who has the best aim?',
    tip: 'Roll 5 socks each. The long hole is 1 point, the small hole is 3.',
    panels: ordered([
      slope('door', 0, 2, 1), slope('window', 2, 1, 1), slope('rectangle', 0, 2, 0), slope('square', 2, 1, 0),
      ...[0, 3].map((x) => tile('triangle', [x, 0, 0], [x, 0, 1], [x, H, 0.5])),
    ]),
  },
  {
    id: 'pop-up-moles', name: 'Pop-Up Moles', category: 'games', level: 1, view: 20,
    blurb: 'Up pops a mole! Which hole will it pick next?',
    tip: 'Hide behind and pop up a sock puppet. Tap it with a rolled sock for 1 point.',
    panels: ordered([
      ...box({ w: 4, d: 1, front: ['sR-s'], left: ['s'], right: ['s'] }),
      flat(0, 1, 0, 'window'), flat(1, 1, 0, 'door'), flat(3, 1, 0, 'window'),
    ]),
  },
  {
    id: 'balloon-tennis', name: 'Balloon Tennis', category: 'games', level: 1, view: 28,
    blurb: 'Kneel down, tap the balloon, and keep it off your side!',
    tip: 'Use paper plates as bats. If the balloon lands on your side, they get a point.',
    panels: ordered([
      ...wall([0, 0, 0], 'x', ['wD-w']),
      ...[[0, 0], [3, -1]].flatMap(([x, z]) => [...box({ x, z, w: 1, d: 1, left: ['s'], right: ['s'] }), flat(x, 1, z)]),
    ]),
  },
  {
    id: 'tic-tac-toe', name: 'Giant Tic-Tac-Toe', category: 'games', level: 1, view: 0,
    blurb: 'Three in a row wins, on a board as big as a rug!',
    tip: 'One player has socks, one has paper plates. Three in a row wins.',
    panels: ordered([0, 1, 2].flatMap((x) => [0, 1, 2].map((z) => flat(x, 0, z)))),
  },
  {
    id: 'slide-and-score', name: 'Slide and Score', category: 'games', level: 1, view: 0,
    blurb: 'Slide it, stop it, score it! Can you land on the tip?',
    tip: 'Slide a folded sock. The tip is 10 points, and each row nearer you is less.',
    panels: ordered([
      draw('triangle', [-0.5, 3], [0.5, 3], [0, 4]),
      draw('trapezoid', [-1, 2], [1, 2], [0.5, 3], [-0.5, 3]),
      draw('triangle', [-1.5, 1], [-0.5, 1], [-1, 2]), draw('trapezoid', [-1, 2], [1, 2], [0.5, 1], [-0.5, 1]), draw('triangle', [1.5, 1], [0.5, 1], [1, 2]),
      draw('trapezoid', [-2, 0], [0, 0], [-0.5, 1], [-1.5, 1]), draw('trapezoid', [2, 0], [0, 0], [0.5, 1], [1.5, 1]), draw('triangle', [-0.5, 1], [0.5, 1], [0, 0]),
    ]),
  },
  {
    id: 'sock-bowling', name: 'Bowling Lane', category: 'games', level: 1, view: 28,
    blurb: 'Roll it straight down the lane. Crash! Strike!',
    tip: 'Stand 6 paper cups in the open end. Roll a soft ball. One point per cup.',
    panels: ordered([
      ...box({ w: 1, d: 4, back: ['s'], left: ['ssR-'], right: ['D-ss'] }), flat(0, 1, 1), flat(0, 1, 3), ...wall([1, 0, 2], 'x', ['s']),
    ]),
  },
  {
    id: 'basketball-hoop', name: 'Basketball Hoop', category: 'games', level: 2, view: 58,
    blurb: 'The ball really drops through! Swish, and two more points.',
    tip: 'Use a soft ball or rolled socks. Take one step back after each basket.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['w', 's', 's'], back: ['s', '|', 'R'], left: ['s', '|', 'D'], right: ['s', 's', 's'] }),
      ...wall([0, 1, 1], [0.5, 0, H], ['s']), ...wall([1, 1, 1], [-0.5, 0, H], ['s']),
    ]),
  },
  {
    id: 'limbo-gate', name: 'Limbo Gate', category: 'games', level: 2, view: 24,
    blurb: 'How low can you go? Bend back and wiggle under!',
    tip: 'Bend back and walk under to music. If you touch the gate, you are out.',
    panels: ordered([
      ...ring(post(1, 0, -1), ['sw', 'D', 'ss']), ...ring(post(3, 0, 1), ['sw', '.s', 'ss']), flat(1, 2, 0, 'rectangle'),
      ...pyramid(post(1, 2, -1)), ...pyramid(post(3, 2, 1)),
    ]),
  },
  {
    id: 'ball-machine', name: 'Ball Machine', category: 'games', level: 2, view: 30,
    blurb: 'Drop a ball in the top and watch it land in the tray!',
    tip: 'Toss 5 rolled socks at the big funnel. One point for each that lands in the tray.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['w', '.'], back: ['|', 'R'], left: ['s', 's'], right: ['|', 'D'] }),
      ...frustum(0, 2, 0, { flare: true }), flat(0, 1, 1, 'window'),
      ...wall([0, 0, 1], 'z', ['ss']), ...wall([1, 0, 1], 'z', ['ss']), ...wall([0, 0, 3], 'x', ['s']),
    ]),
  },
  {
    id: 'giant-maze', name: 'Giant Maze', category: 'games', level: 2, view: 24,
    blurb: 'Left or right? One way is a dead end!',
    tip: 'Crawl in and push a balloon ahead of you. If it flies out, start again.',
    panels: ordered([
      ...box({ w: 3, d: 3, back: ['R-.'], front: ['.ss'], left: ['sD-'], right: ['sws'] }),
      ...wall([1, 0, 2], 'z', ['s']), ...wall([2, 0, 0], 'z', ['w']), ...wall([2, 0, 2], 'x', ['s']),
      flat(0, 1, 2), flat(2, 1, 0), flat(2, 1, 2),
      tile('triangle', [0, 0, 3], [1, 0, 3], [0.5, 0, 3 + H]), tile('triangle', [2, 0, 0], [3, 0, 0], [2.5, 0, -H]),
    ]),
  },
  {
    id: 'hungry-frog', name: 'Feed the Frog', category: 'games', level: 2, view: 18,
    blurb: 'Ribbit! This frog eats socks, and it is very, very hungry.',
    tip: 'Toss rolled socks into the wide mouth. First to feed it 5 flies wins.',
    panels: ordered([
      ...box({ w: 4, d: 1, front: ['sD-s'], left: ['s'], right: ['s'] }), flat(1, 1, 0, 'rectangle'), ...eye(0), ...eye(3),
      ...[0, 3].map((x) => tile('trapezoid', [x, 0, 1], [x + 1, 0, 1], [x + 1.5, 0, 1 + H], [x - 0.5, 0, 1 + H])),
    ]),
  },
  {
    id: 'mini-golf', name: 'Mini Golf', category: 'games', level: 3, view: 28,
    blurb: 'Under the tower, round the corner, and into the hole!',
    tip: 'Putt a soft ball with a paper tube. The fewest taps to the hole wins.',
    panels: ordered([
      ...box({ w: 3, d: 3, back: ['R-s'], left: ['ss.'] }), ...wall([1, 0, 1], 'z', ['s']), ...wall([1, 0, 1], 'x', ['D-']), ...wall([3, 0, 0], 'z', ['s']),
      ...box({ y: 1, z: 1, w: 1, d: 1, front: ['w'], back: ['s'], left: ['s'], right: ['s'] }), ...pyramid(cell(0, 2, 1)), flat(0, 1, 1),
      flat(2, 0, 0, 'window'), ...[2, 2 + 2 * H].map((z) => tile('trapezoid', [0, 0, z], [1, 0, z], [1.5, 0, 2 + H], [-0.5, 0, 2 + H])),
    ]),
  },
  {
    id: 'obstacle-course', name: 'Obstacle Course', category: 'games', level: 3, view: 28,
    blurb: 'Crawl in, stand up, and zigzag round the two peaks!',
    tip: 'Count out loud for each person. The lowest number wins.',
    panels: ordered([
      ...wall([0, 0, 0], 'x', ['sss']), ...wall([0, 0, 1], 'x', ['R-s']), ...[0, 1, 2].map((x) => flat(x, 1, 0)),
      ...box({ x: 3, w: 1, d: 1, front: ['w', 's'], back: ['w', 's'], left: ['s', '.'], right: ['|', 'D'] }), ...pyramid(cell(3, 2, 0)),
      ...peak(5, -0.5), ...peak(6.5, 0.5),
    ]),
  },
];
