# How to add a build

1. Open the category file (`forts.ts`, `homes.ts`, `space.ts`, `vehicles.ts`, `animals.ts`, `play.ts`) and add an object to its array.
   Wrap the tiles in `ordered([...])`: it sorts them into a safe build order. Without it, your own order is used. Do not reorder its result by hand.
2. Run `node scripts/check-builds.ts <id>` (errors and every step in words), then `node scripts/check-builds.ts` (all, with duplicates).
3. Look at it: `node scripts/sheet.ts /tmp/sheet.png <id>` draws the best view, the back, and a view from above.
4. Run `node scripts/sturdy.ts <id>`: the grade, the weakest spot, and the tiles or moves that help most. Aim for `solid` or `steady`.
5. Run `node scripts/sturdy.ts --write` after any change to tiles. It saves the grades and the best build order. Then run `npm test`.

**Units:** 1 = 20 in. Front is +z, right is +x, up is +y, the floor is y = 0. `view: 0` looks at the front, `90` at the right side.
**Set:** 10 square, 2 window, 6 triangle, 4 trapezoid, 1 rectangle, 1 door. Max height 4. A grand build uses 20 to 24 tiles and lets a child in.
**Levels:** 1 is up to 10 tiles, 2 is up to 18, 3 is bigger or tall. A person must see the thing from its outline alone, or pick another name.

## Helpers (`src/geom/lib.ts`)

- `wall(corner, 'x' | 'z' | direction, rows)` and `box({ x, y, z, w, d, front, back, left, right })` draw walls with letters, top row first:
  `s` square, `w` window, `.` nothing, `D` door, `R` rectangle. Standing tall: `['|', 'D']`. On its side: `['D-']`.
- `flat(x, y, z, shape?, 'x' | 'z')` lid or floor. `tile(shape, ...corners)` any tile, corners in any order.
- `ngon(n, cx, y, cz)` gives polygon corners, `ring(corners, ['sw', 'D', ''])` gives its walls (bottom tile first).
- `move`, `turn(panels, degrees, cx, cz)`, `mirrorX`, `mirrorZ`. Heights: `TRI_H` 0.866, `PYR4` 0.7071, `PYR5` 0.5257, `PYR3` 0.8165.

## Proven modules

| Module | Tiles | Height |
|---|---|---|
| `box` 1x1, 1 high (open top is fine) | 4 squares | 1 |
| `pyramid(cell(x, y, z))` roof on 1x1; `[side]` skips one of 4 triangles and stays stiff | 4 (or 3) triangles | 0.71 |
| `pyramid(ngon(5, cx, y, cz))` on a 5-sided `ring` | 5 triangles | 0.53 |
| `frustum(x, y, z)` 2x2 to 1x1; `flare: true` opens upward like a rook; `skip: ['front']` makes a gate | 4 (or 3) trapezoids | 0.71 |
| Big pyramid: `frustum(0, 0, 0)` + `pyramid(cell(0.5, PYR4, 0.5))` | 4 trapezoids, 4 triangles | 1.41 |
| `hipRoof(x, y, z, 2)` over 2x1 / `hipRoof(x, y, z, 3)` over 3x1 | 2 trapezoids + 2 / + 6 triangles | 0.71 |
| `gable` tent roof over 1 wide; needs at least one end triangle | 2 squares per unit + 1 or 2 triangles | 0.87 |
| `cupola4` dome on an 8-sided base | 5 squares, 4 triangles | 0.71 |
| `wedge(x, y, z, dir, under?)` beak, snout or tail on a box | 1 or 2 squares, 2 triangles | 1 |
| Car cabin: 2 upright trapezoids, 2 sloping windows, 1 lid (see `road-trip-car`) | 5 | 0.87 |
| Fin: a square on the floor, joined to a corner seam. Flat tiles on the floor: flames, feet, a path | 1 each | 1 / 0 |

## Stiff or floppy?

- **Stiff:** a tile whose sides join held tiles (or the floor) in two different directions. Two standing walls in an L. Any closed box corner.
- **Floppy:** one tile standing alone. A flat fence. A flag, single battlement or sign on one side only. A fin that does not touch the floor.
  Six flat triangles round a point (use 2 trapezoids). A gable with no end triangle. Upper walls in one line without a corner.

## Sturdy designs

The rules above ask "can it move at all?". `src/geom/sturdy.ts` asks "how much does it sway when a child bumps it?". Its score is 100 for the
first Twin Tower Castle, which a family built: it stood, and it wobbled. Lower is better: `solid` to 33, `steady` to 62, `gentle` to 95, then `wobbly`.
The numbers come from a model without measured magnets. Trust the order of two designs, not one point more or less.

1. **One tile to spare? Lay it flat on top, over the middle of the longest open stretch.** It ties the front to the back.
   A 3 wide, 2 high box goes from 70 to 49, and from 295 to 53 when its front has a gap at the bottom. Lids on all three cells: 21.
2. **An upper inner wall is the second choice** (3 wide: 70 to 61), equal to a lid when the form is 2 wide, and better when it is 4 wide (130 to 79).
3. **Floor tiles do little for a tall form** (70 to 69). They stop low, light walls from sliding on smooth wood: one tile in the middle takes a
   3 wide, 1 high ring from 262 to 22. A rug or a yoga mat does the same for free. Never spend tiles on a full floor.
4. **Close the U.** Three walls and no front fall open. A lid at the top (45) beats a lid at 20 in (64) and a floor (115).
5. **Finish a tower roof on all sides, or put a lid beside it.** Both missing inner triangles: 67 to 43. One lid over the gate: 67 to 42. Only one of the triangles: 0.
6. **No free upper corners.** A top tile with one free upright side is the weakest spot of most builds. Close the gap next to it or tie its top edge.
7. **Put the long rectangle high, across the join of two parts.** Low walls can have the gaps. The castle moved its back rectangle up, took one square
   out of the low back wall, and made it the lid over the gate: 67 to 41, with the same 21 tiles.
8. **Feet that lean out need a tie.** Tents and flared bases slide apart on smooth wood. Join the feet with a floor tile, or ask for a rug in the `tip`.
9. **Wide beats tall.** A 1 wide tower scores 10 at 40 in and 39 at 60 in. Three high needs a neighbour, a fin, or a wider base.
10. **Order:** close one corner first, then the ring, then the upper walls, then the lid, and the roofs last. `ordered()` does this for you.

## Errors and fixes

- `Floppy ... These can move: tile 9` : join tile 9 to a second side in another direction (add a lid, a side wall, or an end triangle).
- `floats ... The closest side belongs to tile 3, 0.4 in away` : a corner is off. Use the constants, never rounded numbers.
- `touches ... along only part of a side` : slide it to whole 20 in steps, measured along the side.
- `touches the middle of the face` : no magnets there. Move it to an edge, or to the middle of a 40 in side.
- `cuts through` / `lies on the same spot as` : two tiles share space. Look for a wall that is listed twice.
- `can tip over` : widen the base, or move the heavy part over it.
- `Same shape as` : swapping a window for a square does not make a new build. Change the outline.
- `more than 14 words` : a bug in `src/geom/words.ts`, not in your build. Report it.

Tile numbers in messages are step numbers (from 1). Do not change `panels` after `analyze` has seen it: results are remembered.
