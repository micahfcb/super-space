import type { Build } from '../geom/types.ts';
import { box, cell, frustum, ordered, pyramid, tile, PYR4 } from '../geom/lib.ts';

export const forts: Build[] = [
  {
    id: 'twin-tower-castle', name: 'Twin Tower Castle', category: 'forts', level: 3, view: 28,
    blurb: 'Two pointy towers, one big gate. Who goes there?',
    tip: 'Hang a blanket behind the gate and make paper flags for the towers.',
    panels: ordered([
      ...box({ w: 3, d: 1, front: ['w|w', 'sDs'], back: ['sss', 'R-s'], left: ['s', 's'], right: ['s', 's'] }),
      ...pyramid(cell(0, 2, 0), [1]), ...pyramid(cell(2, 2, 0), [3]),
      tile('trapezoid', [1, 0, 1], [2, 0, 1], [2.5, 0, 1 + Math.sqrt(3) / 2], [0.5, 0, 1 + Math.sqrt(3) / 2]), // the drawbridge
    ]),
  },
  {
    id: 'secret-pyramid', name: 'Secret Pyramid', category: 'forts', level: 1, view: 30,
    blurb: 'Crawl in through the front. Is there treasure inside?',
    tip: 'Hide a toy treasure inside and draw a map to it.',
    panels: ordered([...frustum(0, 0, 0, { skip: ['front'] }), ...pyramid(cell(0.5, PYR4, 0.5))]),
  },
];
