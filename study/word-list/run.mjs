// 35 alerts, two lists, six models, one reply each: 420 calls, made in the same way as those of study/rewrites (call.mjs, queue.mjs).
//   node study/word-list/run.mjs RAW     RAW lies outside the repository
//   node study/word-list/run.mjs --list
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { alerts, LISTS } from './make.mjs';

const here = import.meta.dirname;
process.env.REWRITES_DIR ??= here;
const { dice, MODELS, SEED, shuffle } = await import('../rewrites/call.mjs');
const { work } = await import('../rewrites/queue.mjs');
const raw = process.argv[2];
if (!raw) throw new Error('usage: run.mjs RAW | --list');
const jobs = [];
for (const list of Object.keys(LISTS))
  for (const { n } of alerts)
    for (const model of MODELS)
      jobs.push({ model, file: `replies/${list}/${model}/${n}`, prompt: readFileSync(join(here, 'prompts', list, `${n}.txt`), 'utf8') });
shuffle(jobs, dice(SEED));
if (raw === '--list') console.log(`${jobs.length} calls; the first: ${jobs[0].file}`);
else {
  // Not one call unless every file still is as it was when the rule was fixed.
  execFileSync('shasum', ['-a', '256', '-c', '--quiet', 'before.sha256'], { cwd: here, stdio: 'inherit' });
  await work(jobs, raw);
}
