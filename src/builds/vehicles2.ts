import type { Build, Panel, Shape } from '../geom/types.ts';
import { box, cell, flat, frustum, gable, ordered, pyramid, tile, wedge, TRI_H as H } from '../geom/lib.ts';

/** A trapezoid upright in the side plane z, bottom left at (x, y). `up` puts the long side on top: x is then the long side's left end. */
const side = (x: number, y: number, z: number, up = false): Panel => (up
  ? tile('trapezoid', [x, y + H, z], [x + 2, y + H, z], [x + 1.5, y, z], [x + 0.5, y, z])
  : tile('trapezoid', [x, y, z], [x + 2, y, z], [x + 1.5, y + H, z], [x + 0.5, y + H, z]));
/** A tile across the build that leans from (x0, y0) to (x1, y1), 1 wide. */
const lean = (x0: number, y0: number, x1: number, y1: number, shape: Shape = 'square'): Panel =>
  tile(shape, [x0, y0, 0], [x0, y0, 1], [x1, y1, 1], [x1, y1, 0]);
const both = (f: (z: number) => Panel[]): Panel[] => [...f(0), ...f(1)];

/** `ordered`, then a hand-picked order (indexes into the ordered list) with fewer "hold it" steps. Redo the list if the tiles change. */
const steadier = (panels: Panel[], order: number[]): Panel[] => { const o = ordered(panels); return order.map((i) => o[i]); };

