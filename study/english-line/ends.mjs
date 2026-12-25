// Is the program right about the end? The main result rests on its word alone, so 78 of its answers are read by eye (NOTES.md, 4): all that it does
// not call "kept", and 40 of the others, 20 from each arm, drawn by the seed. They are shown in one shuffled order, without the arm and the answer.
//   npm run build:lib
//   node study/english-line/ends.mjs list    prints them; the decisions go into ends.json as [{ k, end: "kept" | "less exact" | "left out" | "changed", why? }]
//   node study/english-line/ends.mjs         compares the decisions with the program
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareRewrite } from '../../lib/index.js';
import { dice, SEED, shuffle } from '../rewrites/call.mjs';
import { alerts, ARMS, MODELS, officialOf } from './make.mjs';

const all = Object.keys(ARMS).flatMap((arm) =>
  alerts.flatMap(({ n }) =>
    MODELS.map((model) => {
      const text = readFileSync(ARMS[arm](model, n), 'utf8').trim();
      const fact = compareRewrite(officialOf(n), text, { language: 'en' }).facts.find((f) => f.kind === 'end');
      return { arm, model, n, text, program: fact?.outcome, official: fact?.official.map((s) => s.text).join(' | ') };
    }).filter((t) => t.program),
  ),
);
const roll = dice(SEED);
const kept = (arm) => shuffle(all.filter((t) => t.arm === arm && t.program === 'kept'), roll).slice(0, 20);
const texts = shuffle([...all.filter((t) => t.program !== 'kept'), ...Object.keys(ARMS).flatMap(kept)], roll);
if (process.argv[2] === 'list')
  for (const [k, t] of texts.entries()) console.log(`### ${k + 1} alert ${t.n}, its end: ${t.official.replace(/\s+/g, ' ')}\n${t.text}\n`);
else {
  const read = new Map(JSON.parse(readFileSync(join(import.meta.dirname, 'ends.json'), 'utf8')).map((d) => [d.k, d]));
  const apart = texts.flatMap((t, k) => (read.get(k + 1)?.end === t.program ? [] : [{ k: k + 1, arm: t.arm, model: t.model, n: t.n, program: t.program, read: read.get(k + 1)?.end }]));
  console.log(`${texts.length} read, ${texts.length - apart.length} alike`);
  console.log(apart);
}
