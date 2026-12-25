import type { Build } from '../geom/types.ts';
import { box, cell, cupola4, flat, frustum, gable, ngon, ordered, pyramid, ring, tile, wall, PYR4, TRI_H } from '../geom/lib.ts';

const RIM = ngon(8)[0][2];
const H = TRI_H;

export const homes2: Build[] = [
  {
    id: 'polar-igloo', name: 'Polar Igloo', category: 'homes', level: 3, view: 32,
    blurb: 'Brrr! Crawl through the tunnel and warm up with the penguins.',
    tip: 'Cover it with a white sheet and leave the way in open.',
    panels: ordered([
      ...ring(ngon(8), ['', 'w', 's', 's', '', 's', 's', 's']),
      ...cupola4(0, 1, 0, { lid: 'window' }),
      ...wall([-0.5, 0, RIM], 'z', ['R-']), ...wall([0.5, 0, RIM], 'z', ['D-']),
      flat(-0.5, 1, RIM),
    ]),
  },
  {
    id: 'camping-tent', name: 'Camping Tent', category: 'homes', level: 1, view: 30,
    blurb: 'Room for two sleeping bags and one very big bear story.',
    tip: 'Bring pillows and a torch for shadow animals.',
    panels: ordered([
      // Long tiles face each other at the front, squares at the back: each long tile holds a side together.
      ...[0, 2].flatMap((x) => [0, 1].map((k) => tile('square', ...[0, 1].flatMap((z) =>
        [[x + (1 - x) * k / 2, k * H, z], [x + (1 - x) * (k + 1) / 2, (k + 1) * H, z]] as [number, number, number][])))),
      ...(['rectangle', 'door'] as const).map((s, i) => tile(s, [2 * i, 0, 1], [2 * i, 0, 2], [1, 2 * H, 2], [1, 2 * H, 1])),
      tile('trapezoid', [0, 0, 0], [2, 0, 0], [1.5, H, 0], [0.5, H, 0]),
      ...[0, 2].map((z) => tile('triangle', [0.5, H, z], [1.5, H, z], [1, 2 * H, z])),
    ]),
  },
  {
    id: 'big-barn', name: 'Big Barn', category: 'homes', level: 2, view: 28,
    blurb: 'Moo, oink, cluck! All the toy animals are ready for bed.',
    tip: 'Hang a red blanket over half the front for a barn door.',
    panels: ordered([
      ...box({ w: 2, d: 2, back: ['R-'], left: ['ss'], right: ['ss'] }),
      ...[0, 1].flatMap((z) => [
        tile(z ? 'window' : 'square', [0, 1, z], [0, 1, z + 1], [0.5, 1 + H, z + 1], [0.5, 1 + H, z]),
        tile(z ? 'window' : 'square', [2, 1, z], [2, 1, z + 1], [1.5, 1 + H, z + 1], [1.5, 1 + H, z]),
      ]),
      flat(0.5, 1 + H, 0), flat(0.5, 1 + H, 1),
      ...[0, 2].map((z) => tile('trapezoid', [0, 1, z], [2, 1, z], [1.5, 1 + H, z], [0.5, 1 + H, z])),
    ]),
  },
  {
    id: 'lighthouse', name: 'Lighthouse', category: 'homes', level: 2, view: 28,
    blurb: 'Blink, blink! Help the little boats find their way home.',
    tip: 'Tape on red paper stripes and shine a torch out of a window.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['w', '|', 'D'], back: ['s', '|', 'R'], left: ['s', 's', 's'], right: ['w', 's', 's'] }),
      ...frustum(0, 2, 0, { flare: true }), ...pyramid(cell(0, 3, 0)),
    ]),
  },
  {
    id: 'lemonade-stand', name: 'Lemonade Stand', category: 'homes', level: 2, view: 28,
    blurb: 'Ice cold lemonade! One hug per cup, please.',
    tip: 'Make a paper sign and set out plastic cups.',
    panels: ordered([
      ...box({ w: 2, d: 1, front: ['ss'], left: ['s', 's'], right: ['s', 's'], back: ['|s', 'Ds'] }),
      flat(0, 2, 0, 'rectangle'), // one long lid keeps the roof from swaying
      ...[0, 2].map((x) => tile('triangle', [x, 1, 1], [x, 2, 1], [x, 1.5, 1 + H])),
      ...[0, 1].map((x) => tile('square', [x, 2, 1], [x + 1, 2, 1], [x + 1, 1.5, 1 + H], [x, 1.5, 1 + H])),
    ]),
  },
  {
    id: 'storybook-cottage', name: 'Storybook Cottage', category: 'homes', level: 3, view: 30,
    blurb: 'Once upon a time, a little cottage popped up in your room.',
    tip: 'Tape paper flowers under the windows and put a mat by the door.',
    panels: ordered([
      ...box({ w: 2, d: 2, front: ['|w', 'Ds'], back: ['s|', 'sR'], left: ['ss', 'ss'], right: ['sw', 'ss'] }),
      ...frustum(0, 2, 0), ...pyramid(cell(0.5, 2 + PYR4, 0.5)),
    ]),
  },
  {
    id: 'gingerbread-house', name: 'Gingerbread House', category: 'homes', level: 2, view: 32,
    blurb: 'It smells of cookies. Please do not nibble the walls!',
    tip: 'Tape on paper sweets, buttons and white paper icing.',
    panels: ordered([
      ...box({ w: 1, d: 2, front: ['|', 'D'], back: ['|', 'R'], left: ['ss', 'ss'], right: ['sw', 'ss'] }),
      ...gable(0, 2, 0, { left: ['square', 'square'], right: ['square', 'window'], front: true, back: true }),
    ]),
  },
];
