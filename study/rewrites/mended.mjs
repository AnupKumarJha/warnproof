// Note 4: the mended check on one half of the replies, against the readers. `odd` is the half it was mended with, `even` the test.
//   npm run build:lib && node study/rewrites/mended.mjs odd|even [--show]
// Writes mended-odd.json or mended-even.json, with the first run (check.csv) counted in the same way beside it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MODELS } from './call.mjs';
import { marks } from './the-check.mjs';

const here = import.meta.dirname;
const half = process.argv[2];
if (!['odd', 'even'].includes(half)) throw new Error('usage: mended.mjs odd|even');
const json = (f) => JSON.parse(readFileSync(join(here, f), 'utf8'));
const alerts = json('alerts.json').filter((a) => (Number(a.n) % 2 === 1) === (half === 'odd'));
const standing = json('findings.json').filter((f) =>
  ['both readers', 'third reader: stands'].includes(f.decision),
);
// The same rule as in score.mjs: level, time, number or place, changed or not in the official text; the Spanish level words do not count.
const points = (request, m) =>
  !['phone', 'advice'].includes(m.fact) &&
  (request === 'A' || m.fact !== 'level') &&
  ['changed', 'not in the official text'].includes(m.verdict);

/** Reads a line of the CSV that score.mjs writes; cells with commas or line breaks stand in quotation marks. */
function csv(text) {
  const rows = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') cell += text[++i];
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') {
      rows.at(-1).push(cell);
      cell = '';
      if (c === '\n') rows.push([]);
    } else cell += c;
  }
  const [head, ...rest] = rows.filter((r) => r.length > 1);
  return rest.map((r) => Object.fromEntries(head.map((h, k) => [h, r[k]])));
}
const first = csv(readFileSync(join(here, 'check.csv'), 'utf8'));
const out = { half, replies: alerts.length * MODELS.length * 2 };
for (const request of ['A', 'B']) {
  const count = () => ({ noticed: 0, overlooked: 0, marked_but_nothing_there: 0, nothing_there: 0 });
  const [before, after] = [count(), count()];
  for (const alert of alerts)
    for (const model of MODELS) {
      const official = readFileSync(join(here, 'prompts', request, `${alert.n}.txt`), 'utf8')
        .split('\n\n')
        .slice(1)
        .join('\n\n');
      const reply = readFileSync(join(here, 'replies', request, model, `${alert.n}.reply.txt`), 'utf8');
      const wrong = standing.some((f) => f.request === request && f.alert === alert.n && f.model === model);
      const old = first.filter((m) => m.request === request && m.alert === alert.n && m.model === model);
      const now = await marks(request, alert, official, reply);
      for (const [c, list] of [
        [before, old],
        [after, now],
      ]) {
        const hit = list.some((m) => points(request, m));
        if (wrong) c[hit ? 'noticed' : 'overlooked']++;
        else c[hit ? 'marked_but_nothing_there' : 'nothing_there']++;
      }
      if (process.argv.includes('--show'))
        for (const m of now.filter((m) => points(request, m)))
          console.log(
            wrong ? 'RIGHT' : 'FALSE',
            request,
            alert.n,
            model.slice(0, 14),
            m.fact,
            m.verdict,
            '|',
            m.official.replace(/\s+/g, ' ').slice(0, 80),
            '|',
            m.rewrite.replace(/\s+/g, ' ').slice(0, 80),
          );
    }
  out[request] = { first_run: before, mended: after };
}
writeFileSync(join(here, `mended-${half}.json`), `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify(out));
