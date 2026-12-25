import type { Build, Shape, Vec3 } from '../geom/types.ts';
import { box, cell, flat, frustum, hipRoof, ngon, ordered, pyramid, ring, tile, wall, wedge, PYR4, TRI_H } from '../geom/lib.ts';

const H = TRI_H;
/** A tile that lies on the floor, drawn as a picture: u runs right, v counts rows of 0.866 away from the viewer. */
const draw = (shape: Shape, ...p: [number, number][]) => tile(shape, ...p.map(([u, v]): Vec3 => [u, 0, -v * H]));
/** An upright trapezoid across the depth at x: 2 deep at height y, 1 deep at the top. */
const end = (x: number, y: number) => tile('trapezoid', [x, y, 0], [x, y, 2], [x, y + H, 1.5], [x, y + H, 0.5]);
/** A square or window that leans in from a 2 deep box, on the front (1) or the back (-1). */
const lean = (x: number, y: number, side: 1 | -1, shape: Shape = 'square', w = 1) => {
  const a = 1 + side, b = 1 + side / 2;
  return tile(shape, [x, y, a], [x + w, y, a], [x + w, y + H, b], [x, y + H, b]);
};
/** A 2 wide shop awning over a front opening that starts at x, in build order. Add it after the roof: then only its first tile needs a hand. */
const awning = (x: number) => {
  const end3 = (k: number) => tile('triangle', [k, 1, 1], [k, 2, 1], [k, 1.5, 1 + H]);
  const slope = (k: number) => tile('square', [k, 2, 1], [k + 1, 2, 1], [k + 1, 1.5, 1 + H], [k, 1.5, 1 + H]);
  return [end3(x + 2), slope(x + 1), slope(x), end3(x)];
};

