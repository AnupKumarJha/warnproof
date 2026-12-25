// The check of this repository, once, on the 160 new versions, which no rule was mended with (NOTES.md, 3).
//   npm run build:lib && node study/english-line/marks.mjs COMMIT   writes marks.json; it stops if that file is there
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { marks } from '../rewrites/the-check.mjs';
import { alerts, ARMS, FIRST, MODELS, officialOf } from './make.mjs';

const here = import.meta.dirname;
const at = join(here, 'marks.json');
if (existsSync(at)) throw new Error('marks.json is there: the one run is done');
const read = (name) => JSON.parse(readFileSync(join(here, name), 'utf8'));
const decided = new Map(read('points.json').map((d) => [d.k, d.wrong]));
const wrong = new Set(read('order.json').filter((o) => o.arm === 'with' && decided.get(o.k)).map((o) => `${o.model} ${o.n}`));
const info = new Map(JSON.parse(readFileSync(join(FIRST, 'alerts.json'), 'utf8')).map((a) => [a.n, a]));
// As in the first study: a level, a time, a number or a place, changed or not in the official text.
const points = (m) => !['phone', 'advice'].includes(m.fact) && ['changed', 'not in the official text'].includes(m.verdict);
const list = [];
for (const { n } of alerts)
  for (const model of MODELS)
    for (const m of (await marks('A', info.get(n), officialOf(n), readFileSync(ARMS.with(model, n), 'utf8'))).filter(points))
      list.push({ alert: n, model, wrong: wrong.has(`${model} ${n}`), ...m });
const texts = (is) => new Set(list.filter((m) => m.wrong === is).map((m) => `${m.model} ${m.alert}`)).size;
const all = alerts.length * MODELS.length;
const out = { commit: process.argv[2] ?? '', versions: all, wrong: wrong.size, wrong_noticed: texts(true), right: all - wrong.size, right_marked: texts(false), marks: list };
writeFileSync(at, `${JSON.stringify(out, undefined, 1)}\n`);
console.log(out);
