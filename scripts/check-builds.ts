// node scripts/check-builds.ts            every build in src/builds/index.ts
// node scripts/check-builds.ts <id>       one build, with every step
// node scripts/check-builds.ts <file.ts>  every build that a file exports
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Build } from '../src/geom/types.ts';
import { analyze, signature } from '../src/geom/analyze.ts';
import { stepText } from '../src/geom/words.ts';
import { lint } from '../src/builds/lint.ts';

const arg = process.argv[2];
const file = arg && existsSync(arg) ? resolve(arg) : null;
const load = async (path: string) => {
  const mod = await import(pathToFileURL(path).href) as Record<string, unknown>;
  return Object.values(mod).flat().filter((b): b is Build => !!b && typeof b === 'object' && 'panels' in b);
};
const all = await load(resolve(import.meta.dirname, '../src/builds/index.ts'));
let list = file ? await load(file) : arg ? all.filter((b) => b.id === arg) : all;
list = [...new Set(list)];
if (!list.length) { console.error(`No build found for "${arg}". Ids: ${all.map((b) => b.id).join(', ')}`); process.exit(1); }

const pool = new Map([...all, ...list].map((b) => [b.id, b]));
let bad = 0;
for (const b of list) {
  const a = analyze(b.panels), errors = [...a.errors, ...lint(b)];
  const sig = signature(b.panels);
  for (const o of pool.values()) if (o.id !== b.id && signature(o.panels) === sig) errors.push(`Same shape as "${o.id}".`);
  const tiles = Object.entries(a.needs).filter(([, n]) => n).map(([s, n]) => `${n} ${s}`).join(', ');
  console.log(`${errors.length ? 'FAIL' : 'ok  '} ${b.id} (${b.category}, level ${b.level}): ${b.panels.length} tiles, ${a.size.w} x ${a.size.d} x ${a.size.h} in, ${a.steady.filter((s) => !s).length} unsteady steps`);
  console.log(`       ${tiles}`);
  for (const e of errors) console.log(`       - ${e}`);
  if (arg && !file) b.panels.forEach((_, i) => console.log(`       ${String(i + 1).padStart(2)}. ${a.steady[i] ? '      ' : '(hold)'} ${stepText(b, i)}`));
  if (errors.length) bad++;
}
console.log(`${list.length - bad} of ${list.length} builds pass.`);
process.exit(bad ? 1 : 0);