export const play2: Build[] = [
  {
    id: 'christmas-tree', name: 'Christmas Tree', category: 'play', level: 1, view: 0,
    blurb: 'A giant tree picture on the floor. Now it needs presents!',
    tip: 'Decorate it with paper balls, ribbons and a paper star.',
    panels: ordered([
      tile('square', [-0.5, 0, 1], [0.5, 0, 1], [0.5, 0, 0], [-0.5, 0, 0]),
      ...[-1, 0, 1].map((u) => draw('triangle', [u - 0.5, 0], [u + 0.5, 0], [u, 1])),
      ...[-0.5, 0.5].map((u) => draw('triangle', [u - 0.5, 1], [u + 0.5, 1], [u, 0])),
      draw('trapezoid', [-1, 1], [1, 1], [0.5, 2], [-0.5, 2]),
      draw('trapezoid', [-1.5, 2], [0.5, 2], [0, 3], [-1, 3]),
      draw('trapezoid', [1.5, 2], [0.5, 2], [0, 3], [0.5, 4]),
      draw('trapezoid', [-1, 3], [0, 3], [0.5, 4], [0, 5]),
    ]),
  },
  {
    id: 'giant-diamond', name: 'Giant Diamond', category: 'play', level: 1, view: 0,
    blurb: 'The biggest jewel in the world, and it is all yours!',
    tip: 'Lay shiny foil on the tiles to make it sparkle.',
    panels: ordered([
      draw('triangle', [-1.5, 0], [-0.5, 0], [-1, 1]), draw('triangle', [1.5, 0], [0.5, 0], [1, 1]),
      draw('trapezoid', [-0.5, 0], [0.5, 0], [1, 1], [-1, 1]),
      draw('trapezoid', [-1.5, 0], [0.5, 0], [0, -1], [-1, -1]),
      draw('trapezoid', [1.5, 0], [0.5, 0], [0, -1], [0.5, -2]),
      draw('trapezoid', [-1, -1], [0, -1], [0.5, -2], [0, -3]),
    ]),
  },
  {
    id: 'mouse-cheese', name: 'Giant Cheese', category: 'play', level: 1, view: 22,
    blurb: 'A cheese with real holes. Squeak! Which mouse lives inside?',
    tip: 'Lay a yellow blanket over the top and make paper mouse ears.',
    panels: ordered([
      tile('door', [-1, 0, 0], [0, 0, 2 * H], [0, 1, 2 * H], [-1, 1, 0]),
      ...wall([0, 0, 2 * H], [0.5, 0, -H], ['ww']),
      tile('trapezoid', [-1, 1, 0], [1, 1, 0], [0.5, 1, H], [-0.5, 1, H]), tile('triangle', [-0.5, 1, H], [0.5, 1, H], [0, 1, 2 * H]),
    ]),
  },
  {
    id: 'soccer-goal', name: 'Soccer Goal', category: 'play', level: 1, view: 25,
    blurb: 'Shoot, score, and run around with your arms in the air!',
    tip: 'Use a soft ball and mark the kick spot with a sock.',
    panels: ordered([
      lean(0, 0, -1, 'rectangle', 2), lean(2, 0, -1, 'door', 2), end(0, 0), end(4, 0),
      ...[0, 1, 2, 3].map((x) => flat(x, H, 0.5)),
    ]),
  },
  {
    id: 'toy-car-ramp', name: 'Toy Car Ramp', category: 'play', level: 1, view: 25,
    blurb: 'Ready, steady, zoom! Whose car rolls the furthest?',
    tip: 'For toy cars only. Mark each finish with a strip of tape.',
    panels: ordered([
      ...box({ w: 2, d: 1, front: ['ww'], back: ['ss'], left: ['s'] }), flat(0, 1, 0), flat(1, 1, 0),
      tile('rectangle', [2, 1, 0], [2, 1, 1], [2 + 2 * H, 0, 1], [2 + 2 * H, 0, 0]),
      flat(2 + 2 * H, 0, 0),
    ]),
  },
  {
    id: 'ball-pit', name: 'Ball Pit', category: 'play', level: 1, view: 20,
    blurb: 'Fill it with soft balls and step in for a splash.',
    tip: 'No balls? Use rolled-up socks, cushions and soft toys.',
    panels: ordered(ring(ngon(8), ['w', 's', 's', 's', 'w', 's', 's', 's'])),
  },
  {
    id: 'rumbling-volcano', name: 'Rumbling Volcano', category: 'play', level: 1, view: 25,
    blurb: 'Rumble, rumble... here comes the lava!',
    tip: 'Put a red blanket on the flat tiles and toss red socks out of the top.',
    panels: ordered([
      ...frustum(0, 0, 0), flat(0, 0, 2), flat(1, 0, 2),
      tile('triangle', [0, 0, 3], [1, 0, 3], [0.5, 0, 3 + H]), tile('triangle', [1, 0, 3], [2, 0, 3], [1.5, 0, 3 + H]),
    ]),
  },
  {
    id: 'treasure-chest', name: 'Treasure Chest', category: 'play', level: 2, view: 30,
    blurb: 'Arrr! Crawl in at the back and guard the gold.',
    tip: 'Tape a big paper lock on the front and fill it with toy treasure.',
    panels: ordered([
      ...box({ w: 2, d: 2, front: ['R-'], left: ['ss'], right: ['ss'] }), end(0, 1), end(2, 1),
      lean(0, 1, 1), lean(1, 1, 1), lean(0, 1, -1, 'window'), lean(1, 1, -1, 'window'), flat(0, 1 + H, 0.5), flat(1, 1 + H, 0.5),
    ]),
  },
  {
    id: 'big-tv', name: 'Be on TV', category: 'play', level: 2, view: 18,
    blurb: 'Get behind the screen and read the news, or just be silly.',
    tip: 'Tape paper knobs beside the screen and two paper-tube antennas on top.',
    panels: ordered([
      ...box({ w: 3, d: 1, front: ['D-s', 'R-s'], left: ['s', 's'], right: ['s', 's'] }), flat(0, 2, 0), flat(1, 2, 0), flat(2, 2, 0),
    ]),
  },
  {
    id: 'twisty-tunnel', name: 'Twisty Tunnel', category: 'play', level: 2, view: 30,
    blurb: 'In one end, round two corners, and out the other!',
    tip: 'Hide a soft toy in the middle for the next explorer to find.',
    panels: ordered([
      ...wall([0, 0, 0], 'x', ['R-']), ...wall([0, 0, 1], 'x', ['w']), ...wall([2, 0, 0], 'z', ['s']), ...wall([1, 0, 1], 'z', ['s']),
      ...wall([1, 0, 2], 'x', ['wD-']), ...wall([2, 0, 1], 'x', ['ss']),
      flat(0, 1, 0), flat(1, 1, 0), flat(2, 1, 1), flat(3, 1, 1), ...pyramid(cell(1, 1, 1)),
    ]),
  },
  {
    id: 'doll-house', name: 'Doll House', category: 'play', level: 2, view: 22,
    blurb: 'Three open rooms for dolls, dinosaurs and very small guests.',
    tip: 'Use boxes for beds and a face cloth for a rug.',
    panels: ordered([
      ...box({ w: 2, d: 1, back: ['R-', 'ww'], left: ['s', 's'], right: ['s', 's'] }), ...wall([1, 0, 0], 'z', ['s']),
      flat(0, 1, 0), flat(1, 1, 0), ...hipRoof(0, 2, 0, 2), flat(0, 0, 1), flat(1, 0, 1),
    ]),
  },
  {
    id: 'giant-robot', name: 'Giant Robot', category: 'play', level: 3, view: 20,
    blurb: 'Beep boop! Step in at the back and do the robot voice.',
    tip: 'Tape paper buttons on the tummy and two paper eyes on the head.',
    panels: ordered([
      ...box({ w: 2, d: 1, front: ['D-', 'R-'], left: ['s', 's'], right: ['s', 's'] }),
      ...[0, 1].map((z) => tile('trapezoid', [0, 2, z], [2, 2, z], [1.5, 2 + H, z], [0.5, 2 + H, z])),
      ...[0, 2].map((x) => tile('square', [x, 2, 0], [x, 2, 1], [x ? 1.5 : 0.5, 2 + H, 1], [x ? 1.5 : 0.5, 2 + H, 0])),
      ...box({ x: 0.5, y: 2 + H, w: 1, d: 1, front: ['w'], back: ['s'], left: ['s'], right: ['s'] }),
      ...wedge(2, 1, 0, 1), ...wedge(0, 1, 0, -1, false, 'window'),
      tile('triangle', [0, 0, 1], [1, 0, 1], [0.5, 0, 1 + H]), tile('triangle', [1, 0, 1], [2, 0, 1], [1.5, 0, 1 + H]),
    ]),
  },
  {
    id: 'ice-cream-shop', name: 'Ice Cream Shop', category: 'play', level: 3, view: 25,
    blurb: 'Two scoops, please! It has a real door for the shopkeeper.',
    tip: 'Lay a striped towel on the awning and roll paper into cones.',
    panels: [...ordered([
      ...box({ w: 3, d: 1, front: ['|..', 'DR-'], back: ['sww', 's..'], left: ['s', 's'], right: ['s', 's'] }),
      ...pyramid(cell(0, 2, 0)), flat(1, 2, 0), flat(2, 2, 0),
    ]), ...awning(1)],
  },
  {
    id: 'circus-tent', name: 'Circus Tent', category: 'play', level: 3, view: 28,
    blurb: 'Roll up, roll up! The show starts when you crawl out.',
    tip: 'Drape bright towels over the roof and use a red blanket as the carpet.',
    panels: ordered([
      ...box({ w: 2, d: 2, back: ['ss'], left: ['sw'], right: ['sw'] }), ...frustum(0, 1, 0), ...pyramid(cell(0.5, 1 + PYR4, 0.5)),
      ...wall([0, 0, 2], [-1, 0, 1], ['s']), ...wall([2, 0, 2], [1, 0, 1], ['s']),
      ...[2, 3].flatMap((z) => [flat(0, 0, z), flat(1, 0, z)]),
      ...[0, 1].map((x) => tile('triangle', [x, 0, 4], [x + 1, 0, 4], [x + 0.5, 0, 4 + H])),
    ]),
  },
];
