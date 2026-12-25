import type { Build } from '../geom/types.ts';
import { box, gable, hipRoof, ordered } from '../geom/lib.ts';

export const homes: Build[] = [
  {
    id: 'big-playhouse', name: 'Big Playhouse', category: 'homes', level: 3, view: 25,
    blurb: 'A real front door, two windows, and room for best friends.',
    tip: 'Put a cushion inside and ask your visitors to knock.',
    panels: ordered([
      ...box({ w: 3, d: 1, front: ['|ww', 'Dss'], back: ['ss|', 'ssR'], left: ['s', 's'], right: ['s', 's'] }),
      ...hipRoof(0, 2, 0, 3),
    ]),
  },
  {
    id: 'dog-house', name: 'Dog House', category: 'homes', level: 1, view: 30,
    blurb: 'Woof! A cosy house for a puppy, a teddy, or you.',
    tip: 'Write a name on paper and tape it over the opening.',
    panels: ordered([
      ...box({ w: 1, d: 1, back: ['s'], left: ['s'], right: ['s'] }),
      ...gable(0, 1, 0, { left: ['square'], right: ['square'], front: true, back: true }),
    ]),
  },
];
