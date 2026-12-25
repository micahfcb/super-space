# Super Space Builds: design spec

**Job:** a child opens this to pick a fort and build it with their real tiles, one tile at a time.
**Who:** two young children (some may not read yet) and a parent, on an iPad or iPhone, portrait first.
**Honest promise:** every design can really be built from one 24-panel set. Tests prove the geometry.
This is an unofficial family fan site. Never copy the maker's logo, photos or text. Put no child's name in the app.

## The real product (facts)

- The Big Set, 24 panels: 10 squares, 2 square windows, 6 triangles, 4 trapezoids, 1 rectangle, 1 rectangle window/door.
  (getsuperspace.com/products/the-big-set, through search results, 2026-12-25)
- Sides: squares, windows and triangles 20 in (500 mm). Trapezoid 40 in long side, 20 in short side. Rectangles 40x20 in. Panels are 9 mm thick (makers' FAQ and kit page).
- Triangles are equilateral. Trapezoids are half a hexagon (60 degree corners). Read from product photos.
- Look, from photos: heathered grey felt face (light and dark fibres), a coloured edging strip about 1.6 in wide with a
  fine woven rib along every side, and a smooth plastic corner cap in the same colour, wrapping each corner like a photo
  corner, with a small gap line where it meets the strip. The window is a big rounded-corner hole (about 13x12.5 in,
  slightly wider than tall) in the felt. The door is one tall rounded hole (about 12x32 in). A 40 in side is one long strip.
- Reference photos, not for the repo: /tmp/ssref.ZR2L/*.jpg and *.png
- Magnets are in the edges. Tiles join side to side at any angle, like a hinge. A 40 in side takes two 20 in sides.
  Unverified assumption: up to 3 tiles meet at one seam.
- Panels are light. Nobody climbs, sits or stands on a build.

## Screens

1. **Explore** (first screen). A full-bleed 3D playroom with the finished design. Drag to spin, pinch to zoom. Name, level,
   tile count and real height ("5 feet tall"). Big round previous and next buttons, a filmstrip of 3D thumbnails, category
   chips, and one primary button, "Build it". A grid button opens **All builds** (thumbnails, category chips, easy first).
2. **Guide.** The same 3D room. The unused tiles sit in tidy stacks beside the build. Each step, one tile lifts off its stack, flies
   to its place, and snaps. Shows: the tile to pick up (picture and name), one short sentence, "Hold it" when the build is
   not steady yet, a scrub bar with progress, Back, Play/Pause (plays all steps like a video), and Next (primary, near the
   thumb). A speaker button reads the step aloud. After the last tile: a finish moment, "You built it!", and "Next build".
3. **Settings** sheet: colour of our set, sound, voice, build label, "Unofficial fan site" note, and the safety note for parents.
4. **My tiles** sheet, opened from All builds ("My tiles: 24") and from Settings. Pick sets (Big Set, Little Set) and how many, add
   extra tiles per shape, and see the total and "You can build 66 of 66" live. In All builds, a build that needs more tiles is dimmed with a
   lock and comes after the ones that fit. A tap shows what is missing in place ("You need 4 more trapezoids") and "See it in 3D".
   Previous, next and the filmstrip always show every build.

States: saved in localStorage (last build, step per build, built stars, colour, sound, voice). Reload restores the same place.
WebGL missing: a plain message. Tablet at 840 px and wider: the 3D stage fills the left, and the panel sits on the right.

## Look

- Tone: sunny, chunky, tactile. The product hero is the 3D stage; the UI around it stays quiet.
- Tokens: tangerine #F4511E (primary and key state only, with white 20 px+ bold text), ink #20303A, paper #FFFFFF,
  room wall #DDEBEA, aqua #47C6AE (the edging), sunshine #FFC53D (stars only), muted ink #56666F.
- Shape motif: the tiles. Buttons and chips use clipped-corner tile outlines or trapezoid silhouettes where it helps, not
  identical rounded cards. At most 2 radii.
- Type: Baloo 2 (self-hosted, variable) for everything, 700 for display. At most 5 sizes, at most 3 weights.
- Motion: springy. The signature moment is the same 24 tiles rearranging from one design to the next. Reduced motion: cut to the result.
- Sound: a soft magnetic "clack" on snap, a small fanfare at the finish, spoken steps. A mute toggle.
- One theme only (a sunny playroom); dark mode would hide the product. `color-scheme: light`.

## Contracts

- `src/geom/types.ts`: Build, Panel, Counts, Analysis. `src/stage/types.ts`: Stage, themes.
- `src/geom/analyze.ts`: `analyze(panels: Panel[], inventory?: Counts): Analysis`.
- `src/geom/words.ts`: `stepText(build: Build, i: number): string` (plain words for a 5-year-old, 14 words or fewer) and `SHAPE_NAMES`.
- `src/builds/index.ts`: `BUILDS: Build[]`, from one file per category.
- `src/stage/index.ts`: `createStage(canvas, options): Stage`.

## What makes a build valid (tests enforce this)

1. Counts stay within the set. Each tile has the exact shape. Tiles meet only along whole 20 in segments of their sides.
2. No tile cuts through or overlaps another. Nothing is below the floor.
3. Every tile, in build order, touches the floor or joins a tile already placed. The finished build is one connected piece,
   unless the design is on purpose a scene of separate standing parts (each part must pass on its own).
4. The finished build is rigid: tiles are rigid plates, seams are free hinges, floor contacts do not slide. The hinge Jacobian has
   no free motion left. So nothing flaps, sags or depends on magnet stiffness.
5. The centre of mass is above the footprint, with a margin.
6. At most 3 tiles at one seam. At most 80 in tall. Two builds are never the same shape.

## Decisions

- 2026-12-25: Tier 2 (three.js, over 800 lines). Repo `super-space`, account micahfcb. Not listed on the games page: it is a guide.
- 2026-12-25: first release has 10 builds, then more by category. Later: "My tiles" (choose sets, unlock builds).
- 2026-12-25: the family's own set is the grey one. The default theme is `charcoal`: grey ribbed edging and grey corner caps on grey heathered felt. This replaces teal as the default everywhere. Aqua stays only as a UI token if it still fits.
- 2026-12-25: three more categories: `pictures` (Floor Pictures, flat on the floor), `places` (Famous Places), `games` (Games). Target: about 100 builds.
- 2026-12-25: "My tiles" is in. The default is one Big Set, also for older saves, so nothing is locked. Shapes match exactly: a window does not
  stand in for a square. The Little Set (10 squares, 2 windows, 4 triangles) comes from the maker's page through a search result.
  Add-on packs have no name in the app, because their contents are not verified. The stage still holds the 24 tiles of one Big Set.
- 2026-12-25: nine categories. The chip rows scroll, always cut one chip as a hint, and leave out a category without builds.
- 2026-12-25: a second force check (floor pushes up only, friction 0.4) removed Moon Lander, Courtyard Castle and Giant Robot, and added `src/builds/holds.ts`. 113 builds.

## Real-tile feedback (the only ground truth we have)

- 2026-12-25, Twin Tower Castle, first version (20 tiles, back wall open in the upper middle), built by the family with real tiles. The tower
  over the long rectangle was decently stable. The tower that stands on single squares got wobbly once its triangles were on, and looked as if
  a push from the front could send it over backward. A square in the open spot at the back made it better, "stable-ish", still a little wobbly.
- More from the same build: it stands, and stayed up until a child broke it on purpose. It wobbles when children touch it a little, and it feels as if it
  might fall if a child builds it alone or if the connections are not lined up. The parent's view: the bottom and the top do not keep it rigid.
- The floor under it: engineered wood, flat, hard and smooth. No rug.
- Policy from the parent: some wobble is fine, so no build is cut for it. Make the same design sturdier with the tiles we have, then improve the order, then
  say "gentle hands". Tiles are scarce: 1 or 2 bracing tiles per build, 3 only for the tallest, and never a full floor by default.
- `src/geom/sturdy.ts` is set up against these reports. It is a model without measured magnets: new real reports go here first, and the model follows them.
- Maker's tips (getsuperspace.com/pages/tips-guides, through search results): start with a floor for the best stability, build the walls
  around it, and line up the clips. A third party sells printed clips for corners and roofs, a sign that these seams are the weak point.
- 2026-12-25 (corrects the grey decision above): the family's set is the sand one. The default theme is `sand`.
- 2026-12-25, sturdier pass: the model rated 33 builds weak, so all 33 were redesigned with few or no extra tiles, and the build order of every build was
  searched. Now 69 solid, 41 steady, 3 gentle, 0 wobbly (model grades, not tested with real tiles). The gentle ones show "Gentle hands" in the app.
- After any change to tiles: run `node scripts/sturdy.ts --write`, then redo `src/builds/holds.ts`.
