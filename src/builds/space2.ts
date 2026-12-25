import type { Build, Panel, Vec3 } from '../geom/types.ts';
import { box, flat, frustum, gable, ngon, ordered, pyramid, ring, tile, turn, wall, TRI_H as H } from '../geom/lib.ts';
import { unit } from '../geom/analyze.ts';

const tri = ngon(3), five = ngon(5);
const RIGHT = five[0][2]; // the flat side of the 5-sided pod is this far from its middle

/** A big flat foot on the floor in front of the leg that starts at x. */
const foot = (x: number) => tile('trapezoid', [x, 0, 1], [x + 1, 0, 1], [x + 1.5, 0, 1 + H], [x - 0.5, 0, 1 + H]);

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
    id: 'satellite', name: 'Super Satellite', category: 'space', level: 2, view: 30,
    blurb: 'Beep, beep! It sends messages from space to your sofa.',
    tip: 'Build it on a rug, so the wings do not slide.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['w'], back: ['s'], left: ['s'], right: ['s'] }), ...frustum(0, 1, 0, { flare: true }),
      ...wall([1, 0, 0], 'x', ['R-']), ...wall([-2, 0, 0], 'x', ['D-']),
      flat(2, 0, 0), flat(-2, 0, 0), // a foot at each wing tip: without them the long wings fall over
    ]),
  },
  {
    id: 'space-robot', name: 'Space Robot', category: 'space', level: 3, view: 22,
    blurb: 'Beep boop! Crawl between its legs and drive the robot.',
    tip: 'Tape on paper buttons, and look out through its windows.',
    panels: ordered([
      ...box({ w: 3, d: 1, front: ['|w|', 'D.R'], back: ['sss', 's.s'], left: ['s', 's'], right: ['s', 's'] }),
      // The head is a visor: a box head has one tile too many, and then the legs have no backs to stand on.
      ...turn(gable(1, 2, 0, { left: ['square'], right: ['window'], front: true, back: true }), -90, 1.5, 0.5),
      foot(0), foot(2),
    ]),
  },
  {
    id: 'moon-base', name: 'Moon Base', category: 'space', level: 3, view: 40,
    blurb: 'A cosy pod, a tunnel, and a giant dish to call home.',
    tip: 'Lay a white sheet around it for moon dust.',
    panels: ordered([
      ...ring(five, ['', 's', 's', 's', 'w']), ...pyramid(ngon(5, 0, 1)),
      ...box({ x: -0.5, z: RIGHT, w: 1, d: 3, front: ['w'], left: ['R-s'], right: ['.D-'] }), // the way in is next to the pod
      flat(-0.5, 1, RIGHT), flat(-0.5, 1, RIGHT + 1), flat(-0.5, 1, RIGHT + 2),
      ...frustum(-0.5, 1, RIGHT + 2, { flare: true }),
    ]),
  },
];
