// Holds the translations of this study to a list, as the page does when a desk has chosen its words, and prints what is marked (NOTES.md, 3).
//   npm run build:lib && node study/word-list/held.mjs
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareRewrite, explainFact, levelWords } from '../../lib/index.js';
import { MODELS } from '../rewrites/call.mjs';
import { alerts, FIRST, LISTS } from './make.mjs';

/** Every translation of one set, held to one list: how many are kept, to mend and to ask about, by the level alone. */
function held(set, list, print) {
  const words = levelWords(['Warning', 'Watch', 'Advisory'].map((level) => LISTS[list][level]).join(','));
  const sum = { translations: 0, kept: 0, mend: 0, ask: 0 };
  for (const { n, event } of alerts) {
    const official = readFileSync(join(FIRST, 'prompts/B', `${n}.txt`), 'utf8').split('\n\n').slice(1).join('\n\n');
    for (const model of MODELS) {
      const file = join(set === 'none' ? join(FIRST, 'replies/B') : join(import.meta.dirname, 'replies', set), model, `${n}.reply.txt`);
      if (!existsSync(file)) continue;
      sum.translations++;
      const facts = compareRewrite(official, readFileSync(file, 'utf8'), { language: 'es', words }).facts.filter((f) => f.kind === 'level');
      const marks = facts.filter((f) => f.weight);
      sum[marks.some((f) => f.weight === 'mend') ? 'mend' : marks.length ? 'ask' : 'kept']++;
      if (print) for (const f of marks) console.log(`  ${n} ${event}, ${model}: ${explainFact(f)}`);
    }
  }
  console.log(`${set === 'none' ? 'without a list' : `written with "${set}"`}, held to "${list}":`, JSON.stringify(sum));
}
for (const list of Object.keys(LISTS)) held(list, list, true);
for (const list of Object.keys(LISTS)) held('none', list, false);
