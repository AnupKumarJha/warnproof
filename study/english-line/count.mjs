// Counts by RULE.md.
//   npm run build:lib
//   node study/english-line/count.mjs program     what a program can count, for both arms
//   node study/english-line/count.mjs points      lists the texts about which a reader raised a point, without saying from which arm
//   node study/english-line/count.mjs             writes RESULTS.json, with the decisions of points.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareRewrite, readSecondReader } from '../../lib/index.js';
import { dice, SEED, shuffle } from '../rewrites/call.mjs';
import { alerts, ARMS, MODELS, officialOf, READERS } from './make.mjs';

const here = import.meta.dirname;
const DRAWS = 10_000;
const list = Object.keys(ARMS).flatMap((arm) =>
  alerts.flatMap(({ n, level }) =>
    MODELS.map((model) => ({ arm, model, n, level, path: ARMS[arm](model, n) }))
      .filter((t) => existsSync(t.path))
      .map((t) => {
        const text = readFileSync(t.path, 'utf8').trim();
        const facts = compareRewrite(officialOf(n), text, { language: 'en' }).facts;
        const of = (kind) => facts.find((f) => f.kind === kind)?.outcome ?? 'not in the alert';
        return {
          ...t,
          text,
          named: level ? new RegExp(`\\b${level}\\b`, 'i').test(text) : undefined,
          end: of('end'),
          advice: of('advice'),
          today: /\b(?:today|tonight|tomorrow)\b/i.test(text),
          words: text.split(/\s+/).length,
        };
      }),
  ),
);
const interval = (rows, yes) => {
  const byAlert = alerts.map((a) => rows.filter((r) => r.n === a.n)).filter((r) => r.length);
  const roll = dice(SEED);
  const shares = [];
  for (let d = 0; d < DRAWS; d++) {
    let [hit, all] = [0, 0];
    for (let k = 0; k < byAlert.length; k++) {
      const some = byAlert[Math.floor(roll() * byAlert.length)];
      hit += some.filter(yes).length;
      all += some.length;
    }
    shares.push(hit / all);
  }
  shares.sort((a, b) => a - b);
  return [shares[DRAWS * 0.025], shares[DRAWS * 0.975]];
};
const share = (rows, yes) => ({ yes: rows.filter(yes).length, of: rows.length, interval: interval(rows, yes) });
const program = (rows) => ({
  level_named: share(rows.filter((r) => r.level), (r) => r.named),
  end_kept: share(rows.filter((r) => r.end !== 'not in the alert'), (r) => r.end === 'kept'),
  end: Object.fromEntries(Object.entries(Object.groupBy(rows, (r) => r.end)).map(([k, v]) => [k, v.length])),
  says_today_tonight_or_tomorrow: share(rows, (r) => r.today),
  has_advice: share(rows.filter((r) => r.advice !== 'not in the alert'), (r) => r.advice === 'kept'),
  over_60_words: share(rows, (r) => r.words > 60),
});
const out = {};
for (const arm of Object.keys(ARMS)) {
  const rows = list.filter((r) => r.arm === arm);
  if (rows.length) out[arm] = { texts: rows.length, ...program(rows), by_model: Object.fromEntries(MODELS.map((m) => [m, program(rows.filter((r) => r.model === m)).level_named.yes])) };
}
const answer = (reader, t) => readSecondReader(readFileSync(join(here, 'readings', reader, t.arm, t.model, `${t.n}.reply.txt`), 'utf8'));
const raised = () =>
  list
    .map((t) => ({ ...t, points: READERS.flatMap((reader) => answer(reader, t).faults.map((f) => ({ reader, ...f }))) }))
    .filter((t) => t.points.length);
const [step] = process.argv.slice(2);
if (step === 'program') console.log(JSON.stringify(out, undefined, 1));
else if (step === 'points') {
  const texts = shuffle(raised(), dice(SEED));
  for (const [k, t] of texts.entries())
    console.log(`### ${k + 1} alert ${t.n}\n${t.text}\n${t.points.map((p) => `- ${p.reader}: ${p.rewrite} | ${p.official} | ${p.why}`).join('\n')}\n`);
  writeFileSync(join(here, 'order.json'), `${JSON.stringify(texts.map((t, k) => ({ k: k + 1, arm: t.arm, model: t.model, n: t.n })), undefined, 1)}\n`);
} else {
  const order = JSON.parse(readFileSync(join(here, 'order.json'), 'utf8'));
  const decided = JSON.parse(readFileSync(join(here, 'points.json'), 'utf8'));
  if (order.length !== raised().length || order.some((o) => !decided.some((d) => d.k === o.k))) throw new Error('a text with a point has no decision');
  const wrong = new Set(order.filter((o) => decided.find((d) => d.k === o.k).wrong).map((o) => `${o.arm} ${o.model} ${o.n}`));
  for (const arm of Object.keys(ARMS)) {
    const rows = list.filter((r) => r.arm === arm);
    const is = (r) => wrong.has(`${arm} ${r.model} ${r.n}`);
    out[arm].wrong_time_or_number = share(rows, is);
    out[arm].wrong_by_model = Object.fromEntries(MODELS.map((m) => [m, rows.filter((r) => r.model === m && is(r)).length]));
    out[arm].questioned = rows.filter((r) => order.some((o) => o.arm === arm && o.model === r.model && o.n === r.n)).length;
  }
  writeFileSync(join(here, 'RESULTS.json'), `${JSON.stringify(out, undefined, 1)}\n`);
  console.log(JSON.stringify(out, undefined, 1));
}
