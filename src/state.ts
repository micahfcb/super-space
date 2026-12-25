// Saved state and hash routes. Pure functions, so tests can run them in Node.
import type { Build } from './geom/types.ts'
import { THEMES, type ThemeId } from './stage/types.ts'
import { createStore } from './store.js'
import { ONE_BIG_SET, cleanOwned, type Owned } from './components/inventory.ts'

export interface Saved {
  build: string                  // the last build on screen
  guiding: boolean               // true when the last screen was the guide
  steps: Record<string, number>  // tiles placed so far, per build
  built: string[]                // builds with a star
  theme: ThemeId
  owned: Owned                   // the family's sets and extra tiles
  sound: boolean
  voice: boolean
  muted: boolean                 // the guide's quick mute, over both sound and voice
}

/** The family owns the grey set, so grey is the default. */
export const DEFAULTS: Saved = {
  build: '', guiding: false, steps: {}, built: [], theme: 'charcoal', owned: ONE_BIG_SET,
  sound: true, voice: true, muted: false,
}

/** Keeps only fields with the right type, so an old or edited save never breaks the app. */
export function validate(s: Saved): Saved {
  const steps = Object.entries(s.steps && typeof s.steps === 'object' ? s.steps : {})
    .filter(([, n]) => Number.isInteger(n) && n > 0)
  const flag = (v: unknown, or: boolean) => (typeof v === 'boolean' ? v : or)
  return {
    build: typeof s.build === 'string' ? s.build : '',
    guiding: flag(s.guiding, false),
    steps: Object.fromEntries(steps),
    built: Array.isArray(s.built) ? [...new Set(s.built.filter((id) => typeof id === 'string'))] : [],
    theme: THEMES.includes(s.theme) ? s.theme : DEFAULTS.theme,
    owned: cleanOwned(s.owned),
    sound: flag(s.sound, true),
    voice: flag(s.voice, true),
    muted: flag(s.muted, false),
  }
}

export const store = createStore(DEFAULTS, { validate })

export const soundOn = (s: Saved) => s.sound && !s.muted
export const voiceOn = (s: Saved) => s.voice && !s.muted

/** Settings show what you hear. So a change there first turns the quick mute into real settings. */
export function setAudio(s: Saved, change: { sound?: boolean; voice?: boolean }): Saved {
  return { ...s, sound: soundOn(s), voice: voiceOn(s), ...change, muted: false }
}

/** The quick mute. When both settings are off, unmuting turns both on, so the button always does something. */
export function toggleMute(s: Saved): Saved {
  if (soundOn(s) || voiceOn(s)) return { ...s, muted: true }
  return s.sound || s.voice ? { ...s, muted: false } : { ...s, muted: false, sound: true, voice: true }
}

export function saveStep(s: Saved, id: string, step: number): Saved {
  const { [id]: _, ...rest } = s.steps
  return { ...s, steps: step > 0 ? { ...rest, [id]: step } : rest }
}

/** The finish: a star for the build, and its next run starts from the first tile. */
export function finish(s: Saved, id: string): Saved {
  return { ...saveStep(s, id, 0), built: s.built.includes(id) ? s.built : [...s.built, id] }
}

// ---------- Routes ----------

export type Route =
  | { screen: 'explore'; id: string }
  | { screen: 'all'; id: string }
  | { screen: 'guide'; id: string; step: number; done: boolean }

/** Reads a hash. An unknown build falls back to the first one. No hash means the last place. */
export function parseRoute(hash: string, builds: Build[], saved: Saved): Route {
  const parts = hash.replace(/^#\/?/, '').split('/')
  const known = (id?: string) => builds.find((b) => b.id === id)
  const last = known(saved.build) ?? builds[0]
  if (parts[0] === 'all') return { screen: 'all', id: last.id }
  if (parts[0] === 'b') {
    const build = known(parts[1])
    if (!build) return { screen: 'explore', id: builds[0].id }
    if (parts[2] !== 'build') return { screen: 'explore', id: build.id }
    const total = build.panels.length
    if (parts[3] === 'done') return { screen: 'guide', id: build.id, step: total, done: true }
    const step = Number.parseInt(parts[3] ?? '0', 10) || 0
    return { screen: 'guide', id: build.id, step: Math.min(Math.max(step, 0), total), done: false }
  }
  if (saved.guiding && last.id === saved.build) {
    return { screen: 'guide', id: last.id, step: Math.min(saved.steps[last.id] ?? 0, last.panels.length), done: false }
  }
  return { screen: 'explore', id: last.id }
}

export function routeHash(r: Route): string {
  if (r.screen === 'all') return '#/all'
  if (r.screen === 'explore') return `#/b/${r.id}`
  return `#/b/${r.id}/build/${r.done ? 'done' : r.step}`
}
