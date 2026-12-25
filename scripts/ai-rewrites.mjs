// Writes data/rewrite/ai-rewrites.json from study/rewrites: the 40 official texts, the 480 replies of six AI models, and
// which of them hold a wrong time, number or place according to the readers. The proof page runs the rules on them.
//   node scripts/ai-rewrites.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MODELS } from '../study/rewrites/call.mjs';

const from = 'study/rewrites';
const to = 'data/rewrite/ai-rewrites.json';
const json = (f) => JSON.parse(readFileSync(join(from, f), 'utf8'));
const stands = json('findings.json').filter((f) =>
  ['both readers', 'third reader: stands'].includes(f.decision),
);
const alerts = json('alerts.json').map(({ n, sent }) => {
  const [a, b] = ['A', 'B'].map((request) =>
    readFileSync(join(from, 'prompts', request, `${n}.txt`), 'utf8')
      .split('\n\n')
      .slice(1)
      .join('\n\n'),
  );
  if (a !== b) throw new Error(`${n}: the two requests hold different official texts`);
  return { n, sent, text: a };
});
const replies = ['A', 'B'].flatMap((request) =>
  alerts.flatMap(({ n }) =>
    MODELS.map((model) => ({
      request,
      n,
      model,
      wrong: stands.some((f) => f.request === request && f.alert === n && f.model === model),
      text: readFileSync(join(from, 'replies', request, model, `${n}.reply.txt`), 'utf8'),
    })),
  ),
);
const lines = (list) => list.map((x) => JSON.stringify(x)).join(',\n');
const packed = `{"alerts": [\n${lines(alerts)}\n],\n"replies": [\n${lines(replies)}\n]}\n`;
if (!process.argv.includes('--check')) writeFileSync(to, packed);
else if (readFileSync(to, 'utf8') !== packed) {
  console.error(`${to} is out of date.`);
  process.exit(1);
}
console.log(`${replies.length} replies to ${alerts.length} alerts, ${Math.round(packed.length / 1000)} kB`);
