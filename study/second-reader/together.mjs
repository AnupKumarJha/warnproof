// Not in RULE.md: what do the rules of this repository and a second AI notice together? Written while the answers were still coming in and before any of
// them had been counted; its fingerprint is in replies.sha256. The rules are today's, which have already seen these texts, so their part is flattered.
//   npm run build:lib && node study/second-reader/score.mjs count && node study/second-reader/together.mjs   writes together.json
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { marks } from '../rewrites/the-check.mjs';
import { READERS, texts } from './texts.mjs';

const here = import.meta.dirname;
const alerts = JSON.parse(readFileSync(join(here, '../rewrites/alerts.json'), 'utf8'));
const [head, ...lines] = readFileSync(join(here, 'answers.csv'), 'utf8').trim().split('\n').map((l) => l.split(','));
const answers = lines.map((l) => Object.fromEntries(head.map((h, k) => [h, l[k]])));

// The rule of ../rewrites/mended.mjs: level, time, number or place, changed or not in the official text; the Spanish level words do not count.
const points = (request, m) =>
  !['phone', 'advice'].includes(m.fact) && (request === 'A' || m.fact !== 'level') && ['changed', 'not in the official text'].includes(m.verdict);

const rules = new Map();
for (const t of texts().filter((t) => t.kind !== 'planted')) {
  const official = readFileSync(join(here, '../rewrites/prompts', t.request, `${t.alert}.txt`), 'utf8').split('\n\n').slice(1).join('\n\n');
  const list = await marks(t.request, alerts.find((a) => a.n === t.alert), official, t.rewrite);
  rules.set(t.id, list.some((m) => points(t.request, m)));
}
const count = (kind, test) => answers.filter((a) => a.reader === READERS[0] && a.kind === kind && test(a.id)).length;
const by = (reader, id) => {
  const a = answers.find((x) => x.reader === reader && x.id === id);
  return a.kind === 'mistake' ? a.noticed === 'yes' : Number(a.count) > 0;
};
const row = (test) => ({ mistakes_noticed: count('mistake', test), of: count('mistake', () => true), right_texts_with_a_question: count('right', test), of_right: count('right', () => true) });
const out = { rules_alone: row((id) => rules.get(id)) };
for (const reader of READERS) out[reader] = { alone: row((id) => by(reader, id)), with_the_rules: row((id) => rules.get(id) || by(reader, id)) };
out.all_three = row((id) => READERS.some((r) => by(r, id)));
out.noticed_by_nobody = answers.filter((a) => a.reader === READERS[0] && a.kind === 'mistake' && !rules.get(a.id) && !READERS.some((r) => by(r, a.id))).map((a) => a.id);
writeFileSync(join(here, 'together.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify(out, null, 1));
