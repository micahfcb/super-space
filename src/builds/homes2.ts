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
      ...[0, 1].flatMap((z) => [0, 1].map((k) => tile('square', ...[z, z + 1].flatMap((q) =>
        [[k / 2, k * H, q], [(k + 1) / 2, (k + 1) * H, q]] as [number, number, number][])))),
      ...(['rectangle', 'door'] as const).map((s, z) => tile(s, [2, 0, z], [2, 0, z + 1], [1, 2 * H, z + 1], [1, 2 * H, z])),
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
      ...frustum(0, 0, 0, { skip: ['front'] }),
      ...box({ x: 0.5, y: PYR4, z: 0.5, w: 1, d: 1, front: ['w', 's'], right: ['w', 's'], back: ['|', 'R'], left: ['s', 's'] }),
      ...pyramid(cell(0.5, PYR4 + 2, 0.5)),
    ]),
  },
  {
    id: 'lemonade-stand', name: 'Lemonade Stand', category: 'homes', level: 2, view: 28,
    blurb: 'Ice cold lemonade! One hug per cup, please.',
    tip: 'Make a paper sign and set out plastic cups.',
    panels: ordered([
      ...box({ w: 2, d: 1, front: ['R-'], left: ['s', 's'], right: ['s', 's'], back: ['|s', 'Ds'] }),
      flat(0, 2, 0), flat(1, 2, 0),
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
