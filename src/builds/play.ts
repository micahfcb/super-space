import type { Build } from '../geom/types.ts';
import { box, hipRoof, ordered } from '../geom/lib.ts';

export const play: Build[] = [
  {
    id: 'puppet-theater', name: 'Puppet Theater', category: 'play', level: 1, view: 20,
    blurb: 'Hide behind it, hold up your puppets, and start the show!',
    tip: 'Hang two towels in the big window for curtains.',
    panels: ordered([
      ...box({ w: 2, d: 1, front: ['D-', 'R-'], left: ['s', 's'], right: ['s', 's'] }), ...hipRoof(0, 2, 0, 2),
    ]),
  },
];
