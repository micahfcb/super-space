# How to add a build

1. Open the category file (`forts.ts`, `homes.ts`, `space.ts`, `vehicles.ts`, `animals.ts`, `play.ts`) and add an object to its array.
   Wrap the tiles in `ordered([...])`: it sorts them into a safe build order. Without it, your own order is used.
2. Run `node scripts/check-builds.ts <id>` (errors and every step in words), then `node scripts/check-builds.ts` (all, with duplicates).
3. Look at it: `node scripts/sheet.ts /tmp/sheet.png <id>` draws the best view, the back, and a view from above.
4. Run `node --test tests/builds.test.ts tests/geom.test.ts`.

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
