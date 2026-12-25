// Fingerprints (SHA-256) of what was fixed before the first call, and of the replies before anything is read or scored.
//   node study/rewrites/fingerprints.mjs before    writes before.sha256
//   node study/rewrites/fingerprints.mjs replies   writes replies.sha256; stops if a reply is missing or holds an e-mail address
//   node study/rewrites/fingerprints.mjs answers   writes answers.sha256, before the readers' answers are put together
//   node study/rewrites/fingerprints.mjs hold      says whether the files still are those of before.sha256
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { folder, MODELS } from './call.mjs';

const line = (p) =>
  `${createHash('sha256')
    .update(readFileSync(join(folder, p)))
    .digest('hex')}  ${p}`;
const under = (dir) =>
  readdirSync(join(folder, dir), { recursive: true })
    .filter((p) => p.endsWith('.txt'))
    .map((p) => `${dir}/${p}`)
    .sort();
const FIXED = [
  'RULE.md',
  'alerts.json',
  'draw.mjs',
  'call.mjs',
  'queue.mjs',
  'run.mjs',
  'fingerprints.mjs',
  'forms.mjs',
  'read.mjs',
  'score.mjs',
  'recount.py',
  'try-calling.mjs',
];

/** Stops if a file is not as it was. After the calls a program may be mended, but only if NOTES.md names the file. */
export function fingerprintsHold(lists = ['before'], afterTheCalls = false) {
  const notes = join(folder, 'NOTES.md');
  const noted = afterTheCalls && existsSync(notes) ? readFileSync(notes, 'utf8') : '';
  for (const name of lists) {
    const list = join(folder, `${name}.sha256`);
    if (!existsSync(list)) throw new Error(`${name}.sha256 is missing: first fingerprints.mjs ${name}`);
    const bad = readFileSync(list, 'utf8')
      .trim()
      .split('\n')
      .map((l) => [l, l.slice(66)])
      .filter(([l, p]) => !existsSync(join(folder, p)) || l !== line(p))
      .map(([, p]) => p)
      .filter((p) => !(p.endsWith('.mjs') || p.endsWith('.py')) || !noted.includes(p));
    if (bad.length) throw new Error(`changed since the fingerprint: ${bad.join(', ')}`);
  }
}

function hold() {
  fingerprintsHold();
  console.log('every file is as it was');
}

function before() {
  if (existsSync(join(folder, 'replies'))) throw new Error('there are replies already');
  const files = [
    ...FIXED,
    ...under('prompts'),
    ...['definitions', 'reader-A', 'reader-B', 'third'].map((f) => `reading/${f}.txt`),
  ];
  writeFileSync(join(folder, 'before.sha256'), `${files.map(line).join('\n')}\n`);
  console.log(`${files.length} files in before.sha256`);
}

function replies() {
  const files = under('replies');
  const missing = [];
  for (const r of ['A', 'B'])
    for (const m of MODELS)
      for (let i = 1; i <= 40; i++) {
        const at = `replies/${r}/${m}/${String(i).padStart(2, '0')}`;
        if (!files.includes(`${at}.reply.txt`) && !files.includes(`${at}.blocked.txt`)) missing.push(at);
      }
  if (missing.length) throw new Error(`${missing.length} without a reply, the first: ${missing[0]}`);
  const named = files.filter((p) => /[\w.+-]+@[\w-]+\.\w/.test(readFileSync(join(folder, p), 'utf8')));
  if (named.length)
    throw new Error(
      `an e-mail address stands in ${named.join(', ')}: look at it before anything is published`,
    );
  writeFileSync(join(folder, 'replies.sha256'), `${files.map(line).join('\n')}\n`);
  console.log(
    `${files.length} files in replies.sha256, ${files.filter((p) => p.endsWith('.blocked.txt')).length} of them blocked`,
  );
}

function answers() {
  if (existsSync(join(folder, 'readings.csv'))) throw new Error('the answers have been put together already');
  const files = under('reading/answers');
  writeFileSync(join(folder, 'answers.sha256'), `${files.map(line).join('\n')}\n`);
  console.log(`${files.length} files in answers.sha256`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const steps = { before, replies, answers, hold };
  if (!steps[process.argv[2]]) throw new Error('usage: fingerprints.mjs before|replies|answers|hold');
  steps[process.argv[2]]();
}