export const vehicles2: Build[] = [
  {
    id: 'row-boat', name: 'Little Row Boat', category: 'vehicles', level: 1, view: 25,
    blurb: 'Row, row, row your boat, with teddy as the captain!',
    tip: 'Lay a blue blanket under it, and use paper-towel tubes for oars.',
    panels: ordered([flat(0.5, 0, 0), ...both((z) => [side(0, 0, z, true)]), lean(0.5, 0, 0, H), lean(1.5, 0, 2, H)]),
  },
  {
    id: 'pickup-truck', name: 'Pickup Truck', category: 'vehicles', level: 1, view: 32,
    blurb: 'Load up the teddies. This truck delivers hugs!',
    tip: 'Tape on 4 paper-plate wheels and fill the back with soft toys.',
    panels: ordered([
      ...box({ w: 3, d: 1, front: ['D-s'], back: ['R-s'], right: ['s'] }), flat(2, 1, 0),
      ...gable(1, 1, 0, { left: ['window'], right: ['window'], front: true, back: true }),
    ]),
  },
  {
    id: 'sailboat', name: 'Sailboat', category: 'vehicles', level: 2, view: 20,
    blurb: 'Catch the wind and sail all the way to the sofa.',
    tip: 'Lay a blue blanket under it for the sea.',
    panels: ordered([
      flat(0.5, 0, 0), ...both((z) => [side(0, 0, z, true)]), lean(0.5, 0, 0, H), lean(1.5, 0, 2, H),
      ...both((z) => [side(0, H, z), tile('triangle', [0.5, 2 * H, z], [1.5, 2 * H, z], [1, 3 * H, z])]),
      lean(0, H, 1, 3 * H, 'rectangle'), lean(2, H, 1, 3 * H, 'door'),
    ]),
  },
  {
    id: 'race-car', name: 'Speedy Race Car', category: 'vehicles', level: 2, view: 28,
    blurb: 'Low, pointy, and super fast. Ready, steady, zoom!',
    tip: 'Tape on 4 paper-plate wheels and a big paper number.',
    panels: ordered([
      ...both((z) => [side(0, 0, z), side(2, 0, z), tile('triangle', [1.5, H, z], [2.5, H, z], [2, 0, z])]),
      lean(0, 0, 0.5, H), lean(4, 0, 3.5, H), flat(1.5, H, 0, 'rectangle'),
      ...gable(0.5, H, 0, { left: ['square'], right: ['window'], front: true, back: true }),
    ]),
  },
  {
    id: 'dump-truck', name: 'Dump Truck', category: 'vehicles', level: 2, view: 28,
    blurb: 'Fill the big bin with pillows, then tip them all out!',
    tip: 'Tape on paper-plate wheels and load the bin with socks.',
    panels: ordered([
      ...box({ w: 3, d: 1, front: ['..w', 'D-s'], back: ['..w', 'R-s'], left: ['s'], right: ['s', 's'] }),
      flat(0, 1, 0), flat(1, 1, 0), flat(2, 2, 0),
      ...both((z) => [side(-0.5, 1, z, true)]), lean(0, 1, -0.5, 1 + H), lean(1, 1, 1.5, 1 + H),
    ]),
  },
  {
    id: 'submarine', name: 'Deep Sea Submarine', category: 'vehicles', level: 2, view: 22,
    blurb: 'Dive, dive, dive! What can you see down there?',
    tip: 'Use a cardboard tube as a periscope and hang paper fish around it.',
    panels: steadier([
      ...box({ w: 3, d: 1, front: ['sD-'], back: ['.R-'] }), flat(0, 1, 0), flat(2, 1, 0),
      ...box({ x: 1, y: 1, w: 1, d: 1, front: ['w'], back: ['w'], left: ['s'], right: ['s'] }), flat(1, 2, 0),
      ...wedge(3, 0, 0, 1, true), ...wedge(0, 0, 0, -1, true),
    ], [0, 6, 5, 4, 7, 2, 3, 15, 14, 13, 16, 1, 12, 8, 9, 10, 11, 17]),
  },
  {
    id: 'steam-train', name: 'Steam Train', category: 'vehicles', level: 3, view: 30,
    blurb: 'Choo choo! All aboard through the driver’s door.',
    tip: 'Put cotton-wool steam in the funnel and tape on paper-plate wheels.',
    panels: ordered([
      ...box({ w: 3, d: 1, front: ['w..', 'sR-'], back: ['w..', 'sss'], left: ['|', 'D'], right: ['s'] }),
      ...box({ x: 0, y: 1, w: 1, d: 1, right: ['s'] }), flat(0, 2, 0), flat(1, 1, 0),
      ...frustum(2, 1, 0, { flare: true }), ...wedge(3, 0, 0, 1, true),
    ]),
  },
  {
    id: 'aeroplane', name: 'Jumbo Aeroplane', category: 'vehicles', level: 3, view: 55,
    blurb: 'Fasten your seat belts. Next stop: Grandma’s house!',
    tip: 'Crawl in under the tail, and line up cushions for the passengers.',
    panels: steadier([
      ...box({ w: 3, d: 1, front: ['sD-'], back: ['sR-'] }), flat(1, 1, 0), flat(2, 1, 0),
      ...gable(0, 1, 0, { left: ['square'], right: ['square'], front: true, back: true }),
      ...wedge(3, 0, 0, 1, true, 'window'),
      tile('trapezoid', [1, 0, 1], [3, 0, 1], [2.5, 0, 1 + H], [1.5, 0, 1 + H]), flat(1.5, 0, 1 + H),
      tile('trapezoid', [1, 0, 0], [3, 0, 0], [2.5, 0, -H], [1.5, 0, -H]), flat(1.5, 0, -H - 1),
      tile('triangle', [0, 0, 1], [1, 0, 1], [0.5, 0, 1 + H]), tile('triangle', [0, 0, 0], [1, 0, 0], [0.5, 0, -H]),
    ], [1, 18, 17, 16, 0, 19, 10, 9, 14, 15, 2, 3, 5, 7, 6, 8, 4, 11, 12, 13]),
  },
  {
    id: 'pirate-ship', name: 'Pirate Ship', category: 'vehicles', level: 3, view: 25,
    blurb: 'Ahoy! Crawl in at the back and hunt for treasure.',
    tip: 'Tape big paper sails and a pirate flag to the tall mast.',
    panels: steadier([
      ...both((z) => [side(0, 0, z, true), side(2, 0, z, true), tile('triangle', [1.5, 0, z], [2.5, 0, z], [2, H, z])]),
      lean(3.5, 0, 4, H), flat(1, H, 0), flat(3, H, 0),
      ...box({ x: 0, y: H, w: 1, d: 1, front: ['s'], back: ['s'], left: ['w'], right: ['w'] }), flat(0, 1 + H, 0),
      ...box({ x: 2, y: H, w: 1, d: 1, front: ['|', 'D'], back: ['|', 'R'], left: ['s', 's'], right: ['s', 's'] }),
      ...pyramid(cell(2, 2 + H, 0)),
    ], [2, 3, 1, 4, 0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]),
  },
];
