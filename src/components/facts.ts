// Plain facts about builds: order, words, and what an inventory can make.
import { analyze } from '../geom/analyze.ts'
import { CATEGORIES, SHAPES, type Analysis, type Build, type Category, type Counts, type Shape } from '../geom/types.ts'
import { SHAPE_NAMES } from '../geom/words.ts'

export const CATEGORY_NAMES: Record<Category, string> = {
  forts: 'Forts', homes: 'Homes', space: 'Space', vehicles: 'Vehicles', animals: 'Animals', play: 'Play',
}
export const LEVEL_NAMES = { 1: 'Easy', 2: 'Medium', 3: 'Big build' } as const

/** By category, and easy first inside each one. */
export function inOrder(builds: Build[]): Build[] {
  return [...builds].sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.level - b.level)
}

const cache = new Map<Build, Analysis>()
/** analyze() once per build. */
export function facts(build: Build): Analysis {
  let a = cache.get(build)
  if (!a) cache.set(build, (a = analyze(build.panels)))
  return a
}

/** "5 feet tall", "2½ feet tall": inches rounded to the nearest half foot. */
export function heightWords(inches: number): string {
  const halves = Math.max(1, Math.round(inches / 6))
  const text = `${halves > 1 ? Math.floor(halves / 2) : ''}${halves % 2 ? '½' : ''}`
  return `${text} ${halves <= 2 ? 'foot' : 'feet'} tall`
}

export function countTiles(build: Build): Counts {
  const counts = Object.fromEntries(SHAPES.map((s) => [s, 0])) as Counts
  for (const p of build.panels) counts[p.shape]++
  return counts
}

export const tileWords = (shape: Shape, n: number) => `${n} ${SHAPE_NAMES[shape]}${n === 1 ? '' : 's'}`

/** The first guide step, read aloud: "Get 4 squares, 1 window and 4 triangles." */
export function gatherWords(build: Build): string {
  const counts = countTiles(build)
  const parts = SHAPES.filter((s) => counts[s]).map((s) => tileWords(s, counts[s]))
  const last = parts.pop()
  return `Get ${parts.length ? `${parts.join(', ')} and ` : ''}${last}.`
}

// ---------- Hook for the "My tiles" screen (not built yet) ----------

/** The tiles a build still needs, by shape. Empty when the inventory is enough. */
export function missingTiles(build: Build, inventory: Counts): Partial<Counts> {
  const needs = countTiles(build)
  return Object.fromEntries(SHAPES.filter((s) => needs[s] > inventory[s]).map((s) => [s, needs[s] - inventory[s]]))
}

/** The builds that this inventory can make. Shapes match exactly: a window does not stand in for a square. */
export function possibleBuilds(builds: Build[], inventory: Counts): Build[] {
  return builds.filter((b) => Object.keys(missingTiles(b, inventory)).length === 0)
}
