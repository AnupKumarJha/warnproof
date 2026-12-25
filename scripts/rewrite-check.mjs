// Prints what docs/VALIDATION.md says about the rewrite comparison: the official pairs, the planted changes,
// the rewrites written by hand, and every miss.
//   npm run build:lib && node scripts/rewrite-check.mjs [--seed=N]
import { readFileSync } from 'node:fs';
import { changedIn, handRun, interval, PLANTS, plantedRun, SEED, usAlerts } from '../lib/planted.js';

const read = JSON.parse(readFileSync('data/rewrite/read-pairs.json', 'utf8'));
const flat = (text) => text.replace(/\s+/g, ' ');
const NAMES = {
  words: 'The headline and the times in the file against the words of the alert',
  line: 'The whole alert against the one-line headline',
};
let unread = 0;
for (const [pair, title] of Object.entries(NAMES)) {
  const { pairs, changed } = await changedIn(pair);
  const known = read.filter((r) => r.pair === pair);
  const real = known.filter((r) => r.verdict === 'disagree');
  console.log(`\n${title}\n  ${pairs} pairs, ${changed.length} times "changed"`);
  console.log(
    `  ${real.length} true disagreements in ${new Set(real.map((r) => r.alert)).size} alerts, ${known.length - real.length} faults`,
  );
  for (const { alert, fact } of changed) {
    const said = flat(fact.rewrite[0]?.text ?? '');
    if (!known.some((r) => r.alert === alert.id && r.reason === fact.reason && r.said === said)) {
      unread++;
      console.log(`  NOT READ YET ${alert.id} ${fact.reason} "${said}"`);
    }
  }
  const reasons = new Map();
  for (const r of known)
    reasons.set(`${r.verdict}: ${r.why}`, (reasons.get(`${r.verdict}: ${r.why}`) ?? 0) + 1);
  for (const [why, n] of [...reasons].sort((a, b) => b[1] - a[1]))
    console.log(`  ${String(n).padStart(4)}  ${why}`);
}

const seed = Number(process.argv.find((a) => a.startsWith('--seed='))?.slice(7) ?? SEED);
const { trials, unchanged } = await plantedRun(usAlerts, seed);
const share = (n, of) => {
  const [low, high] = interval(n, of).map((x) => Math.round(x * 100));
  return `${String(n).padStart(3)} of ${of}  (95% interval ${low} to ${high}%)`;
};
console.log(`\nOne planted change, seed ${seed}: how many were marked`);
for (const [kind, name] of Object.entries(PLANTS)) {
  const mine = trials.filter((t) => t.plant === kind);
  const asked = mine.filter((t) => t.result === 'asked').length;
  const marked = mine.filter((t) => t.result === 'marked').length;
  console.log(
    `  ${name.padEnd(28)}${share(marked, mine.length)}${asked ? `, and ${asked} only as a question` : ''}`,
  );
}
const wrong = unchanged.filter((u) => u.marked.length);
console.log(`  ${'nothing changed'.padEnd(28)}${share(wrong.length, unchanged.length)} marked all the same`);
console.log('\nThe ones that were not marked');
for (const t of trials.filter((x) => x.result !== 'marked'))
  console.log(`  ${t.plant}, ${t.result}, ${t.alert.id}\n    ${t.text}`);

for (const [round, language] of [[1], [2], [3], [4, 'en'], [4, 'es']]) {
  const cases = await handRun(usAlerts, round, language);
  const of = cases.length;
  const count = (result) => cases.filter((c) => c.result === result).length;
  const wrongly = cases.filter((c) => c.marked.length);
  // Rules were mended after rounds 1, 2 and 3. What those gave on their first run stands in docs/VALIDATION.md.
  console.log(
    `\nWritten by hand, round ${round}${language ? `, ${language}` : ', with the rules as mended since'}`,
  );
  console.log(`  slips marked      ${share(count('marked'), of)}, and ${count('asked')} only as a question`);
  console.log(`  nothing wrong     ${share(wrongly.length, of)} marked all the same`);
  for (const c of cases.filter((x) => x.result !== 'marked'))
    console.log(`  ${c.kind}, ${c.result}\n    ${c.wrong}`);
  for (const c of wrongly)
    console.log(`  marked for nothing: ${c.marked.map((f) => f.values.said).join(', ')}\n    ${c.right}`);
}
process.exit(unread ? 1 : 0);
