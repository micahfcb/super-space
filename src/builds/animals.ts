import type { Build } from '../geom/types.ts';
import { box, cell, cupola4, flat, ngon, ordered, pyramid, tile, wedge } from '../geom/lib.ts';
import { add, mid, mul, unit } from '../geom/analyze.ts';

const rim = ngon(8), RIM = rim[0][2];
/** A flat tile on the floor, joined to side i of the shell. */
const paddle = (i: number, kind: 'square' | 'triangle') => {
  const p = rim[i], q = rim[(i + 1) % 8], out = unit(mid(p, q));
  if (kind === 'triangle') return tile('triangle', p, q, add(mid(p, q), mul(out, Math.sqrt(3) / 2)));
  return tile('square', p, q, add(q, out), add(p, out));
};

const H = Math.sqrt(3) / 2;

export const animals: Build[] = [
  {
    id: 'long-neck-dino', name: 'Long Neck Dino', category: 'animals', level: 3, view: 20,
    blurb: 'Five feet tall, and it only eats leaves. Phew!',
    tip: 'Tape on two big paper eyes and feed it paper leaves.',
    panels: ordered([
      ...box({ w: 2, d: 1, back: ['R-'], right: ['s'], front: ['D-'] }), flat(0, 1, 0),
      ...box({ x: 1, y: 1, w: 1, d: 1, back: ['w', 's'], left: ['s', 's'], right: ['.', 's'], front: ['w', 's'] }), flat(1, 3, 0),
      ...wedge(2, 2, 0, 1), ...wedge(0, 0, 0, -1),
      tile('triangle', [1, 0, 1], [2, 0, 1], [1.5, 0, 1 + H]), tile('triangle', [1, 0, 0], [2, 0, 0], [1.5, 0, -H]),
    ]),
  },
  {
    id: 'bath-duck', name: 'Big Bath Duck', category: 'animals', level: 2, view: 20,
    blurb: 'Quack! The biggest bath toy ever, but please keep it dry.',
    tip: 'Lay a blue blanket under it for water.',
    panels: ordered([
      ...box({ w: 2, d: 1, back: ['R-'], left: ['s'], right: ['s'], front: ['D-'] }), flat(0, 1, 0),
      ...box({ x: 1, y: 1, w: 1, d: 1, back: ['w'], left: ['s'], front: ['w'] }), flat(1, 2, 0),
      ...wedge(2, 1, 0, 1, true), ...wedge(0, 0, 0, -1),
    ]),
  },
  {
    id: 'giant-kitty', name: 'Giant Kitty', category: 'animals', level: 2, view: 18,
    blurb: 'Big ears, big eyes, big purr. Crawl in at the back!',
    tip: 'Tape on paper whiskers and a pink nose.',
    panels: ordered([
      ...box({ w: 2, d: 1, front: ['ww', 'R-'], back: ['s|', 'sD'], left: ['s', 's'], right: ['s', 's'] }),
      ...pyramid(cell(0, 2, 0), [1]), ...pyramid(cell(1, 2, 0), [3]),
    ]),
  },
  {
    id: 'sea-turtle', name: 'Sea Turtle', category: 'animals', level: 2, view: 35,
    blurb: 'A slow and steady friend with a hard shell and four flippers.',
    tip: 'Make two big paper eyes for the head.',
    panels: ordered([
      ...cupola4(0, 0, 0, { lid: 'window' }),
      paddle(0, 'square'), paddle(1, 'square'), paddle(3, 'square'), paddle(5, 'square'), paddle(7, 'square'), paddle(4, 'triangle'),
      tile('triangle', [-0.5, 0, RIM + 1], [0.5, 0, RIM + 1], [0, 0, RIM + 1 + H]), // the nose
    ]),
  },
];
