import type { Build, Panel } from '../geom/types.ts';
import { box, cell, flat, frustum, hipRoof, ngon, ordered, pyramid, ring, tile, wall, PYR4, TRI_H as H } from '../geom/lib.ts';

/** A flat trapezoid on the floor whose short side is p-q. `out` points away from the building. */
const apron = (p: [number, number], q: [number, number], out: [number, number]): Panel => {
  const d = [(q[0] - p[0]) / 2, (q[1] - p[1]) / 2], o = [out[0] * H, out[1] * H];
  return tile('trapezoid', [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0] + d[0] + o[0], 0, q[1] + d[1] + o[1]], [p[0] - d[0] + o[0], 0, p[1] - d[1] + o[1]]);
};

export const places2: Build[] = [
  {
    id: 'phone-box', name: 'Red Phone Box', category: 'places', level: 1, view: 28,
    blurb: 'Ring ring! It is for you. Who is calling from far away?',
    tip: 'Tape on red paper and hold a banana for the phone.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['|', 'D'], back: ['|', 'R'], left: ['w', 's'], right: ['w', 's'] }), flat(0, 2, 0),
    ]),
  },
  {
    id: 'pointy-iron-tower', name: 'Pointy Iron Tower', category: 'places', level: 2, view: 25,
    blurb: 'Wide feet, a pointy top, and the best view in the whole city.',
    tip: 'It stands best on a rug. Tape on criss-cross paper strips for the iron bars.',
    panels: ordered([
      ...frustum(0, 0, 0, { skip: ['front'] }), flat(0, 0, 1), flat(1, 0, 1), flat(1, 0, 0), // the floor tiles keep the leaning legs from sliding apart
      ...box({ x: 0.5, y: PYR4, z: 0.5, w: 1, d: 1, front: ['w', 's'], back: ['|', 'R'], left: ['|', 'D'], right: ['w', 's'] }),
      ...pyramid(cell(0.5, PYR4 + 2, 0.5)),
    ]),
  },
  {
    id: 'bus-stop', name: 'Bus Stop', category: 'places', level: 1, view: 25,
    blurb: 'Here comes the big bus! Have you got your ticket?',
    tip: 'Put two chairs inside and tape up a paper sign with a bus on it.',
    panels: ordered([
      ...box({ w: 2, d: 1, back: ['ww', 'R-'], left: ['s', 's'], right: ['s', 's'] }), flat(0, 2, 0), flat(1, 2, 0),
    ]),
  },
  {
    id: 'grand-arch', name: 'Grand Arch', category: 'places', level: 2, view: 25,
    blurb: 'Hooray! Parade through the arch like a champion.',
    tip: 'Put on some marching music and make paper flags to wave.',
    panels: ordered([
      ...box({ w: 3, d: 1, front: ['R-s', 's.s'], back: ['sD-', 's.s'], left: ['s', 's'], right: ['s', 's'] }),
      ...wall([1, 0, 0], 'z', ['w']), ...wall([2, 0, 0], 'z', ['w']),
    ]),
  },
  {
    id: 'river-bridge', name: 'Little River Bridge', category: 'places', level: 2, view: 25,
    blurb: 'Trip, trap! Teddies go over the top and boats go under.',
    tip: 'For toys only. Pull a blue scarf through the gap for the river.',
    panels: ordered([
      ...[0, 1].flatMap((z) => [
        ...[0, 2].map((x) => tile('trapezoid', [x, H, z], [x + 2, H, z], [x + 1.5, 0, z], [x + 0.5, 0, z])),
        ...[0, 4].map((x) => tile('triangle', [x - 0.5, 0, z], [x + 0.5, 0, z], [x, H, z])),
      ]),
      ...[[0, -0.5], [4, 4.5]].map(([a, b]) => tile('square', [a, H, 0], [a, H, 1], [b, 0, 1], [b, 0, 0])),
      flat(0, H, 0), flat(1, H, 0, 'rectangle'), flat(3, H, 0),
    ]),
  },
  {
    id: 'old-roman-arena', name: 'Old Roman Arena', category: 'places', level: 2, view: 25,
    blurb: 'It is very, very old, so some of the wall fell down. Oops!',
    tip: 'Line up soft toys as the crowd and put on a show in the middle.',
    panels: ordered([
      ...ring(ngon(10), ['D', 's', 's', 's', 's', 'R', 'ss', 'ss', 'sw', 'sw']), // a closed ring: a gap lets it fall open
      apron([-0.5, ngon(10)[0][2]], [0.5, ngon(10)[0][2]], [0, 1]),
    ]),
  },
  {
    id: 'pagoda-tower', name: 'Pagoda Tower', category: 'places', level: 2, view: 28,
    blurb: 'A roof on top of a roof! Tea is served on the ground floor.',
    tip: 'Hang paper lanterns from the corners of the wide roof.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['w', '|', 'D'], back: ['s', '|', 'R'], left: ['s', 's', 's'], right: ['w', 's', 's'] }),
      ...frustum(-0.5, 2 - PYR4, -0.5), ...pyramid(cell(0, 3, 0)),
    ]),
  },
  {
    id: 'airport-tower', name: 'Airport Tower', category: 'places', level: 2, view: 28,
    blurb: 'Calling all planes! You are clear to land on the carpet.',
    tip: 'Lay a strip of paper on the floor for a runway.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['|', 'D'], back: ['s', 's'], left: ['|', 'R'], right: ['s', '.'] }),
      ...box({ x: 1, w: 1, d: 1, front: ['w'], back: ['s'], right: ['w'] }), flat(1, 1, 0), flat(0, 2, 0),
      ...frustum(0, 2, 0, { flare: true }),
      ...[-0.5, 0.5].flatMap((x) => [flat(x, 2 + PYR4, -0.5), flat(x, 2 + PYR4, 0.5)]),
    ]),
  },
  {
    id: 'fire-station', name: 'Fire Station', category: 'places', level: 2, view: 25,
    blurb: 'Nee-naw, nee-naw! Is your fire truck ready to go?',
    tip: 'Park toy trucks in the garage and tape a big paper number on top.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['|', 'D'], back: ['s', 's'], left: ['w', 's'], right: ['w', '.'] }),
      ...box({ x: 1, w: 2, d: 1, back: ['R-'], right: ['s'] }), flat(1, 1, 0), flat(2, 1, 0),
      ...pyramid(cell(0, 2, 0)), flat(1, 0, 1), flat(2, 0, 1),
    ]),
  },
  {
    id: 'town-hall', name: 'Town Hall', category: 'places', level: 3, view: 28,
    blurb: 'Crawl in and take your seat. Today you are the mayor!',
    tip: 'Hang a toy bell in the little tower and make a paper badge for the mayor.',
    panels: ordered([
      ...box({ w: 2, d: 2, front: ['D-'], back: ['R-'], left: ['ss'], right: ['ss'] }), ...frustum(0, 1, 0),
      ...box({ x: 0.5, y: 1 + PYR4, z: 0.5, w: 1, d: 1, front: ['w'], back: ['s'], left: ['s'], right: ['w'] }),
      ...pyramid(cell(0.5, 2 + PYR4, 0.5)),
    ]),
  },
  {
    id: 'super-skyscraper', name: 'Super Skyscraper', category: 'places', level: 3, view: 25,
    blurb: 'Going up! Press the button for the very top floor.',
    tip: 'Tape on lots of yellow paper squares for lit-up windows.',
    panels: ordered([
      ...box({ w: 3, d: 1, front: ['.w.', '.|.', 'sDs'], back: ['.w.', '.|.', '.R.'], left: ['s'], right: ['s'] }),
      ...box({ x: 1, w: 1, d: 1, left: ['s', 's', 's'], right: ['s', 's', 's'] }), ...pyramid(cell(1, 3, 0)),
    ]),
  },
  {
    id: 'big-clock-tower', name: 'Big Clock Tower', category: 'places', level: 3, view: 25,
    blurb: 'Bong! Bong! Is it snack time yet?',
    tip: 'Tape a paper-plate clock over the top window.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['w', '|', 'D'], back: ['s', '|', 'R'], left: ['s', 's', 's'], right: ['w', 's', '.'] }),
      ...box({ x: 1, w: 2, d: 1, front: ['ss'], back: ['ss'], right: ['s'] }),
      ...hipRoof(1, 1, 0, 2), ...pyramid(cell(0, 3, 0)),
    ]),
  },
  {
    id: 'two-tower-bridge', name: 'Two Tower Bridge', category: 'places', level: 3, view: 22,
    blurb: 'Toot toot! Sail your boat under the bridge between the towers.',
    tip: 'Lay a blue blanket under the middle for the river.',
    panels: ordered([
      ...wall([0, 0, 1], 'x', ['wD-w', 's..s']), ...box({ w: 1, d: 1, back: ['s', 's'], left: ['s', '.'], right: ['s', 's'] }),
      ...wall([4, 0, 0], 'z', ['|', 'R']), flat(1, 2, 0), flat(2, 2, 0), flat(3, 2, 0),
      ...pyramid(cell(0, 2, 0), [2]), ...pyramid(cell(3, 2, 0), [2]),
      apron([0, 0], [0, 1], [-1, 0]), apron([4, 0], [4, 1], [1, 0]),
    ]),
  },
  {
    id: 'rocket-launch-pad', name: 'Rocket Launch Pad', category: 'places', level: 3, view: 25,
    blurb: 'All astronauts on board! The tall tower helps the rocket get ready.',
    tip: 'Put orange paper on the flat tiles and count down from ten.',
    panels: ordered([
      ...box({ w: 1, d: 1, front: ['|', 'D'], back: ['s', 's'], left: ['s', 's'], right: ['s', 's'] }), ...pyramid(cell(0, 2, 0)),
      ...wall([2, 0, 0], 'z', ['s', '|', 'R']), ...wall([1, 1, 0], 'x', ['w', 's']), ...wall([1, 2, 1], 'x', ['w']), flat(1, 2, 0), flat(1, 3, 0),
      apron([0, 1], [1, 1], [0, 1]), apron([0, 0], [1, 0], [0, -1]), apron([0, 0], [0, 1], [-1, 0]),
    ]),
  },
];
