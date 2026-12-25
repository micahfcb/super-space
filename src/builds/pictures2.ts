import type { Build, Panel, Shape, Vec3 } from '../geom/types.ts';
import { flat, ordered, tile, TRI_H } from '../geom/lib.ts';

// Floor pictures: every tile lies on the floor. Here x runs right and y runs up the picture (away from the viewer).
type P = [number, number];
const H = TRI_H;
const at = ([x, y]: P): Vec3 => [x, 0, -y];
/** A square or window with its lower left corner at (x, y). */
const sq = (x: number, y: number, shape: Shape = 'square') => flat(x, 0, -y - 1, shape);
/** Rows of squares, top row first, with the lower left corner at (x, y): s square, w window, . nothing. */
const grid = (x: number, y: number, rows: string[]): Panel[] => rows.flatMap((r, i) => [...r].flatMap((c, k) => (
  c === '.' ? [] : [sq(x + k, y + rows.length - 1 - i, c === 'w' ? 'window' : 'square')])));
/** A rectangle or door, lying across the picture or up it. */
const long = (x: number, y: number, dir: 'x' | 'y', shape: Shape = 'rectangle') => (
  dir === 'x' ? flat(x, 0, -y - 1, shape, 'x') : flat(x, 0, -y - 2, shape, 'z'));
/** A tile that grows to the left of the line a to b. A trapezoid reads its size from the line: 2 is its long side, 1 its short side. */
function on(shape: Shape, a: P, b: P): Panel {
  const n = Math.hypot(b[0] - a[0], b[1] - a[1]), u: P = [(b[0] - a[0]) / n, (b[1] - a[1]) / n], w: P = [-u[1], u[0]];
  const p = (s: number, t: number) => at([a[0] + u[0] * s + w[0] * t, a[1] + u[1] * s + w[1] * t]);
  if (shape === 'triangle') return tile(shape, p(0, 0), p(1, 0), p(0.5, H));
  if (shape === 'trapezoid') return n > 1.5 ? tile(shape, p(0, 0), p(2, 0), p(1.5, H), p(0.5, H)) : tile(shape, p(-0.5, H), p(1.5, H), p(1, 0), p(0, 0));
  return tile(shape, p(0, 0), p(n, 0), p(n, 1), p(0, 1)); // square or window
}
/** A strip 0.866 high. A triangle up, V triangle down, M trapezoid with its long side below, W with its long side above. x is the lower left corner. */
function strip(x: number, y: number, letters: string): Panel[] {
  let b = x, t = 'AM'.includes(letters[0]) ? x + 0.5 : x - 0.5;
  return [...letters].map((c) => {
    const [lo, hi] = { A: [1, 0], V: [0, 1], M: [2, 1], W: [1, 2] }[c]!;
    const pts: P[] = [[b, y], [b + lo, y], [t + hi, y + H], [t, y + H]];
    b += lo; t += hi;
    if (!lo) pts.splice(1, 1);
    if (!hi) pts.pop();
    return tile(lo + hi === 1 ? 'triangle' : 'trapezoid', ...pts.map(at));
  });
}
/** A ribbon of tiles, one after the other from the line a to b: s square, w window, L or R a triangle that bends it left or right. */
function ribbon(a: P, b: P, letters: string): Panel[] {
  return [...letters].map((c) => {
    const w: P = [a[1] - b[1], b[0] - a[0]];
    if (c === 's' || c === 'w') {
      const p = on(c === 'w' ? 'window' : 'square', a, b);
      a = [a[0] + w[0], a[1] + w[1]]; b = [b[0] + w[0], b[1] + w[1]];
      return p;
    }
    const top: P = [(a[0] + b[0]) / 2 + w[0] * H, (a[1] + b[1]) / 2 + w[1] * H], p = on('triangle', a, b);
    if (c === 'L') b = top; else a = top;
    return p;
  });
}
/** The corners of a hexagon with flat sides below and above, counter-clockwise from the lower left. */
const hexagon = (x: number, y: number): P[] => [[x - 0.5, y - H], [x + 0.5, y - H], [x + 1, y], [x + 0.5, y + H], [x - 0.5, y + H], [x - 1, y]];
const hexTiles = (x: number, y: number) => [...strip(x - 0.5, y - H, 'W'), ...strip(x - 1, y, 'M')];

