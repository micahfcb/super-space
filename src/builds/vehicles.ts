import type { Build } from '../geom/types.ts';
import { box, flat, ordered, tile, TRI_H } from '../geom/lib.ts';

const cab = (z: number) => tile('trapezoid', [1, 1, z], [3, 1, z], [2.5, 1 + TRI_H, z], [1.5, 1 + TRI_H, z]);

export const vehicles: Build[] = [
  {
    id: 'road-trip-car', name: 'Road Trip Car', category: 'vehicles', level: 2, view: 32,
    blurb: 'Beep beep! Where shall we drive today?',
    tip: 'Tape on 4 paper-plate wheels and 2 yellow paper lights.',
    panels: ordered([
      ...box({ w: 4, d: 1, front: ['sD-s'], back: ['sR-s'], left: ['s'], right: ['s'] }),
      flat(0, 1, 0), flat(3, 1, 0),
      cab(0), cab(1),
      tile('window', [1, 1, 0], [1, 1, 1], [1.5, 1 + TRI_H, 1], [1.5, 1 + TRI_H, 0]),
      tile('window', [3, 1, 0], [3, 1, 1], [2.5, 1 + TRI_H, 1], [2.5, 1 + TRI_H, 0]),
      flat(1.5, 1 + TRI_H, 0),
    ]),
  },
];
