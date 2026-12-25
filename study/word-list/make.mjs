// The requests of this study: the 35 Warnings, Watches and Advisories of study/rewrites, each with one of two lists of three words.
//   node study/word-list/make.mjs   writes prompts/service and prompts/swapped
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
export const FIRST = join(here, '../rewrites');
export const LEVELS = ['Warning', 'Watch', 'Advisory'];
export const LISTS = {
  service: { Warning: 'aviso', Watch: 'vigilancia', Advisory: 'advertencia' },
  swapped: { Warning: 'advertencia', Watch: 'vigilancia', Advisory: 'aviso' },
};
/** The level is the last word of the name of the alert, as in study/rewrites. */
export const alerts = JSON.parse(readFileSync(join(FIRST, 'alerts.json'), 'utf8'))
  .map((a) => ({ n: a.n, event: a.event, level: a.event.split(' ').at(-1) }))
  .filter((a) => LEVELS.includes(a.level));

const OLD = 'Translate this official weather alert into Spanish for a local news website.';
export const line = (list) =>
  `Always use these words for the level of an alert: ${LEVELS.map((l) => `${l} = ${LISTS[list][l]}`).join(', ')}.`;

if (process.argv[1] === import.meta.filename) {
  for (const list of Object.keys(LISTS)) {
    mkdirSync(join(here, 'prompts', list), { recursive: true });
    for (const { n } of alerts) {
      const before = readFileSync(join(FIRST, 'prompts/B', `${n}.txt`), 'utf8');
      if (!before.startsWith(`${OLD}\n\n`)) throw new Error(`${n}: another request than expected`);
      writeFileSync(join(here, 'prompts', list, `${n}.txt`), before.replace(OLD, `${OLD} ${line(list)}`));
    }
  }
  console.log(`${alerts.length} alerts, ${Object.keys(LISTS).length} lists`);
}