type Text = Pick<Build, 'id' | 'name' | 'level' | 'blurb' | 'tip'>;
const picture = (text: Text, panels: Panel[]): Build => ({ ...text, category: 'pictures', view: 0, panels: ordered(panels) });

export const pictures2: Build[] = [
  picture({
    id: 'floor-bow-tie', name: 'Giant Bow Tie', level: 1,
    blurb: 'Five tiles, one very fancy giant. Where is the rest of him?',
  }, [sq(-0.5, -0.5, 'window'), on('trapezoid', [0.5, 0.5], [0.5, -0.5]), on('trapezoid', [-0.5, -0.5], [-0.5, 0.5]),
    long(0.5 + H, -1, 'y'), long(-1.5 - H, -1, 'y', 'door')]),
  picture({
    id: 'floor-heart', name: 'Big Heart', level: 1,
    blurb: 'Six tiles that say I love you. Who is it for?',
    tip: 'Fill it with paper hearts and drawings.',
  }, (() => {
    const r = Math.SQRT1_2, p = (i: number, j: number): P => [(i - j) * r, (i + j) * r];
    const cells = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => on('square', p(i, j), p(i + 1, j)));
    return [...cells, on('trapezoid', p(0, 2), p(2, 2)), on('trapezoid', p(2, 2), p(2, 0))];
  })()),
  picture({
    id: 'floor-star', name: 'Super Star', level: 1,
    blurb: 'Twinkle, twinkle! Close your eyes and make a wish.',
  }, [...hexTiles(0, 0), ...hexagon(0, 0).map((p, i, h) => on('triangle', h[(i + 1) % 6], p))]),
  picture({
    id: 'floor-arrow', name: 'This Way!', level: 1,
    blurb: 'A giant arrow. Point it at the treasure!',
  }, [long(-3, -0.5, 'x'), sq(-1, -0.5), on('triangle', [0, 1.5], [0, 0.5]), on('trapezoid', [0, 0.5], [0, -0.5]), on('triangle', [0, -0.5], [0, -1.5]),
    on('trapezoid', [H, 1], [H, -1]), on('triangle', [2 * H, 0.5], [2 * H, -0.5])]),
  picture({
    id: 'floor-fish', name: 'Bubbles the Fish', level: 1,
    blurb: 'Blub, blub! This fish has its eye on you.',
    tip: 'Add paper plates for bubbles.',
  }, [...grid(0, 0, ['ws', 'ss']), on('trapezoid', [0, 0], [0, 2]), on('trapezoid', [2, 2], [2, 0]),
    on('trapezoid', [2 + H, 1.5], [2 + H, 0.5]), on('triangle', [1, 2], [2, 2]), on('triangle', [2, 0], [1, 0])]),
  picture({
    id: 'floor-cat', name: 'Cat Face', level: 1,
    blurb: 'Meow! Two big eyes and two pointy ears are watching you.',
    tip: 'Add paper strips for whiskers.',
  }, [...grid(-1.5, 0, ['wsw']), ...strip(-1, -H, 'VMV'), ...strip(-1.5, 1, 'A'), ...strip(0.5, 1, 'A')]),
  picture({
    id: 'floor-fox', name: 'Clever Fox', level: 1,
    blurb: 'A pointy nose, two sharp ears, and a very clever plan.',
    tip: 'Put a black sock on the tip for a nose.',
  }, [...grid(-1.5, 0, ['wsw']), ...strip(-1, -H, 'VMV'), ...strip(-0.5, -2 * H, 'W'), ...strip(0, -3 * H, 'V'),
    ...strip(-1.5, 1, 'A'), ...strip(0.5, 1, 'A')]),
  picture({
    id: 'floor-house', name: 'Home Sweet Home', level: 1,
    blurb: 'Ding dong! Who lives in this cozy little house?',
    tip: 'Draw flowers on paper and plant them by the door.',
  }, [long(-0.5, 0, 'y', 'door'), ...grid(-1.5, 0, ['w', 's']), ...grid(0.5, 0, ['w', 's']),
    ...strip(-1.5, 2, 'AWA'), ...strip(-1, 2 + H, 'M'), ...strip(-0.5, 2 + 2 * H, 'A')]),
  picture({
    id: 'floor-crown', name: 'Royal Crown', level: 1,
    blurb: 'A crown so big that only a giant can wear it.',
    tip: 'Put toys in the windows for jewels.',
  }, [...grid(-2.5, 0, ['swsws']), ...strip(-2.5, 1, 'A'), ...strip(-1.5, 1, 'A'), ...strip(-0.5, 1, 'A'), ...strip(0.5, 1, 'A'), ...strip(1.5, 1, 'A')]),
  picture({
    id: 'floor-sailboat', name: 'Little Sailboat', level: 1,
    blurb: 'All aboard! Which way is the wind blowing today?',
    tip: 'Lay a blue blanket below it for the sea.',
  }, [...strip(-1.5, -H, 'WAW'), ...strip(-2, 0, 'AWA'), ...strip(-1.5, H, 'M'), ...strip(-1, 2 * H, 'A'), ...strip(1, 0, 'A')]),
  picture({
    id: 'floor-candy-cane', name: 'Candy Cane', level: 1,
    blurb: 'The biggest candy cane ever. No licking!',
    tip: 'Lay red ribbons or socks across it for stripes.',
  }, [long(0, 0, 'y'), ...ribbon([0, 2], [1, 2], 'ssLsLsLs')]),
  picture({
    id: 'floor-snake', name: 'Slinky Snake', level: 2,
    blurb: 'Sss! It wiggles all the way across the room.',
    tip: 'Add a long paper tongue.',
  }, ribbon([0, 1], [0, 0], 'sLsRsRsLsLswL')),
  picture({
    id: 'floor-ornament', name: 'Christmas Ornament', level: 2,
    blurb: 'Too big for any tree! Fill it with your best decorations.',
    tip: 'Lay ribbons and paper stars all over it.',
  }, [...strip(0, -3 * H, 'V'), ...strip(-0.5, -2 * H, 'W'), ...strip(-1, -H, 'VMV'), ...grid(-1.5, 0, ['sss']),
    ...strip(-1.5, 1, 'AWA'), ...strip(-1, 1 + H, 'M'), sq(-0.5, 1 + 2 * H, 'window')]),
  picture({
    id: 'floor-mushroom', name: 'Fairy Mushroom', level: 2,
    blurb: 'Knock, knock! A tiny fairy lives under this big round hat.',
    tip: 'Add paper circles for spots.',
  }, [long(-1, -2, 'y', 'door'), ...grid(0, -2, ['w', 's']), ...strip(-2, 0, 'MVM'), ...strip(-1.5, H, 'AWA'), ...strip(-1, 2 * H, 'M')]),
  picture({
    id: 'floor-umbrella', name: 'Rainy Day Umbrella', level: 2,
    blurb: 'Drip, drop! Quick, everybody under the umbrella!',
    tip: 'Cut paper raindrops and let them fall all around.',
  }, [...strip(-2.5, 0, 'MWM'), ...strip(-2, H, 'AVMVA'), ...strip(-0.5, 2 * H, 'A'), ...grid(-0.5, -3, ['s.', 's.', 'ss'])]),
  picture({
    id: 'floor-flower', name: 'Giant Flower', level: 2,
    blurb: 'It grows without water. Who is the busy bee?',
  }, [...hexTiles(0, 0), ...[1, 2, 3, 4, 5].map((i) => on('square', hexagon(0, 0)[(i + 1) % 6], hexagon(0, 0)[i])),
    long(-0.5, -H - 2, 'y'), sq(-0.5, -H - 3), ...[1, -1].flatMap((s) => {
      const y = -H - 3, a: P = [s * 0.5, y], b: P = [s * 0.5, y + 1], c: P = [s * (0.5 + H), y + 1.5], d: P = [s * (0.5 + H), y + 0.5];
      return [tile('triangle', at(a), at(b), at(d)), tile('triangle', at(b), at(c), at(d))];
    })]),
  picture({
    id: 'floor-snowflake', name: 'Giant Snowflake', level: 2,
    blurb: 'Brrr! The biggest snowflake ever just landed on your floor.',
    tip: 'Scatter cotton balls around it for snow.',
  }, [...hexTiles(0, 0), ...hexagon(0, 0).flatMap((p, i, h) => ribbon(h[(i + 1) % 6], p, 'sL'))]),
  picture({
    id: 'floor-sun', name: 'Sunny Day', level: 3,
    blurb: 'Good morning, sunshine! Now it is warm in here.',
  }, [...hexTiles(0, 0), ...hexagon(0, 0).flatMap((p, i, h) => ribbon(h[(i + 1) % 6], p, i % 3 ? 'ss' : 'sw')),
  ...hexagon(0, 0).map((p, i) => { // the gaps between the squares
    const a = (i * 60 - 120) * Math.PI / 180, d = (k: number): P => [p[0] + Math.cos(a + k), p[1] + Math.sin(a + k)];
    return tile('triangle', at(p), at(d(Math.PI / 6)), at(d(-Math.PI / 6)));
  })]),
  picture({
    id: 'floor-butterfly', name: 'Big Butterfly', level: 2,
    blurb: 'Flutter, flutter! Open your arms as wide as its wings.',
    tip: 'Color paper circles and put them on the wings.',
  }, [...grid(-0.5, 0, ['s', 's', 's']), ...[1, -1].flatMap((s) => {
    const q = (shape: Shape, ...p: P[]) => tile(shape, ...p.map(([x, y]) => at([s * x, y]))), e = 0.5 + H;
    return [q('trapezoid', [0.5, 2], [0.5, 3], [e, 3.5], [e, 1.5]), q('trapezoid', [0.5, 0], [0.5, 1], [e, 1.5], [e, -0.5]),
      q('triangle', [0.5, 1], [0.5, 2], [e, 1.5]), q('window', [e, 2.5], [e, 3.5], [e + 1, 3.5], [e + 1, 2.5]),
      q('square', [e, 1.5], [e, 2.5], [e + 1, 2.5], [e + 1, 1.5]), q('triangle', [e, 0.5], [e, -0.5], [e + H, 0])];
  })]),
  picture({
    id: 'floor-dino', name: 'Dizzy Dino', level: 2,
    blurb: 'Stomp, stomp! It is flat, but it still has a loud roar.',
  }, [long(0, 1, 'x'), ...grid(0, 0, ['..s', 's.s']), ...grid(2, 2, ['w', 's', 's']), on('triangle', [3, 5], [3, 4]),
    ...strip(0, 2, 'A'), ...strip(1, 2, 'A'), sq(-1, 1), on('triangle', [-1, 1], [-1, 2])]),
  picture({
    id: 'floor-truck', name: 'Big Truck', level: 2,
    blurb: 'Beep, beep! What will you deliver today?',
    tip: 'Lay your toys on the truck and drive them to bed.',
  }, [long(0, 0, 'x'), ...grid(0, 0, ['sssw.', '..sss']), ...hexTiles(1.5, -H), ...hexTiles(3.5, -H)]),
  picture({
    id: 'floor-robot', name: 'Robot Face', level: 2,
    blurb: 'Beep boop! Two square eyes and one big robot smile.',
    tip: 'Add paper circles for buttons.',
  }, [...grid(-2, 0, ['swws', 's..s', 's..s']), long(-1, 0, 'x'), long(-1, 1, 'x', 'door'),
    on('trapezoid', [-2, 0], [-2, 2]), on('trapezoid', [2, 2], [2, 0]), ...strip(-2, 3, 'A'), ...strip(1, 3, 'A')]),
  picture({
    id: 'floor-rocket', name: 'Flat Rocket', level: 2,
    blurb: 'Three, two, one, blast off across the living room!',
    tip: 'Lay orange scarves under it for flames.',
  }, [...grid(-1, 0, ['ww', 'ss', 'ss']), ...strip(-1, 3, 'M'), ...strip(-0.5, 3 + H, 'A'), ...strip(-0.5, -H, 'W'),
    ...[1, -1].flatMap((s) => {
      const e = 1 + H;
      return [tile('triangle', at([s, 0]), at([s, 1]), at([s * e, 0.5])), tile('triangle', at([s, 0]), at([s * e, 0.5]), at([s * e, -0.5]))];
    })]),
];
