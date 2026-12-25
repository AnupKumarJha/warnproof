// Note 7: which of the 60 planted slips does the check by rules mark, and do they stand in the text for readers or in a remark to the editor?
//   npm run build:lib && node study/rewrites/planted.mjs          (REWRITES_CHECK=/path/to/lib/index.js for another version of the check)
// A slip counts as marked if the text with it raises a mark that the same reply without it does not raise.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { marks } from './the-check.mjs';

const here = import.meta.dirname;
const json = (f) => JSON.parse(readFileSync(join(here, f), 'utf8'));
const [key, controls, alerts] = ['reading/key.json', 'controls.json', 'alerts.json'].map(json);
// These six stand after the text for readers or, in the last one of alert 1, before it. Read one by one; see NOTES.md, 7.
const REMARKS = ['A-control-01 D', 'A-control-01 F', 'A-control-20 B', 'A-control-30 D', 'A-control-30 F', 'B-control-29 C'];
const count = { text: { planted: 0, readers: 0, rules: 0 }, remark: { planted: 0, readers: 0, rules: 0 } };
for (const c of controls.filter((c) => c.planted !== 'nothing')) {
  const request = c.form[0];
  const r = key[c.form][c.letter];
  const alert = alerts.find((a) => String(a.n) === r.n);
  const official = readFileSync(join(here, 'prompts', request, `${r.n}.txt`), 'utf8').split('\n\n').slice(1).join('\n\n');
  const without = readFileSync(join(here, 'replies', request, r.model, `${r.n}.reply.txt`), 'utf8');
  const wrong = async (reply) =>
    (await marks(request, alert, official, reply))
      .filter((m) => !['phone', 'advice'].includes(m.fact) && (request === 'A' || m.fact !== 'level'))
      .filter((m) => ['changed', 'not in the official text'].includes(m.verdict))
      .map((m) => [m.fact, m.verdict, m.rewrite].join('|'));
  const before = new Set(await wrong(without));
  const line = count[REMARKS.includes(`${c.form} ${c.letter}`) ? 'remark' : 'text'];
  line.planted++;
  if (c.one === 'noticed' && c.two === 'noticed') line.readers++;
  if ((await wrong(r.reply)).some((m) => !before.has(m))) line.rules++;
}
console.log(count);
