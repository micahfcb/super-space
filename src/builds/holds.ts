// Extra steps where a helper holds the build, by step number (from 1).
// analyze() lets the floor hold a tile down. A separate force check, where the floor only pushes up and
// tiles can slide, found these steps. Redo them if the tiles or the order of a build change.
export const HOLDS: Record<string, number[]> = {
  'big-fish': [2, 4, 5, 8, 10, 11],
  snail: [13],
};
