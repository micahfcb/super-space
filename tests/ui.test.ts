import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BIG_SET, type Build, type Counts, type Shape } from '../src/geom/types.ts'
import { heightWords, inOrder, missingTiles, possibleBuilds, gatherWords } from '../src/components/facts.ts'
import { DEFAULTS, finish, parseRoute, routeHash, saveStep, setAudio, soundOn, toggleMute, validate, voiceOn, type Route } from '../src/state.ts'

const make = (id: string, shapes: Shape[], more: Partial<Build> = {}): Build =>
  ({ id, name: id, category: 'homes', level: 1, blurb: '', panels: shapes.map((shape) => ({ shape, v: [] })), ...more })
const hut = make('hut', ['square', 'square', 'window', 'triangle'])
const car = make('car', ['door', 'square'], { category: 'vehicles' })
const builds = [hut, car]

test('routes survive a round trip', () => {
  const all: Route[] = [
    { screen: 'explore', id: 'car' },
    { screen: 'guide', id: 'hut', step: 0, done: false },
    { screen: 'guide', id: 'hut', step: 3, done: false },
    { screen: 'guide', id: 'hut', step: 4, done: true },
  ]
  for (const r of all) assert.deepEqual(parseRoute(routeHash(r), builds, DEFAULTS), r)
})

test('bad links land somewhere sensible', () => {
  assert.deepEqual(parseRoute('#/b/nope/build/2', builds, { ...DEFAULTS, build: 'car' }), { screen: 'explore', id: 'hut' })
  assert.deepEqual(parseRoute('#/b/car/build/99', builds, DEFAULTS), { screen: 'guide', id: 'car', step: 2, done: false })
  assert.deepEqual(parseRoute('#/b/car/build/x', builds, DEFAULTS), { screen: 'guide', id: 'car', step: 0, done: false })
  assert.deepEqual(parseRoute('', builds, { ...DEFAULTS, build: 'gone', guiding: true }), { screen: 'explore', id: 'hut' })
})

test('without a hash, the app opens at the last place', () => {
  const saved = { ...DEFAULTS, build: 'hut', guiding: true, steps: { hut: 2 } }
  assert.deepEqual(parseRoute('', builds, saved), { screen: 'guide', id: 'hut', step: 2, done: false })
  assert.deepEqual(parseRoute('', builds, { ...saved, guiding: false }), { screen: 'explore', id: 'hut' })
})

test('a damaged save is cleaned, and grey is the default tile colour', () => {
  const bad = { build: 7, guiding: 'yes', steps: { hut: 2, car: -1, x: 'a' }, built: ['hut', 'hut', 3], theme: 'pink', sound: false, voice: null, muted: 1 }
  assert.deepEqual(validate(bad as never), { ...DEFAULTS, steps: { hut: 2 }, built: ['hut'], theme: 'charcoal', sound: false })
})

test('finishing gives one star and starts the next run from the first tile', () => {
  const twice = finish(finish(saveStep(DEFAULTS, 'hut', 4), 'hut'), 'hut')
  assert.deepEqual([twice.built, twice.steps], [['hut'], {}])
})

test('the quick mute and the settings agree', () => {
  const muted = toggleMute({ ...DEFAULTS, voice: false })
  assert.deepEqual([soundOn(muted), voiceOn(muted)], [false, false])
  assert.deepEqual([soundOn(toggleMute(muted)), voiceOn(toggleMute(muted))], [true, false])
  const voiceOnly = setAudio(muted, { voice: true })
  assert.deepEqual([soundOn(voiceOnly), voiceOn(voiceOnly)], [false, true])
  assert.ok(soundOn(toggleMute({ ...DEFAULTS, sound: false, voice: false })))
})

test('an inventory says which builds are possible', () => {
  const none = Object.fromEntries(Object.keys(BIG_SET).map((s) => [s, 0])) as Counts
  assert.deepEqual(possibleBuilds(builds, BIG_SET), builds)
  assert.deepEqual(possibleBuilds(builds, { ...BIG_SET, door: 0 }), [hut])
  assert.deepEqual(missingTiles(hut, { ...none, square: 1 }), { square: 1, window: 1, triangle: 1 })
})

test('heights, order and the gather sentence read well', () => {
  assert.deepEqual([12, 20, 34, 40, 60].map(heightWords), ['1 foot tall', '1½ feet tall', '3 feet tall', '3½ feet tall', '5 feet tall'])
  const hard = make('big', ['square'], { level: 3 })
  assert.deepEqual(inOrder([car, hard, hut]).map((b) => b.id), ['hut', 'big', 'car'])
  assert.match(gatherWords(hut), /^Get 2 .*s, 1 .* and 1 .*\.$/)
})
