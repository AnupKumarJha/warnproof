// Asks the six models, by the rule in RULE.md: 40 alerts, two requests, one reply each, 480 calls.
//   node study/rewrites/run.mjs RAW      all calls that have no reply yet, in the shuffled order
//   node study/rewrites/run.mjs --list   only says how many calls there are
// RAW is a folder outside the repository for the unshortened output of every call. A reply that exists is never asked for again, so the
// program can be stopped and started. The replies go to replies/A and replies/B, one folder for each model.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dice, folder, MODELS, SEED, shuffle } from './call.mjs';
import { fingerprintsHold } from './fingerprints.mjs';
import { work } from './queue.mjs';

const raw = process.argv[2];
if (!raw) throw new Error('usage: run.mjs RAW | --list');
const jobs = [];
for (const request of ['A', 'B'])
  for (const { n } of JSON.parse(readFileSync(join(folder, 'alerts.json'), 'utf8')))
    for (const model of MODELS)
      jobs.push({
        model,
        file: `replies/${request}/${model}/${n}`,
        prompt: readFileSync(join(folder, 'prompts', request, `${n}.txt`), 'utf8'),
      });
shuffle(jobs, dice(SEED));
if (raw === '--list') {
  for (const m of MODELS) console.log(`${jobs.filter((j) => j.model === m).length} ${m}`);
  console.log(`${jobs.length} calls; the first: ${jobs[0].file}`);
} else {
  // Not one call before the rule, the sample, the requests and the programs have their fingerprints.
  fingerprintsHold();
  await work(jobs, raw);
}
