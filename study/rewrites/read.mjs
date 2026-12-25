// Hands the forms to the readers, in the same clean way as the six models were asked: a fresh conversation for each form, no tools, no files.
//   node study/rewrites/read.mjs first RAW    reader one and reader two, every form once
//   node study/rewrites/read.mjs third RAW    the third reader, the forms with the questions on which the two differ
// The first answer that has the form asked for and does not contradict itself is kept, word for word, in reading/answers. Whether it is
// right plays no part in that.
import { dice, SEED, shuffle } from './call.mjs';
import { fingerprintsHold } from './fingerprints.mjs';
import { faultInReading, faultInThird, formNames, json, text } from './forms.mjs';
import { work } from './queue.mjs';

// One reader from each maker, so that no maker's models are judged by that maker alone.
export const READERS = { one: 'claude-opus-5-6', two: 'gpt-6.3-astra', third: 'gemini-4-neon' };

const [step, raw] = process.argv.slice(2);
if (!['first', 'third'].includes(step) || !raw) throw new Error('usage: read.mjs first|third RAW');
fingerprintsHold(['before', 'replies'], true);
const key = json('reading/key.json');
const jobs = [];
for (const form of formNames()) {
  const isThird = form.startsWith('third-');
  if (isThird !== (step === 'third')) continue;
  const prompt = text('reading/forms', `${form}.txt`);
  if (isThird) {
    const questions = json('reading/third.json')[form.slice(6)];
    jobs.push({
      model: READERS.third,
      file: `reading/answers/third/${form}`,
      prompt,
      accept: (r) => faultInThird(questions, r),
    });
  } else
    for (const reader of ['one', 'two'])
      jobs.push({
        model: READERS[reader],
        file: `reading/answers/${reader}/${form}`,
        prompt,
        accept: (r) => faultInReading(form[0], Object.keys(key[form]), r),
      });
}
await work(shuffle(jobs, dice(SEED + 2)), raw);
