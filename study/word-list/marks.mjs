// The check of this repository, once, on the 420 translations of this study, which no rule was mended with (note 1).
//   npm run build:lib && node study/word-list/marks.mjs   writes marks.json; it stops if that file is there
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MODELS } from '../rewrites/call.mjs';
import { marks } from '../rewrites/the-check.mjs';
import { alerts, FIRST, LISTS } from './make.mjs';

const here = import.meta.dirname;
const at = join(here, 'marks.json');
if (existsSync(at)) throw new Error('marks.json is there: the one run is done');
const info = new Map(JSON.parse(readFileSync(join(FIRST, 'alerts.json'), 'utf8')).map((a) => [a.n, a]));
// As in the first study: a time, a number or a place, changed or not in the official text. The Spanish words for the level do not count.
const points = (m) => !['phone', 'advice', 'level'].includes(m.fact) && ['changed', 'not in the official text'].includes(m.verdict);
const list = [];
let read = 0;
for (const set of Object.keys(LISTS))
  for (const { n } of alerts) {
    const official = readFileSync(join(FIRST, 'prompts/B', `${n}.txt`), 'utf8').split('\n\n').slice(1).join('\n\n');
    for (const model of MODELS) {
      const reply = join(here, 'replies', set, model, `${n}.reply.txt`);
      if (!existsSync(reply)) continue;
      read++;
      for (const m of (await marks('B', info.get(n), official, readFileSync(reply, 'utf8'))).filter(points))
        list.push({ list: set, alert: n, model, ...m });
    }
  }
const texts = new Set(list.map((m) => `${m.list} ${m.alert} ${m.model}`)).size;
writeFileSync(at, `${JSON.stringify({ commit: process.argv[2] ?? '', translations: read, marked: texts, marks: list }, null, 2)}\n`);
console.log(`${texts} of ${read} translations are marked, ${list.length} marks`);
for (const m of list) console.log(m.list, m.alert, m.model, m.fact, m.verdict, '|', m.official.replace(/\s+/g, ' ').slice(0, 90), '|', m.rewrite.replace(/\s+/g, ' ').slice(0, 90));
