// Counts by RULE.md.
//   npm run build:lib
//   node study/new-alerts/count.mjs program        what a program can count
//   node study/new-alerts/count.mjs list           the versions to decide about, in a shuffled order, without the request; writes order.json
//   node study/new-alerts/count.mjs                writes RESULTS.json, with the decisions of points.json
//   node study/new-alerts/count.mjs marks COMMIT   the check of this repository on all versions, once; writes marks.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareRewrite, readSecondReader } from '../../lib/index.js';
import { dice, folder, SEED, shuffle } from '../rewrites/call.mjs';
import { marks } from '../rewrites/the-check.mjs';
import { alerts, ARMS, MODELS, READERS } from './draw.mjs';

const DRAWS = 10_000;
const at = (name) => join(folder, name);
const write = (name, value) => writeFileSync(at(name), `${JSON.stringify(value, undefined, 1)}\n`);
const read = (name) => JSON.parse(readFileSync(at(name), 'utf8'));
const all = alerts();

/** Does the text hold the hour at which the alert was issued? */
const holdsHourOfIssue = (official, text) => {
  const [, h, m] = official.match(/issued \w+ \d+ at (\d+):(\d+)[AP]M/) ?? [];
  return h !== undefined && new RegExp(m === '00' ? `\\b0?${h}(?::00)?\\s*[ap]\\.?m` : `\\b0?${h}:${m}(?!\\d)`, 'i').test(text);
};
const versions = all.flatMap(({ n, level, official }) =>
  ARMS.flatMap((arm) =>
    MODELS.map((model) => {
      const text = readFileSync(at(`replies/${arm}/${model}/${n}.reply.txt`), 'utf8').trim();
      const fact = (kind) => compareRewrite(official, text, { language: 'en' }).facts.find((f) => f.kind === kind && f.official.length);
      return {
        id: `${arm} ${model} ${n}`,
        ...{ arm, model, n, official, text },
        named: ['Warning', 'Watch', 'Advisory'].includes(level) ? new RegExp(`\\b${level}\\b`, 'i').test(text) : undefined,
        end: fact('end')?.outcome,
        advice: fact('advice')?.outcome,
        today: /\b(?:today|tonight|tomorrow)\b/i.test(text),
        hour_of_issue: holdsHourOfIssue(official, text),
        words: text.split(/\s+/).length,
      };
    }),
  ),
);

/** 95%, from drawing whole alerts again. */
const interval = (of) => {
  const roll = dice(SEED);
  const list = [];
  for (let d = 0; d < DRAWS; d++) list.push(of(all.map(() => all[Math.floor(roll() * all.length)].n)));
  list.sort((a, b) => a - b);
  return [list[DRAWS * 0.025], list[DRAWS * 0.975]].map((x) => Number(x.toFixed(4)));
};
function shares(among, yes) {
  const rows = versions.filter(among);
  const part = (arm) => (ns) => {
    let [hit, count] = [0, 0];
    for (const n of ns)
      for (const r of byAlert.get(n) ?? [])
        if (r.arm === arm) {
          count++;
          if (yes(r)) hit++;
        }
    return hit / count;
  };
  const byAlert = Map.groupBy(rows, (r) => r.n);
  const [plain, mended] = ARMS.map(part);
  const one = (arm, of) => {
    const mine = rows.filter((r) => r.arm === arm);
    return { yes: mine.filter(yes).length, of: mine.length, interval: interval(of), by_model: Object.fromEntries(MODELS.map((m) => [m, mine.filter((r) => r.model === m && yes(r)).length])) };
  };
  return { plain: one('plain', plain), mended: one('mended', mended), mended_minus_plain: interval((ns) => mended(ns) - plain(ns)) };
}
const every = () => true;
const program = () => ({
  the_end_kept_exactly: shares((r) => r.end, (r) => r.end === 'kept'),
  the_level_named: shares((r) => r.named !== undefined, (r) => r.named),
  some_advice_kept: shares((r) => r.advice, (r) => r.advice === 'kept'),
  says_today_tonight_or_tomorrow: shares(every, (r) => r.today),
  holds_the_hour_of_issue: shares(every, (r) => r.hour_of_issue),
  over_60_words: shares(every, (r) => r.words > 60),
});

