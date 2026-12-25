// Extra steps where a helper holds the build, by step number (from 1).
// analyze() lets the floor hold a tile down. A separate force check, where the floor only pushes up and
// tiles can slide, found these steps. Redo them if the tiles or the order of a build change.
export const HOLDS: Record<string, number[]> = {
  'obstacle-course': [23],
  snail: [13],
};
