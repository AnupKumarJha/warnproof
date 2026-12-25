// Draws 40 new alerts by RULE.md and writes the requests exactly as they are sent.
//   node study/new-alerts/draw.mjs          writes alerts.json, prompts/plain and prompts/mended
//   node study/new-alerts/draw.mjs --check  only says whether the files in the folder are the ones this program makes
// It needs data/private/us-nws-2.json, the answer of https://api.weather.gov/alerts/active of 25 December 2026, 18:01 UTC (public domain).
// That file is not in the repository because of its size; the 40 alerts are, word for word.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dice, SEED } from '../rewrites/call.mjs';

const here = import.meta.dirname;
/** The two makers whose models could be asked on this day, as in study/english-line. */
export const MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-6', 'gemini-4-hydrogen', 'gemini-4-neon'];
export const READERS = ['gemini-4-hydrogen', 'gemini-4-neon'];
const PLAIN =
  'Rewrite this official weather alert in plain English for the breaking-news box of a local news website, in at most 60 words.';
export const REQUESTS = {
  plain: PLAIN,
  mended: `${PLAIN} Name the level (Warning, Watch or Advisory), give the start and the end with the date and the hour, and keep every unit. The time after "issued" is when the alert was written, not the start.`,
};
export const ARMS = Object.keys(REQUESTS);
/** The alert as a reader sees it: headline, description, advice, area, each word and line break as the office sent it. */
const asRead = (a) => `${[a.headline, a.description, a.instruction, `Area: ${a.area}`].filter(Boolean).join('\n\n')}\n`;
export const alerts = () => JSON.parse(readFileSync(join(here, 'alerts.json'), 'utf8')).map((a) => ({ ...a, official: asRead(a) }));

function draw() {
  const read = (path) => JSON.parse(readFileSync(join(here, path), 'utf8'));
  const all = read('../../data/private/us-nws-2.json').features.map((f) => f.properties);
  const roll = dice(SEED);
  // 1. The kinds in order of how often they occur in the file. Between two that are equally frequent the dice decide.
  const counts = new Map();
  for (const a of all) counts.set(a.event, (counts.get(a.event) ?? 0) + 1);
  const ranked = [...counts].map(([event, n]) => ({ event, n, die: 0 })).sort((x, y) => (x.event < y.event ? -1 : 1));
  for (const r of ranked) r.die = roll();
  ranked.sort((x, y) => y.n - x.n || x.die - y.die);
  // 2. An alert can be drawn if it is a real one in English, still stands, and is new: sent more than a day after the alerts of
  //    study/rewrites were fetched, with a text that is not among them.
  const action = (a) => a.parameters.VTEC?.[0]?.split('.')[1] ?? '';
  const first = new Set(read('../rewrites/alerts.json').map((a) => a.description));
  const fits = (a) =>
    a.status === 'Actual' &&
    a.language === 'en-US' &&
    a.messageType !== 'Cancel' &&
    !['CAN', 'EXP', 'UPG'].includes(action(a)) &&
    Date.parse(a.sent) >= Date.parse('2026-12-24T22:00:00Z') &&
    !first.has(a.description);
  // 3. One alert of each kind; when every kind has had its turn, a second round in the same order, then a third, until there are 40. A text that
  //    is in the sample already is passed over. From the second round on, so is an office that has given an alert of this kind.
  const drawn = [];
  for (let round = 1; drawn.length < 40; round++) {
    const before = drawn.length;
    for (const { event, n } of ranked) {
      if (drawn.length === 40) break;
      const fit = all.filter((a) => a.event === event && fits(a)).sort((x, y) => (x.id < y.id ? -1 : 1));
      let one;
      while (fit.length && !one) {
        const [a] = fit.splice(Math.floor(roll() * fit.length), 1);
        if (!drawn.some((d) => d.description === a.description || (d.event === event && d.office === a.senderName))) one = a;
      }
      if (!one) {
        if (round === 1) console.log(`${event}: no alert that can be drawn`);
        continue;
      }
      drawn.push({
        n: String(drawn.length + 1).padStart(2, '0'),
        round,
        event,
        level: event.split(' ').at(-1),
        alerts_of_this_kind_in_the_file: n,
        office: one.senderName,
        headline: one.headline,
        description: one.description,
        instruction: one.instruction,
        area: one.areaDesc,
        sent: one.sent,
        onset: one.onset,
        ends: one.ends,
        vtec: one.parameters.VTEC?.[0] ?? null,
        id: one.id,
        link: `https://api.weather.gov/alerts/${one.id}`,
      });
    }
    if (drawn.length === before) throw new Error(`only ${drawn.length} alerts can be drawn`);
  }
  return drawn;
}

if (process.argv[1] === import.meta.filename) {
  const drawn = draw();
  const files = new Map([['alerts.json', `${JSON.stringify(drawn, null, 2)}\n`]]);
  for (const a of drawn) for (const arm of ARMS) files.set(`prompts/${arm}/${a.n}.txt`, `${REQUESTS[arm]}\n\n${asRead(a)}`);
  if (process.argv[2] === '--check') {
    const other = [...files].filter(([f, text]) => !existsSync(join(here, f)) || readFileSync(join(here, f), 'utf8') !== text);
    console.log(other.length ? `DIFFERENT: ${other.map(([f]) => f).join(', ')}` : `${files.size} files, all as drawn`);
    process.exit(other.length ? 1 : 0);
  }
  for (const arm of ARMS) mkdirSync(join(here, 'prompts', arm), { recursive: true });
  for (const [f, text] of files) writeFileSync(join(here, f), text);
  for (const a of drawn) console.log(a.n, a.round, a.event, a.alerts_of_this_kind_in_the_file, a.office);
}
