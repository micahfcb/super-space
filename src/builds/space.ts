import type { Build, Vec3 } from '../geom/types.ts';
import { box, cell, ngon, ordered, pyramid, ring, tile, turn, wall } from '../geom/lib.ts';

const S = Math.SQRT1_2, H = Math.sqrt(3) / 2;
const flame = tile('trapezoid', [0, 0, 1], [1, 0, 1], [1.5, 0, 1 + H], [-0.5, 0, 1 + H]);
const fins: [Vec3, Vec3][] = [[[1, 0, 1], [S, 0, S]], [[0, 0, 1], [-S, 0, S]], [[1, 0, 0], [S, 0, -S]], [[0, 0, 0], [-S, 0, -S]]];

export const space: Build[] = [
  {
    id: 'moon-rocket', name: 'Moon Rocket', category: 'space', level: 3, view: 22,
    blurb: 'Over 6 feet tall! Step inside and count down: 3, 2, 1, blast off!',
    tip: 'Red and yellow paper on the flat tiles makes flames.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['w', '|', 'D'], back: ['s', '|', 'R'], left: ['s', 's', 's'], right: ['w', 's', 's'] }),
      ...fins.flatMap(([o, dir]) => wall(o, dir, ['s'])),
      ...[0, 90, 180, 270].flatMap((d) => turn([flame], d, 0.5, 0.5)),
      ...pyramid(cell(0, 3, 0)),
    ]),
  },
  {
    id: 'space-capsule', name: 'Space Capsule', category: 'space', level: 2, view: 20,
    blurb: 'Climb in, close your eyes, and splash down in the sea.',
    tip: 'Draw buttons and dials on paper for the inside.',
    panels: ordered([...ring(ngon(5), ['D', 'sw', 'R', 'ss', 'sw']), ...pyramid(ngon(5, 0, 2))]),
  },
];
