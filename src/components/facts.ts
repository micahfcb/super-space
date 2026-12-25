// Plain facts about builds: order and words.
import { HOLDS } from '../builds/holds.ts'
import { STURDY } from '../builds/sturdy-data.ts'
import { analyze } from '../geom/analyze.ts'
import { CATEGORIES, SHAPES, type Analysis, type Build, type Category, type Shape } from '../geom/types.ts'
import { countTiles, shapeWords } from './inventory.ts'

export const CATEGORY_NAMES: Record<Category, string> = {
  forts: 'Forts', homes: 'Homes', space: 'Space', vehicles: 'Vehicles', animals: 'Animals', play: 'Play',
  pictures: 'Pictures', places: 'Places', games: 'Games',
}
export const LEVEL_NAMES = { 1: 'Easy', 2: 'Medium', 3: 'Big build' } as const

/** By category, and easy first inside each one. */
export function inOrder(builds: Build[]): Build[] {
  return [...builds].sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.level - b.level)
}

const cache = new Map<Build, Analysis>()
/** analyze() once per build, with the extra steps that need a helper. */
export function facts(build: Build): Analysis {
  let a = cache.get(build)
  if (!a) {
    const found = analyze(build.panels)
    a = { ...found, steady: found.steady.map((ok, i) => ok && !HOLDS[build.id]?.includes(i + 1)) }
    cache.set(build, a)
  }
  return a
}

/** "5 feet tall", "2½ feet tall": inches rounded to the nearest half foot. */
export function heightWords(inches: number): string {
  if (inches < 3) return 'Flat on the floor'
  const halves = Math.max(1, Math.round(inches / 6))
  const text = `${halves > 1 ? Math.floor(halves / 2) : ''}${halves % 2 ? '½' : ''}`
  return `${text} ${halves <= 2 ? 'foot' : 'feet'} tall`
}

export const tileWords = (shape: Shape, n: number) => `${n} ${shapeWords(shape, n)}`

/** The first guide step, read aloud: "Get 4 squares, 1 window and 4 triangles." */
export function gatherWords(build: Build): string {
  const counts = countTiles(build)
  const parts = SHAPES.filter((s) => counts[s]).map((s) => tileWords(s, counts[s]))
  const last = parts.pop()
  return `Get ${parts.length ? `${parts.join(', ')} and ` : ''}${last}.`
}

/** True when the finished build still wobbles, by the wobble check. */
export const needsGentleHands = (build: Build) => ['gentle', 'wobbly'].includes(STURDY[build.id]?.grade ?? 'gentle')

/** How the build stands after step n (from 1): a helper holds it, it wobbles a little, or it is steady. */
export function stepHold(build: Build, n: number): 'hold' | 'wobbly' | 'steady' {
  if (!facts(build).steady[n - 1]) return 'hold'
  return STURDY[build.id]?.hold.includes(n) || (n === build.panels.length && needsGentleHands(build)) ? 'wobbly' : 'steady'
}
