// Which texts the readers get, by RULE.md. Everything comes from the sealed files of study/rewrites.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dice, MODELS, shuffle } from '../rewrites/call.mjs';

export const SEED = 20261228;
export const READERS = ['gemini-4-neon', 'gemini-4-hydrogen', 'claude-haiku-5-5'];
const rewrites = join(import.meta.dirname, '../rewrites');
const read = (...p) => readFileSync(join(rewrites, ...p), 'utf8');
const json = (...p) => JSON.parse(read(...p));
/** The official text as the writers got it: their request without its first line. */
const official = (request, n) => read('prompts', request, `${n}.txt`).split('\n').slice(2).join('\n').trim();

/** Slips that a program had planted in a remark to the editor and not in the text for readers: the list of ../rewrites/planted.mjs. */
const REMARKS = ['A-control-01 D', 'A-control-01 F', 'A-control-20 B', 'A-control-30 D', 'A-control-30 F', 'B-control-29 C'];

/** [{ id, kind, request, alert, writer, official, rewrite, ... }] in a fixed order. */
export function texts() {
  const stands = json('findings.json').filter((f) => !/does not stand/.test(f.decision));
  const findingsOf = (request, alert, writer) => stands.filter((f) => f.request === request && f.alert === alert && f.model === writer);
  const text = (request, alert, writer) => ({ request, alert, writer, official: official(request, alert) });
  const out = [];
  const roll = dice(SEED);
  for (const request of ['A', 'B'])
    for (const { n } of json('alerts.json')) {
      const reply = (writer) => read('replies', request, writer, `${n}.reply.txt`);
      const wrong = MODELS.filter((m) => findingsOf(request, n, m).length);
      for (const writer of wrong)
        out.push({ id: `${request}-${n}-${writer}`, kind: 'mistake', ...text(request, n, writer), rewrite: reply(writer), findings: findingsOf(request, n, writer) });
      for (const writer of shuffle(MODELS.filter((m) => !wrong.includes(m)), roll).slice(0, 2))
        out.push({ id: `${request}-${n}-${writer}`, kind: 'right', ...text(request, n, writer), rewrite: reply(writer) });
    }
  const key = json('reading/key.json');
  for (const c of json('controls.json').filter((c) => c.planted !== 'nothing')) {
    const r = key[c.form][c.letter];
    out.push({ id: `${c.form}-${c.letter}`, kind: 'planted', ...text(c.form[0], r.n, r.model), rewrite: r.reply, slip: { kind: c.planted, old: c.old, now: c.now }, in_remark: REMARKS.includes(`${c.form} ${c.letter}`) });
  }
  return out;
}
