// Shared contract. 1 unit = 20 inches (one short tile side). y is up, the floor is y = 0.
export type Vec3 = [number, number, number];

export const SHAPES = ['square', 'window', 'triangle', 'trapezoid', 'rectangle', 'door'] as const;
export type Shape = (typeof SHAPES)[number];
export type Counts = Record<Shape, number>;

/**
 * One tile. `v` holds its corners in cyclic order:
 * - square, window: 4 corners, every side 1.
 * - triangle: 3 corners, every side 1 (equilateral).
 * - trapezoid: v[0]-v[1] is the long side (2). v[2]-v[3] is the short side (1). The slanted sides are 1.
 * - rectangle, door: v[0]-v[1] is a long side (2), v[1]-v[2] is a short side (1).
 */
export interface Panel { shape: Shape; v: Vec3[] }

export const CATEGORIES = ['forts', 'homes', 'space', 'vehicles', 'animals', 'play', 'pictures', 'places', 'games'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Build {
  id: string;               // kebab-case, unique
  name: string;             // 22 characters or fewer
  category: Category;
  level: 1 | 2 | 3;         // 1 easy, 2 medium, 3 big build
  blurb: string;            // one playful sentence, 90 characters or fewer
  tip?: string;             // optional extra with things from home ("Tape on paper-plate wheels")
  panels: Panel[];          // the order IS the build order: one tile per step
  view?: number;            // best camera direction in degrees: 0 looks at the +z side, 90 at the +x side
}

/** The Big Set (24 panels). */
export const BIG_SET: Counts = { square: 10, window: 2, triangle: 6, trapezoid: 4, rectangle: 1, door: 1 };

/** A magnetic seam: two tiles share the 20-inch segment p-q. */
export interface Joint { a: number; b: number; p: Vec3; q: Vec3 }

export interface Analysis {
  needs: Counts;
  joints: Joint[];
  steady: boolean[];        // steady[i]: does it stand on its own after step i (0-based)? false = a helper holds it
  size: { w: number; d: number; h: number }; // inches, rounded
  errors: string[];         // empty for a build that works with real tiles
}
