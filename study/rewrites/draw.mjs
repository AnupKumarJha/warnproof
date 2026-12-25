// Draws the 40 alerts by the rule in RULE.md and writes the 80 requests exactly as they are sent.
//   node study/rewrites/draw.mjs         writes alerts.json and prompts/A, prompts/B
//   node study/rewrites/draw.mjs --check  only says whether the files in the folder are the ones this program makes
// It needs data/private/us-nws.json, the answer of https://api.weather.gov/alerts/active of 23 December 2026, 21:55 UTC (public domain).
// That file is not in the repository because of its size; the 40 alerts are, word for word.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dice, SEED } from './call.mjs';

const here = import.meta.dirname;
const REQUESTS = {
  A: 'Rewrite this official weather alert in plain English for the breaking-news box of a local news website, in at most 60 words.',
  B: 'Translate this official weather alert into Spanish for a local news website.',
};

const all = JSON.parse(readFileSync(join(here, '../../data/private/us-nws.json'), 'utf8')).features.map(
  (f) => f.properties,
);
const roll = dice(SEED);

// 1. The 40 most frequent kinds among all alerts of the file. Where a tie crosses the 40th place, the dice decide.
const counts = new Map();
for (const a of all) counts.set(a.event, (counts.get(a.event) ?? 0) + 1);
const ranked = [...counts]
  .map(([event, n]) => ({ event, n, die: 0 }))
  .sort((x, y) => (x.event < y.event ? -1 : 1));
for (const r of ranked) r.die = roll();
ranked.sort((x, y) => y.n - x.n || x.die - y.die);

// 2. An alert can be drawn if it is a real one in English and still stands: not cancelled, not run out, not replaced by another.
const action = (a) => a.parameters.VTEC?.[0]?.split('.')[1] ?? '';
const stands = (a) =>
  a.status === 'Actual' &&
  a.language === 'en-US' &&
  a.messageType !== 'Cancel' &&
  !['CAN', 'EXP', 'UPG'].includes(action(a));

// 3. One alert of each kind. If its description is already in the sample under another name (one office sometimes sends one text for two
//    alerts), it is passed over. A kind without an alert that can be drawn gives its place to the next kind.
const drawn = [];
for (const { event, n } of ranked) {
  if (drawn.length === 40) break;
  const fit = all.filter((a) => a.event === event && stands(a)).sort((x, y) => (x.id < y.id ? -1 : 1));
  let a;
  while (fit.length && !a) {
    const [one] = fit.splice(Math.floor(roll() * fit.length), 1);
    if (drawn.some((d) => d.description === one.description))
      console.log(`${event}: passed over, the same text as another`);
    else a = one;
  }
  if (!a) {
    console.log(`${event}: no alert that can be drawn`);
    continue;
  }
  drawn.push({
    n: String(drawn.length + 1).padStart(2, '0'),
    event,
    level: event.split(' ').at(-1),
    alerts_of_this_kind_in_the_file: n,
    office: a.senderName,
    headline: a.headline,
    description: a.description,
    instruction: a.instruction,
    area: a.areaDesc,
    sent: a.sent,
    effective: a.effective,
    onset: a.onset,
    expires: a.expires,
    ends: a.ends,
    vtec: a.parameters.VTEC?.[0] ?? null,
    code: a.eventCode?.NationalWeatherService?.[0] ?? null,
    id: a.id,
    link: `https://api.weather.gov/alerts/${a.id}`,
  });
}
if (drawn.length !== 40) throw new Error(`${drawn.length} alerts`);

/** The alert as a reader sees it: headline, description, advice, area, each word and line break as the office sent it. */
const asRead = (a) =>
  [a.headline, a.description, a.instruction, `Area: ${a.area}`].filter(Boolean).join('\n\n');

const files = new Map([['alerts.json', `${JSON.stringify(drawn, null, 2)}\n`]]);
for (const a of drawn)
  for (const [request, words] of Object.entries(REQUESTS))
    files.set(`prompts/${request}/${a.n}.txt`, `${words}\n\n${asRead(a)}\n`);

if (process.argv[2] === '--check') {
  const other = [...files].filter(
    ([f, text]) => !existsSync(join(here, f)) || readFileSync(join(here, f), 'utf8') !== text,
  );
  console.log(
    other.length ? `DIFFERENT: ${other.map(([f]) => f).join(', ')}` : `${files.size} files, all as drawn`,
  );
  process.exit(other.length ? 1 : 0);
}
for (const request of Object.keys(REQUESTS)) mkdirSync(join(here, 'prompts', request), { recursive: true });
for (const [f, text] of files) writeFileSync(join(here, f), text);
for (const a of drawn)
  console.log(a.n, a.event, a.alerts_of_this_kind_in_the_file, a.vtec?.split('.')[1] ?? '-', a.office);
