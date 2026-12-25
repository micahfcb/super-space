import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BUILDS } from '../src/builds/index.ts'
import { BIG_SET, type Build, type Counts, type Shape } from '../src/geom/types.ts'
import { facts, heightWords, inOrder, gatherWords, needsGentleHands, stepHold } from '../src/components/facts.ts'
import { MOST, ONE_BIG_SET, cleanOwned, missingTiles, needWords, ownedTiles, possibleBuilds, totalTiles } from '../src/components/inventory.ts'
import { createStore } from '../src/store.js'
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

test('a damaged save is cleaned, and sand is the default tile colour', () => {
  const bad = { build: 7, guiding: 'yes', steps: { hut: 2, car: -1, x: 'a' }, built: ['hut', 'hut', 3], theme: 'pink', sound: false, voice: null, muted: 1 }
  assert.deepEqual(validate(bad as never), { ...DEFAULTS, steps: { hut: 2 }, built: ['hut'], theme: 'sand', sound: false })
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

test('sets and extras add up, by shape', () => {
  assert.deepEqual(ownedTiles(ONE_BIG_SET), BIG_SET)
  const both = ownedTiles({ sets: { big: 2, little: 1 }, extras: { ...ONE_BIG_SET.extras, trapezoid: 3 } })
  assert.deepEqual(both, { square: 30, window: 6, triangle: 16, trapezoid: 11, rectangle: 2, door: 2 })
  assert.equal(totalTiles(both), 67)
  assert.equal(totalTiles(ownedTiles({ ...ONE_BIG_SET, sets: { big: 0, little: 1 } })), 16)
})

test('a locked build names what is missing, and a window is not a square', () => {
  const little = ownedTiles({ ...ONE_BIG_SET, sets: { big: 0, little: 1 } })
  const tower = make('tower', [...Array<Shape>(11).fill('square'), 'window'])
  assert.deepEqual(possibleBuilds([hut, car, tower], little), [hut])
  assert.equal(needWords(missingTiles(tower, little)), 'You need 1 more square')
  const ramp = make('ramp', ['trapezoid', 'trapezoid', 'door'])
  assert.equal(needWords(missingTiles(ramp, { ...little, door: 1 })), 'You need 2 more trapezoids')
  assert.equal(needWords(missingTiles(ramp, little)), 'You need 3 more tiles')
})

test('one Big Set can make every design', () => {
  assert.equal(possibleBuilds(BUILDS, ownedTiles(ONE_BIG_SET)).length, BUILDS.length)
})

test('an old save gets one Big Set and keeps the rest', () => {
  const old = JSON.stringify({ build: 'hut', guiding: false, steps: {}, built: ['hut'], theme: 'teal', sound: true, voice: false, muted: false })
  const storage = { getItem: () => old, setItem() {}, removeItem() {} }
  const s = createStore(DEFAULTS, { storage: storage as never, validate }).load()
  assert.deepEqual([s.owned, s.built, s.theme, s.voice], [ONE_BIG_SET, ['hut'], 'teal', false])
  assert.deepEqual(cleanOwned({ sets: { big: 0, little: 999 }, extras: { door: -1, square: 2.5, window: 3 } } as never),
    { sets: { big: 0, little: MOST }, extras: { ...ONE_BIG_SET.extras, window: 3 } })
})

test('heights, order and the gather sentence read well', () => {
  assert.equal(heightWords(0), 'Flat on the floor')
  assert.deepEqual([12, 20, 34, 40, 60].map(heightWords), ['1 foot tall', '1½ feet tall', '3 feet tall', '3½ feet tall', '5 feet tall'])
  const hard = make('big', ['square'], { level: 3 })
  assert.deepEqual(inOrder([car, hard, hut]).map((b) => b.id), ['hut', 'big', 'car'])
  assert.match(gatherWords(hut), /^Get 2 .*s, 1 .* and 1 .*\.$/)
})

test('the wobble labels follow the checks', () => {
  for (const b of BUILDS) {
    const last = stepHold(b, b.panels.length)
    assert.equal(last === 'steady', !needsGentleHands(b), b.id)
    facts(b).steady.forEach((ok, i) => ok || assert.equal(stepHold(b, i + 1), 'hold', `${b.id} step ${i + 1}`))
  }
})
