// The family's own tiles: which sets, which extras, and what they can build.
import { BIG_SET, SHAPES, type Build, type Counts, type Shape } from '../geom/types.ts'
import { SHAPE_NAMES } from '../geom/words.ts'

/** The sets to pick from. The Little Set's counts come from the maker's page, read through a search result. */
export const SETS = {
  big: { name: 'Big Set', tiles: BIG_SET },
  little: { name: 'Little Set', tiles: { square: 10, window: 2, triangle: 4, trapezoid: 0, rectangle: 0, door: 0 } as Counts },
} as const
export type SetId = keyof typeof SETS
export const SET_IDS = Object.keys(SETS) as SetId[]

export interface Owned { sets: Record<SetId, number>; extras: Counts }
export const MOST = 20 // the end of every stepper

export const NO_TILES = Object.fromEntries(SHAPES.map((s) => [s, 0])) as Counts
export const ONE_BIG_SET: Owned = { sets: { big: 1, little: 0 }, extras: NO_TILES }

/** Keeps whole numbers from 0 to MOST. Anything else becomes the default, one Big Set. */
export function cleanOwned(o: Owned): Owned {
  const pick = <K extends string>(from: unknown, or: Record<K, number>): Record<K, number> => {
    const got = (from && typeof from === 'object' ? from : {}) as Record<string, unknown>
    return Object.fromEntries(Object.entries<number>(or).map(([k, n]) => {
      const v = got[k]
      return [k, Number.isInteger(v) && (v as number) >= 0 ? Math.min(v as number, MOST) : n]
    })) as Record<K, number>
  }
  return { sets: pick(o?.sets, ONE_BIG_SET.sets), extras: pick(o?.extras, NO_TILES) }
}

/** Every tile the family has, by shape. */
export function ownedTiles({ sets, extras }: Owned): Counts {
  return Object.fromEntries(SHAPES.map((s) => [
    s, SET_IDS.reduce((sum, id) => sum + sets[id] * SETS[id].tiles[s], extras[s]),
  ])) as Counts
}

export const totalTiles = (counts: Partial<Counts>) => Object.values(counts).reduce((a, b) => a + b, 0)

export function countTiles(build: Build): Counts {
  const counts = { ...NO_TILES }
  for (const p of build.panels) counts[p.shape]++
  return counts
}

/** The tiles a build still needs, by shape. Empty when the inventory is enough. */
export function missingTiles(build: Build, inventory: Counts): Partial<Counts> {
  const needs = countTiles(build)
  return Object.fromEntries(SHAPES.filter((s) => needs[s] > inventory[s]).map((s) => [s, needs[s] - inventory[s]]))
}

/** The builds that this inventory can make. Shapes match exactly: a window does not stand in for a square. */
export function possibleBuilds(builds: Build[], inventory: Counts): Build[] {
  return builds.filter((b) => totalTiles(missingTiles(b, inventory)) === 0)
}

export const shapeWords = (shape: Shape, n: number) => `${SHAPE_NAMES[shape]}${n === 1 ? '' : 's'}`

/** "You need 4 more trapezoids", or the total when several shapes are missing. */
export function needWords(missing: Partial<Counts>): string {
  const kinds = SHAPES.filter((s) => missing[s])
  const n = totalTiles(missing)
  return `You need ${n} more ${kinds.length === 1 ? shapeWords(kinds[0], n) : 'tiles'}`
}