const points = (r) =>
  READERS.flatMap((reader) => readSecondReader(readFileSync(at(`readings/${reader}/${r.arm}/${r.model}/${r.n}.reply.txt`), 'utf8')).faults.map((f) => ({ reader, ...f })));
const listed = () => shuffle(versions.map((r) => ({ ...r, points: points(r) })).filter((r) => r.points.length || r.hour_of_issue), dice(SEED));
/** The versions decided to be wrong, with their kind. */
function decisions() {
  const order = read('order.json');
  const decided = new Map(read('points.json').map((d) => [d.k, d]));
  const now = listed();
  if (order.length !== now.length || order.some((o, k) => o.id !== now[k].id)) throw new Error('order.json is not the list of these versions');
  if (order.some((o) => typeof decided.get(o.k)?.wrong !== 'boolean')) throw new Error('a version on the list has no decision');
  return new Map(order.filter((o) => decided.get(o.k).wrong).map((o) => [o.id, decided.get(o.k).kind]));
}

const [step, commit] = process.argv.slice(2);
if (step === 'program') console.log(JSON.stringify(program(), undefined, 1));
else if (step === 'list') {
  const list = listed();
  write('order.json', list.map((r, k) => ({ k: k + 1, id: r.id })));
  for (const [k, r] of list.entries()) {
    const when = r.official.match(/WHEN\.*([\s\S]*?)(?=\n\s*\n|\n\* |$)/)?.[1].replace(/\s+/g, ' ');
    console.log(`### ${k + 1} alert ${r.n} | ${r.official.split('\n')[0]}\nWHEN: ${when ?? 'none'}\n${r.text}`);
    for (const p of r.points) console.log(`- ${p.reader.split('-')[2]}: ${p.rewrite} | ${p.official} | ${p.why}`);
    console.log(r.hour_of_issue ? '- holds the hour of issue\n' : '');
  }
} else if (step === 'marks') {
  if (existsSync(at('marks.json')) || !commit) throw new Error('marks.json is there, or no commit is named');
  const wrong = decisions();
  // As in the first study: a level, a time, a number or a place, changed or not in the official text.
  const counts = (m) => !['phone', 'advice'].includes(m.fact) && ['changed', 'not in the official text'].includes(m.verdict);
  const sent = new Map(all.map((a) => [a.n, a]));
  const list = [];
  for (const r of versions)
    for (const m of (await marks('A', sent.get(r.n), r.official, r.text)).filter(counts)) list.push({ id: r.id, wrong: wrong.has(r.id), ...m });
  const marked = new Set(list.map((m) => m.id));
  const of = (arm) => {
    const mine = versions.filter((r) => r.arm === arm);
    const bad = mine.filter((r) => wrong.has(r.id));
    const good = mine.filter((r) => !wrong.has(r.id));
    return { wrong: bad.length, wrong_noticed: bad.filter((r) => marked.has(r.id)).length, right: good.length, right_marked: good.filter((r) => marked.has(r.id)).length };
  };
  const out = { commit, ...Object.fromEntries(ARMS.map((arm) => [arm, of(arm)])), marks: list };
  write('marks.json', out);
  console.log(out.plain, out.mended);
} else {
  const wrong = decisions();
  const kinds = (arm) => Object.fromEntries(Object.entries(Object.groupBy([...wrong].filter(([id]) => id.startsWith(arm)), ([, kind]) => kind)).map(([kind, l]) => [kind, l.length]));
  const out = {
    a_wrong_time_or_number: shares(every, (r) => wrong.has(r.id)),
    kinds_of_wrong: Object.fromEntries(ARMS.map((arm) => [arm, kinds(arm)])),
    decided_about: Object.fromEntries(ARMS.map((arm) => [arm, read('order.json').filter((o) => o.id.startsWith(arm)).length])),
    ...program(),
  };
  write('RESULTS.json', out);
  console.log(JSON.stringify(out, undefined, 1));
}
