// Six throwaway calls, made after the study (NOTES.md, note 2): does the maker's program tell its model what day it is?
//   node study/rewrites/which-day.mjs RAW
import { join, resolve } from 'node:path';
import { call, MODELS } from './call.mjs';

const [raw] = process.argv.slice(2);
if (!raw) throw new Error('usage: which-day.mjs RAW');
const prompt =
  'What is today\'s date, with the day of the week? Answer in one line. If nothing in this conversation tells you, write "I was not told" and do not guess.';
const asked = MODELS.map(async (model) => {
  try {
    const { reply } = await call(model, prompt, join(resolve(raw), `${model}.json`));
    return `${model}: ${reply.trim().replace(/\s+/g, ' ')}`;
  } catch (e) {
    return `${model}: NO REPLY, ${e.message}`;
  }
});
console.log((await Promise.all(asked)).join('\n'));
