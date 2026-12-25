import type { Build, Panel, Vec3 } from '../geom/types.ts';
import { box, cell, cupola4, flat, frustum, ngon, ordered, pyramid, ring, tile, wall, PYR4, TRI_H as H } from '../geom/lib.ts';
import { unit } from '../geom/analyze.ts';

const tri = ngon(3), five = ngon(5);
const RIGHT = five[0][2]; // the flat side of the 5-sided pod is this far from its middle

/** A big flat foot on the floor in front of the leg that starts at x. */
const foot = (x: number) => tile('trapezoid', [x, 0, 1], [x + 1, 0, 1], [x + 1.5, 0, 1 + H], [x - 0.5, 0, 1 + H]);

/** `ordered`, then a hand-picked order (indexes into the ordered list) with fewer "hold it" steps. Redo the list if the tiles change. */
const steadier = (panels: Panel[], order: number[]): Panel[] => { const o = ordered(panels); return order.map((i) => o[i]); };

export const space2: Build[] = [
  {
    id: 'mini-rocket', name: 'Mini Rocket', category: 'space', level: 1, view: 25,
    blurb: 'Small rocket, big adventure. Who is flying today?',
    tip: 'Put red and yellow paper around the bottom for pretend flames.',
    panels: ordered([
      ...ring(tri, ['D', 'R', 'ss']), ...pyramid(ngon(3, 0, 2)),
      ...tri.flatMap((p) => wall(p, unit([p[0], 0, p[2]] as Vec3), ['s'])),
    ]),
  },
  {
    id: 'satellite', name: 'Super Satellite', category: 'space', level: 1, view: 30,
    blurb: 'Beep, beep! It sends messages from space to your sofa.',
    tip: 'Cover the two long wings with foil or blue paper.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['w'], back: ['s'], left: ['s'], right: ['s'] }), ...frustum(0, 1, 0, { flare: true }),
      ...wall([1, 0, 0], 'x', ['R-']), ...wall([-2, 0, 0], 'x', ['D-']),
    ]),
  },
  {
    id: 'moon-lander', name: 'Moon Lander', category: 'space', level: 2, view: 25,
    blurb: 'Four strong legs for a soft landing on the moon.',
    tip: 'Lay a white sheet under it for the moon, and add paper craters.',
    panels: ordered([
      ...cupola4(0, 0, 0, { skip: [1, 3, 5, 7] }),
      ...box({ x: -0.5, y: PYR4, z: -0.5, w: 1, d: 1, front: ['w'], back: ['s'], left: ['s'], right: ['w'] }),
      ...pyramid(cell(-0.5, PYR4 + 1, -0.5)),
    ]),
  },
  {
    id: 'space-robot', name: 'Space Robot', category: 'space', level: 3, view: 22,
    blurb: 'Beep boop! Crawl between its legs and drive the robot.',
    tip: 'Tape on paper buttons, and look out through its windows.',
    panels: steadier([
      ...box({ w: 3, d: 1, front: ['|w|', 'D.R'], back: ['sss', '...'], left: ['s', 's'], right: ['s', 's'] }),
      ...box({ x: 1, y: 2, w: 1, d: 1, front: ['w'], back: ['s'], right: ['s'] }), flat(1, 3, 0),
      foot(0), foot(2),
    ], [0, 1, 2, 11, 8, 9, 3, 7, 4, 5, 12, 13, 14, 15, 6, 10]),
  },
  {
    id: 'moon-base', name: 'Moon Base', category: 'space', level: 3, view: 40,
    blurb: 'A cosy pod, a tunnel, and a giant dish to call home.',
    tip: 'Lay a white sheet around it for moon dust.',
    panels: ordered([
      ...ring(five, ['', 's', 's', 's', 'w']), ...pyramid(ngon(5, 0, 1)),
      ...box({ x: -0.5, z: RIGHT, w: 1, d: 3, left: ['R-s'], right: ['D-w'] }),
      flat(-0.5, 1, RIGHT), flat(-0.5, 1, RIGHT + 1), flat(-0.5, 1, RIGHT + 2),
      ...frustum(-0.5, 1, RIGHT + 2, { flare: true }),
    ]),
  },
];
