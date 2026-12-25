// Two readers say what each program does with an "Extreme Heat Warning". node 4-read.mjs MODEL ; writes data/read-MODEL.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { call } from '../rewrites/call.mjs';
const D = join(import.meta.dirname, 'data'); const model = process.argv[2]; const PER = 5;
const key = JSON.parse(readFileSync(join(D, 'key.json'), 'utf8'));
const Q = `Each case below is cut from a public program that reads alerts from the US National Weather Service (api.weather.gov). The event of an alert is exact text such as "Heat Advisory". On 4 March 2025 the Service renamed "Excessive Heat Warning" to "Extreme Heat Warning". Alerts with the old name no longer come.

For each case say what this program does, by the lines shown, with an alert whose event is exactly "Extreme Heat Warning":
A = the alert is left out: filtered away, never shown or never announced, because its name is not in a list or test;
B = the alert is still shown or announced, but with a default or lower rank, colour, icon, sound, picture, group or advice than the old name had;
C = it is handled as the old name was, for example because the program looks only for the word "Warning" or "heat", or uses the severity field;
D = these lines do not let you tell, or they are not a program that handles alerts (a document, an example, stored text).
If several uses differ, give the most serious: A before B before C. Choose A only if the lines show that an alert that is not in the list is left out.

Reply with one line for each case and nothing else:
ID | A, B, C or D | the line numbers that show it | why, at most 20 words`;
const parts = []; for (let i = 0; i < key.length; i += PER) parts.push(key.slice(i, i + PER));
const got = {}; let next = 0;
async function worker() {
  while (next < parts.length) {
    const n = next++; const part = parts[n];
    const prompt = `${Q}\n\n${part.map((k) => `===== CASE ${String(k.n).padStart(3, '0')} (.${k.path.split('.').pop()} file) =====\n${readFileSync(join(D, 'forms', `${String(k.n).padStart(3, '0')}.txt`), 'utf8')}`).join('\n\n')}\n`;
    for (let t = 0; t < 3; t++) {
      try {
        const { reply } = await call(model, prompt, join(D, 'raw', model, `${n}-${t}.txt`));
        const lines = reply.split('\n').map((l) => /^\W*(?:CASE\s*)?(\d{3})\W*\|\s*([ABCD])\b[^|]*\|\s*([^|]*)\|\s*(.*)$/.exec(l)).filter(Boolean);
        if (lines.length !== part.length) throw new Error(`${lines.length} of ${part.length} lines`);
        for (const m of lines) got[m[1]] = { is: m[2], at: m[3].trim(), why: m[4].trim() };
        break;
      } catch (e) { console.log(n, t, e.message.slice(0, 160)); }
    }
  }
}
mkdirSync(join(D, 'raw', model), { recursive: true });
await Promise.all([worker(), worker(), worker(), worker()]);
writeFileSync(join(D, `read-${model}.json`), JSON.stringify(got, null, 1));
const c = {}; for (const g of Object.values(got)) c[g.is] = (c[g.is] ?? 0) + 1; console.log(model, Object.keys(got).length, 'of', key.length, c);
