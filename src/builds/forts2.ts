import type { Build } from '../geom/types.ts';
import { box, cell, flat, frustum, ngon, ordered, pyramid, ring, tile, wall, TRI_H } from '../geom/lib.ts';

const hex = ngon(6, 0, 2, 0);

export const forts2: Build[] = [
  {
    id: 'royal-castle', name: 'Royal Castle', category: 'forts', level: 3, view: 25,
    blurb: 'It takes every single tile in the box. Bow to the king or queen!',
    tip: 'Make a paper flag for the top, and paper crowns for everyone.',
    panels: ordered([
      ...box({ w: 3, d: 1, front: ['.|.', 'sDs'], back: ['.|.', 'sRs'], left: ['s'], right: ['s'] }),
      ...box({ x: 1, y: 1, w: 1, d: 1, left: ['s', 's'], right: ['s', 's'], front: ['w', '.'], back: ['w', '.'] }),
      ...pyramid(cell(0, 1, 0), [1]), ...pyramid(cell(2, 1, 0), [3]),
      ...frustum(1, 3, 0, { flare: true }),
    ]),
  },
  {
    id: 'castle-keep', name: 'Chess Castle Tower', category: 'forts', level: 1, view: 28,
    blurb: 'A giant chess piece you can stand inside. Your move!',
    tip: 'Cut paper into square teeth and tape them round the top.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['|', 'D'], back: ['|', 'R'], left: ['s', 's'], right: ['s', 's'] }),
      ...frustum(0, 2, 0, { flare: true }),
    ]),
  },
  {
    id: 'wizard-tower', name: 'Wizard Tower', category: 'forts', level: 3, view: 25,
    blurb: 'Magic lessons are upstairs. The potion shop is next door!',
    tip: 'Tape paper stars and moons on the walls.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['w', '|', 'D'], back: ['w', '|', 'R'], left: ['s', 's', 's'], right: ['s', 's', '.'] }),
      ...box({ x: 1, w: 1, d: 1, front: ['s'], right: ['s'], back: ['s'] }),
      ...pyramid(cell(0, 3, 0), [2]), ...pyramid(cell(1, 1, 0), [3]),
    ]),
  },
  {
    id: 'courtyard-castle', name: 'Courtyard Castle', category: 'forts', level: 3, view: 32,
    blurb: 'Cross the drawbridge, then guard the yard from the tall tower.',
    tip: 'Lay a blue blanket in front for the moat.',
    panels: ordered([
      ...box({ w: 2, d: 2, front: ['s.'], back: ['w.', 's.', 'ss'], left: ['s.', 's.', 'R-'], right: ['D-'] }),
      ...wall([1, 1, 0], 'z', ['s', 's']), ...wall([0, 1, 1], 'x', ['w', 's']),
      ...pyramid(cell(0, 3, 0)),
      tile('trapezoid', [1, 0, 2], [2, 0, 2], [2.5, 0, 2 + TRI_H], [0.5, 0, 2 + TRI_H]),
    ]),
  },
  {
    id: 'hexagon-hideout', name: 'Honeycomb Hideout', category: 'forts', level: 2, view: 30,
    blurb: 'Six sides, one door, and room for a whole swarm of busy bees.',
    tip: 'Cut out paper bees and tape them by the windows.',
    panels: ordered([
      ...ring(ngon(6), ['D', 'sw', 'ss', 'R', 'ss', 'sw']),
      tile('trapezoid', hex[0], hex[1], hex[2], hex[5]), tile('trapezoid', hex[2], hex[3], hex[4], hex[5]),
    ]),
  },
  {
    id: 'secret-tunnel', name: 'Secret Tunnel', category: 'forts', level: 2, view: 35,
    blurb: 'Crawl in here, turn the corner, and pop out over there!',
    tip: 'Put a soft blanket on the floor for your knees.',
    panels: ordered([
      ...box({ w: 3, d: 1, back: ['R-s'], left: ['s'], front: ['.D-'] }),
      ...box({ z: 1, w: 1, d: 2, left: ['ss'], right: ['ss'] }),
      flat(1, 1, 0), flat(2, 1, 0), flat(0, 1, 1, 'window'), flat(0, 1, 2),
      ...pyramid(cell(0, 1, 0)),
    ]),
  },
  {
    id: 'snowball-fort', name: 'Snowball Fort', category: 'forts', level: 1, view: 20,
    blurb: 'Duck down, peek out, and throw! Sock snowballs count too.',
    tip: 'Roll up soft socks for snowballs. No snow needed!',
    panels: ordered([
      ...wall([0, 0, 0], 'x', ['ww', 'R-']),
      ...wall([0, 0, 0], [-0.5, 0, -TRI_H], ['s', 's']), ...wall([2, 0, 0], [0.5, 0, -TRI_H], ['s', 's']),
    ]),
  },
];
