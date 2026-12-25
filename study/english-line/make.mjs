// The requests of this study: the 40 alerts of study/rewrites with the old request for a short English version and one more sentence.
//   node study/english-line/make.mjs   writes prompts/NN.txt
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
export const FIRST = join(here, '../rewrites');
export const LEVELS = ['Warning', 'Watch', 'Advisory'];
/** The two makers whose models could be asked on this day. The third had nearly used up what this account may ask. */
export const MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-6', 'gemini-4-hydrogen', 'gemini-4-neon'];
export const READERS = ['gemini-4-hydrogen', 'gemini-4-neon'];
export const OLD =
  'Rewrite this official weather alert in plain English for the breaking-news box of a local news website, in at most 60 words.';
export const LINE =
  'Name the level (Warning, Watch or Advisory), give the start and the end with the date and the hour, and keep every unit.';
export const alerts = JSON.parse(readFileSync(join(FIRST, 'alerts.json'), 'utf8')).map((a) => {
  const level = a.event.split(' ').at(-1);
  return { n: a.n, event: a.event, level: LEVELS.includes(level) ? level : undefined };
});
/** The alert as it was given to the models, without the request in front of it. */
export const officialOf = (n) => {
  const before = readFileSync(join(FIRST, 'prompts/A', `${n}.txt`), 'utf8');
  if (!before.startsWith(`${OLD}\n\n`)) throw new Error(`${n}: another request than expected`);
  return before.slice(OLD.length + 2);
};
export const ARMS = {
  without: (model, n) => join(FIRST, 'replies/A', model, `${n}.reply.txt`),
  with: (model, n) => join(here, 'replies', model, `${n}.reply.txt`),
};

if (process.argv[1] === import.meta.filename) {
  mkdirSync(join(here, 'prompts'), { recursive: true });
  for (const { n } of alerts) writeFileSync(join(here, 'prompts', `${n}.txt`), `${OLD} ${LINE}\n\n${officialOf(n)}`);
  console.log(`${alerts.length} alerts, ${alerts.filter((a) => a.level).length} with a level`);
}
