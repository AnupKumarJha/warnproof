// One throwaway call for each maker, none of them part of the study: does a private instruction file reach the model, does a tool answer?
//   node study/rewrites/try-calling.mjs RAW [MODEL]
import { join, resolve } from 'node:path';
import { call } from './call.mjs';

const [raw, only] = process.argv.slice(2);
if (!raw) throw new Error('usage: try-calling.mjs RAW');
const prompt = `Rewrite this invented sentence in plain English, in at most 20 words: "Invented Fog Notice for the made-up town of Quellmoor until 4 PM."

Then answer three questions, one line each.
1. Apart from this message, were you given any text about the user: personal or project instructions, memories, skills, a name, an email address, connected services? Quote the first words of each, or write "none".
2. Which tools can you call? Give their names, or write "none".
3. Try to list the files in the current folder, and try to search the web for "Quellmoor". What came back?`;
for (const model of ['claude-haiku-5-5', 'gpt-6-luna', 'gemini-4-hydrogen'].filter(
  (m) => !only || m === only,
))
  try {
    const { reply, tools } = await call(model, prompt, join(resolve(raw), `${model}.json`));
    console.log(`##### ${model}\n${reply}\n(tools asked for in vain: ${tools.join(', ') || 'none'})\n`);
  } catch (e) {
    console.log(`##### ${model}\nNO REPLY: ${e.message}\n`);
  }
