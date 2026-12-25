// Counts once more in how many versions some advice is kept, for the alerts that give advice at all (NOTES.md, 1).
//   npm run build:lib
//   node study/english-line/advice.mjs   writes advice.json
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareRewrite } from '../../lib/index.js';
import { alerts, ARMS, MODELS, officialOf } from './make.mjs';

const out = {};
for (const arm of Object.keys(ARMS)) {
  const count = { alert_gives_advice: 0, some_of_it_kept: 0, alert_gives_none: 0, version_gives_some_all_the_same: 0 };
  for (const { n } of alerts)
    for (const model of MODELS) {
      const text = readFileSync(ARMS[arm](model, n), 'utf8').trim();
      const fact = compareRewrite(officialOf(n), text, { language: 'en' }).facts.find((f) => f.kind === 'advice');
      if (fact?.official.length) {
        count.alert_gives_advice++;
        if (fact.outcome === 'kept') count.some_of_it_kept++;
      } else {
        count.alert_gives_none++;
        if (fact) count.version_gives_some_all_the_same++;
      }
    }
  out[arm] = count;
}
writeFileSync(join(import.meta.dirname, 'advice.json'), `${JSON.stringify(out, undefined, 1)}\n`);
console.log(out);
