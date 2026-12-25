// Asks the three readers, by the rule in RULE.md: 237 texts, three readers, one reply each, in the same clean way as in study/rewrites.
//   npm run build:lib && node study/second-reader/run.mjs RAW     RAW lies outside the repository
//   node study/second-reader/run.mjs --list
import { execFileSync } from 'node:child_process';
process.env.REWRITES_DIR = import.meta.dirname; // call.mjs and queue.mjs put the replies here
const { askSecondReader } = await import('../../lib/index.js');
const { dice, shuffle } = await import('../rewrites/call.mjs');
const { work } = await import('../rewrites/queue.mjs');
const { READERS, SEED, texts } = await import('./texts.mjs');

const raw = process.argv[2];
if (!raw) throw new Error('usage: run.mjs RAW | --list');
const jobs = texts().flatMap((t) => READERS.map((model) => ({ model, file: `replies/${model}/${t.id}`, prompt: askSecondReader(t.official, t.rewrite) })));
shuffle(jobs, dice(SEED));
if (raw === '--list') {
  const kinds = Object.groupBy(texts(), (t) => t.kind);
  console.log(jobs.length, 'calls;', Object.entries(kinds).map(([k, v]) => `${k} ${v.length}`).join(', '));
  console.log(`\nThe first request, to ${jobs[0].model} (${jobs[0].file}):\n\n${jobs[0].prompt}`);
} else {
  // Not one call unless every file still is as it was when the rule was fixed.
  execFileSync('shasum', ['-a', '256', '-c', '--quiet', 'before.sha256'], { cwd: import.meta.dirname, stdio: 'inherit' });
  await work(jobs, raw);
}
