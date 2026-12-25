# Super Space Builds

Spin 3D forts, rockets and animals, then build them tile by tile with a real 24-panel giant magnetic fort set.

Live at https://micahfcb.github.io/super-space/. It is made for a tablet or a phone. On an iPhone or iPad, open it in Safari and tap **Share → Add to Home Screen** to open it full screen like an app.

**Unofficial fan site, not made by Superspace.** It uses no logo, photo or text from the maker. A grown-up should help with tall builds. Never climb, sit or stand on a build.

## What it does

- **Explore:** pick a design, and turn it around in 3D.
- **All builds:** see every design, by kind, with the easy ones first.
- **Guide:** see which tiles to get, then add one tile per step. A voice reads each step. "Hold it!" shows when the build cannot stand on its own yet.
- **My tiles:** choose your sets and extra tiles. Builds that need more tiles get a lock and show what is missing. You can still watch them in 3D.
- **Settings:** the colour of your tiles, sounds, the voice, and your stars.

The app starts with one 24-panel Big Set, and every design in the app fits it. The tests check the geometry of each one.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page. Vite writes the build id into it. |
| `src/App.tsx` | Connects the screens, the 3D stage, the voice and the saved state. |
| `src/state.ts` | Saved state and links (`#/b/<id>`, `#/b/<id>/build/<step>`). Pure functions. |
| `src/store.js` | Reads and writes one `localStorage` key. |
| `src/sound.ts` | The snap, the fanfare and the voice. No sound files. |
| `src/styles.css` | All styles. Colours, sizes and spacing come from the tokens at the top. |
| `src/components/` | The screens, the tile pictures, the icons, `facts.ts` (plain words) and `inventory.ts` (your sets, and what they can build). |
| `src/stage/` | The 3D room and the tile animations (three.js). It loads after the page. |
| `src/geom/` | Tile shapes, the checks that a build is possible, and the step sentences. |
| `src/builds/` | The designs, one file per category. |
| `public/` | The icons, the font with its license, and the web app manifest. |
| `scripts/icons.sh` | Makes the PNG icons from `public/icons/icon.svg` with macOS `sips`. |
| `tests/` | Node tests. |
| `docs/` | The built site that GitHub Pages serves. Do not edit it by hand. |
| `DESIGN.md` | The design spec and the facts about the tiles. |

## Run locally

```sh
npm install
npm run dev      # opens a local server and prints its address
npm test         # unit tests
npm run build    # checks the types and writes docs/
```

Pages on this computer are silent, so tests disturb nobody. Add `?sound=1` to the address to hear them.

## Publish changes

GitHub Pages serves the `docs/` folder of the `main` branch. To change the app, ask the agent:

```text
/ghp-app <the change> in super-space
```

GitHub takes about a minute to publish. **Settings** in the app shows the build id. When it changes, the device runs the new version.

## Saved data

The app saves the last screen, the step of each build, the stars, your tiles and the settings. They stay in this browser, under the `localStorage` key `super-space:v1`. Nothing is sent anywhere, and the app has no accounts, no tracking and no private data.

If storage is blocked, the app still works until you close it. Safari can delete the data after 7 days without a visit, unless the app is on the Home Screen.

## Credits

The font is Baloo 2, under the SIL Open Font License (`public/fonts/baloo-2-LICENSE`).
