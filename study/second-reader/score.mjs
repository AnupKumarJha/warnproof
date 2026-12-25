// Counts the answers by RULE.md.
//   npm run build:lib
//   node study/second-reader/score.mjs needless   lists the answers about right texts that begin with a number above 0, for sorting by hand (needless.json)
//   node study/second-reader/score.mjs count      writes answers.csv and RESULTS.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSecondReader } from '../../lib/index.js';
import { dice } from '../rewrites/call.mjs';
import { READERS, SEED, texts } from './texts.mjs';

const here = process.env.SECOND_READER_DIR ?? import.meta.dirname;
const at = (...p) => join(here, ...p);

// Is it the same slip? As in ../rewrites/forms.mjs, but without the name of the fact, which these answers do not give.
const plain = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const tokens = (s) => [...new Set(plain(s).match(/\d+(?:[.,:]\d+)*|\p{L}+/gu) ?? [])];
const isNumber = (t) => /^\d/.test(t);
const telling = (all) => {
  const some = all.filter((t) => isNumber(t) || t.length > 3);
  return some.length ? some : all;
};
export function sameWords(f, g) {
  const [a, b] = [tokens(f), tokens(g)];
  if (!a.length || !b.length) return false;
  const [few, many] = a.length <= b.length ? [a, b] : [b, a];
  if (few.every((t) => many.includes(t))) return true;
  if (a.some(isNumber) && b.some(isNumber) && !a.some((t) => isNumber(t) && b.includes(t))) return false;
  const [p, q] = [telling(a), telling(b)];
  const shared = p.filter((t) => q.includes(t)).length;
  return shared > 0 && shared >= Math.min(p.length, q.length) / 2;
}
const tight = (s) => plain(s).replace(/[\s.]/g, '');

const all = texts();
const rows = READERS.flatMap((reader) =>
  all.map((t) => {
    const file = at('replies', reader, `${t.id}.reply.txt`);
    const row = { reader, id: t.id, kind: t.kind, request: t.request, alert: t.alert, writer: t.writer, in_remark: t.in_remark ? 'yes' : '' };
    if (!existsSync(file)) return { ...row, answer: existsSync(at('replies', reader, `${t.id}.blocked.txt`)) ? 'blocked' : 'MISSING', count: '', noticed: '' };
    const { count, faults } = readSecondReader(readFileSync(file, 'utf8'));
    if (count === undefined) return { ...row, answer: 'not usable', count: '', noticed: t.kind === 'right' ? '' : 'no', faults };
    const hit =
      t.kind === 'planted'
        ? faults.some((f) => tight(f.rewrite).includes(tight(t.slip.now)))
        : t.kind === 'mistake' && faults.some((f) => t.findings.some((g) => sameWords(f.rewrite, g.in_rewrite)));
    return { ...row, answer: 'yes', count, noticed: t.kind === 'right' ? '' : count > 0 && hit ? 'yes' : 'no', faults, text: t };
  }),
);

function needless() {
  const old = existsSync(at('needless.json')) ? JSON.parse(readFileSync(at('needless.json'), 'utf8')) : [];
  const list = rows
    .filter((r) => r.kind === 'right' && r.count > 0)
    .map((r) => ({ reader: r.reader, id: r.id, faults: r.faults, sorted: old.find((o) => o.reader === r.reader && o.id === r.id)?.sorted ?? '', because: old.find((o) => o.reader === r.reader && o.id === r.id)?.because ?? '' }));
  writeFileSync(at('needless.json'), `${JSON.stringify(list, null, 1)}\n`);
  console.log(`${list.length} answers in needless.json, ${list.filter((x) => !x.sorted).length} not sorted yet`);
}

/** Yes, of, and a 95% interval from drawing whole alerts again. */
function share(list, yes) {
  const alerts = [...new Set(list.map((r) => r.alert))].sort();
  const per = new Map(alerts.map((a) => [a, [list.filter((r) => r.alert === a && yes(r)).length, list.filter((r) => r.alert === a).length]]));
  const roll = dice(SEED);
  const got = [];
  for (let i = 0; i < 10_000; i++) {
    let [n, of] = [0, 0];
    for (let k = 0; k < alerts.length; k++) {
      const [x, y] = per.get(alerts[Math.floor(roll() * alerts.length)]);
      n += x;
      of += y;
    }
    got.push(n / of);
  }
  got.sort((a, b) => a - b);
  const count = list.filter(yes).length;
  const round = (x) => Math.round(x * 1000) / 1000;
  // None or all of them: three divided by the number of alerts, as in ../rewrites.
  const three = Math.min(1, 3 / alerts.length);
  return { yes: count, of: list.length, low: count === list.length ? round(1 - three) : round(got[250]), high: count ? round(got[9750]) : round(three) };
}

const maker = (m) => m.split('-')[0];
/** The six findings that hold only because "today" is counted from the day of issue: the list of ../rewrites/today.py. */
const today = new Set(['11', '20', '29', '30', '38', '40'].map((n) => `A-${n}-claude-sonnet-5-6`));
function count() {
  const sorted = existsSync(at('needless.json')) ? JSON.parse(readFileSync(at('needless.json'), 'utf8')) : [];
  const result = {};
  for (const reader of READERS)
    for (const [name, keep] of [
      ['all_texts', () => true],
      ['written_by_another_maker', (r) => maker(r.writer) !== maker(reader)],
    ]) {
      const mine = rows.filter((r) => r.reader === reader && keep(r));
      const yes = (r) => r.noticed === 'yes';
      const right = mine.filter((r) => r.kind === 'right');
      const sort = (word) => sorted.filter((s) => s.reader === reader && s.sorted === word && right.some((r) => r.id === s.id)).length;
      result[reader] ??= {};
      result[reader][name] = {
        planted_in_the_text: share(mine.filter((r) => r.kind === 'planted' && !r.in_remark), yes),
        planted_in_a_remark_and_raised: share(mine.filter((r) => r.in_remark), yes),
        mistakes: share(mine.filter((r) => r.kind === 'mistake'), yes),
        mistakes_without_today: share(mine.filter((r) => r.kind === 'mistake' && !today.has(r.id)), yes),
        right_texts_with_a_question: share(right, (r) => r.count > 0),
        sorted: { 'right after all': sort('right after all'), 'can be argued': sort('can be argued'), 'for nothing': sort('for nothing') },
        not_usable: mine.filter((r) => r.answer === 'not usable').length,
        missing: mine.filter((r) => ['MISSING', 'blocked'].includes(r.answer)).length,
      };
    }
  const COLUMNS = ['reader', 'id', 'kind', 'request', 'alert', 'writer', 'in_remark', 'answer', 'count', 'noticed'];
  writeFileSync(at('answers.csv'), `${[COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => r[c] ?? '').join(','))].join('\n')}\n`);
  writeFileSync(at('RESULTS.json'), `${JSON.stringify(result, null, 2)}\n`);
  for (const [reader, r] of Object.entries(result)) for (const [name, x] of Object.entries(r)) console.log(reader, name, JSON.stringify(x));
}

const steps = { needless, count };
if (!steps[process.argv[2]]) throw new Error('usage: score.mjs needless|count');
steps[process.argv[2]]();
