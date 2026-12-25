// 40 alerts, four models, one reply each; then two readers get the one question of study/second-reader about each short version of both
// arms, those of study/rewrites and the new ones, in one shuffled order. Calls are made as in study/rewrites (call.mjs, queue.mjs).
//   npm run build:lib
//   node study/english-line/run.mjs write RAW     RAW lies outside the repository
//   node study/english-line/run.mjs read RAW
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { alerts, ARMS, MODELS, officialOf, READERS } from './make.mjs';

const here = import.meta.dirname;
process.env.REWRITES_DIR = here;
const { dice, SEED, shuffle } = await import('../rewrites/call.mjs');
const { work } = await import('../rewrites/queue.mjs');
const { askSecondReader, readSecondReader } = await import('../../lib/index.js');
const [step, raw] = process.argv.slice(2);
const texts = () =>
  Object.keys(ARMS).flatMap((arm) => alerts.flatMap(({ n }) => MODELS.map((model) => ({ arm, model, n }))));
const jobs =
  step === 'write'
    ? alerts.flatMap(({ n }) =>
        MODELS.map((model) => ({ model, file: `replies/${model}/${n}`, prompt: readFileSync(join(here, 'prompts', `${n}.txt`), 'utf8') })),
      )
    : step === 'read'
      ? texts().flatMap(({ arm, model, n }) =>
          READERS.map((reader) => ({
            model: reader,
            file: `readings/${reader}/${arm}/${model}/${n}`,
            prompt: askSecondReader(officialOf(n), readFileSync(ARMS[arm](model, n), 'utf8').trim()),
            accept: (reply) => (readSecondReader(reply).count === undefined ? 'no number in front' : undefined),
          })),
        )
      : [];
if (!jobs.length || !raw) throw new Error('usage: run.mjs write|read RAW');
shuffle(jobs, dice(SEED));
// Not one call unless every file still is as it was when the rule was fixed.
execFileSync('shasum', ['-a', '256', '-c', '--quiet', 'before.sha256'], { cwd: here, stdio: 'inherit' });
await work(jobs, raw);
