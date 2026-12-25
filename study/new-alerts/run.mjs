// 40 alerts, two requests, four models, one reply each; then two readers get the one question of study/second-reader about each version, in one
// shuffled order. Calls are made as in study/rewrites (call.mjs, queue.mjs).
//   npm run build:lib
//   node study/new-alerts/run.mjs write RAW          RAW lies outside the repository
//   node study/new-alerts/run.mjs read RAW READER    one process for each reader
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { alerts, ARMS, MODELS, READERS } from './draw.mjs';

const here = import.meta.dirname;
process.env.REWRITES_DIR ??= here;
const { dice, folder, SEED, shuffle } = await import('../rewrites/call.mjs');
const { work } = await import('../rewrites/queue.mjs');
const { askSecondReader, readSecondReader } = await import('../../lib/index.js');
const [step, raw, reader] = process.argv.slice(2);
const versions = alerts().flatMap(({ n, official }) => ARMS.flatMap((arm) => MODELS.map((model) => ({ n, official, arm, model }))));
const text = (path) => readFileSync(join(folder, path), 'utf8');
const jobs =
  step === 'write'
    ? versions.map(({ n, arm, model }) => ({ model, file: `replies/${arm}/${model}/${n}`, prompt: readFileSync(join(here, `prompts/${arm}/${n}.txt`), 'utf8') }))
    : step === 'read' && READERS.includes(reader)
      ? versions.map(({ n, official, arm, model }) => ({
          model: reader,
          file: `readings/${reader}/${arm}/${model}/${n}`,
          prompt: askSecondReader(official, text(`replies/${arm}/${model}/${n}.reply.txt`).trim()),
          accept: (reply) => (readSecondReader(reply).count === undefined ? 'no number in front' : undefined),
        }))
      : [];
if (!jobs.length || !raw) throw new Error('usage: run.mjs write RAW, or run.mjs read RAW READER');
shuffle(jobs, dice(SEED));
// Not one call unless every file still is as it was when the rule was fixed.
execFileSync('shasum', ['-a', '256', '-c', '--quiet', 'before.sha256'], { cwd: here, stdio: 'inherit' });
await work(jobs, raw);
