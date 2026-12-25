// Rules for the words and labels of a build. The geometry rules are in src/geom/analyze.ts.
import type { Build } from '../geom/types.ts';
import { CATEGORIES } from '../geom/types.ts';
import { stepText } from '../geom/words.ts';

export function lint(b: Build): string[] {
  const out: string[] = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(b.id)) out.push(`Id "${b.id}" is not kebab-case.`);
  if (!b.name || b.name.length > 22) out.push(`Name is ${b.name.length} characters. The most is 22.`);
  if (!b.blurb || b.blurb.length > 90) out.push(`Blurb is ${b.blurb.length} characters. The most is 90.`);
  if (!CATEGORIES.includes(b.category)) out.push(`Unknown category "${b.category}".`);
  if (![1, 2, 3].includes(b.level)) out.push(`Level ${b.level} is not 1, 2 or 3.`);
  b.panels.forEach((_, i) => {
    const t = stepText(b, i);
    if (t.split(/\s+/).length > 14) out.push(`Step ${i + 1} has more than 14 words: "${t}"`);
  });
  return out;
}
