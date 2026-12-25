import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDS } from '../src/builds/index.ts';
import { lint } from '../src/builds/lint.ts';
import { analyze, signature } from '../src/geom/analyze.ts';
import { CATEGORIES } from '../src/geom/types.ts';

for (const b of BUILDS) test(`${b.id} works with the real tiles`, () => assert.deepEqual([...analyze(b.panels).errors, ...lint(b)], []));

test('ids, names and shapes are all different', () => {
  for (const key of [(b: typeof BUILDS[0]) => b.id, (b: typeof BUILDS[0]) => b.name, (b: typeof BUILDS[0]) => signature(b.panels)]) {
    const seen = new Map<string, string>();
    for (const b of BUILDS) {
      assert.ok(!seen.has(key(b)), `${b.id} is the same as ${seen.get(key(b))}`);
      seen.set(key(b), b.id);
    }
  }
});

test('every category and level has a build, and at least 3 are grand', () => {
  for (const c of CATEGORIES) assert.ok(BUILDS.some((b) => b.category === c), c);
  for (const l of [1, 2, 3]) assert.ok(BUILDS.some((b) => b.level === l), `level ${l}`);
  assert.ok(BUILDS.filter((b) => b.panels.length >= 20).length >= 3);
});

test('fast enough for a phone', () => {
  const big = BUILDS.reduce((a, b) => (b.panels.length > a.panels.length ? b : a));
  for (let i = 0; i < 5; i++) analyze([...big.panels]);
  const t = performance.now();
  for (let i = 0; i < 5; i++) analyze([...big.panels]); // a new array skips the memory
  const ms = (performance.now() - t) / 5;
  assert.ok(ms < 60, `${ms.toFixed(1)} ms`); // target 20 ms on a Mac; the margin is for busy machines
});

test('extra hold steps point at real steps', async () => {
  const { HOLDS } = await import('../src/builds/holds.ts');
  for (const [id, steps] of Object.entries(HOLDS)) {
    const build = BUILDS.find((b) => b.id === id);
    assert.ok(build, `${id} is not a build`);
    for (const n of steps) assert.ok(n >= 1 && n < build.panels.length, `${id} has no step ${n}`);
  }
});
