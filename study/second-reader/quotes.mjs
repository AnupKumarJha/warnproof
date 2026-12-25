// Not in RULE.md: does a second AI quote words that are really there? Written while the answers were still coming in and before any of them had been
// looked at; its fingerprint is in replies.sha256. The search is the one the page /rewrite uses to show an answer in the text.
//   npm run build:lib && node study/second-reader/quotes.mjs   writes quotes.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { findQuote, hasWords, readSecondReader } from '../../lib/index.js';
import { READERS, texts } from './texts.mjs';

const here = import.meta.dirname;
const out = {};
for (const reader of READERS) {
  const n = { lines: 0, from_the_text: { quoted: 0, found: 0 }, from_the_alert: { quoted: 0, found: 0 }, not_found: [] };
  for (const t of texts()) {
    const file = join(here, 'replies', reader, `${t.id}.reply.txt`);
    if (!existsSync(file)) continue;
    for (const fault of readSecondReader(readFileSync(file, 'utf8')).faults) {
      n.lines++;
      for (const [side, text, words] of [
        ['from_the_text', t.rewrite, fault.rewrite],
        ['from_the_alert', t.official, fault.official],
      ]) {
        if (!hasWords(words)) continue;
        n[side].quoted++;
        if (findQuote(text, words)) n[side].found++;
        else n.not_found.push({ id: t.id, side, words });
      }
    }
  }
  out[reader] = n;
  console.log(reader, JSON.stringify({ ...n, not_found: n.not_found.length }));
}
writeFileSync(join(here, 'quotes.json'), `${JSON.stringify(out, null, 1)}\n`);
