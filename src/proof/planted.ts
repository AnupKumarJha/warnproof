/**
 * Planted changes. A program writes a short rewrite of an official alert from the alert's own fields and sentences.
 * Then it changes exactly one thing, and we count how often the comparison notices, and how often it marks a rewrite in
 * which nothing was changed. Every choice comes from the seed, so anybody gets the same rewrites.
 */
import { compareRewrite, type Fact, type FactKind } from '../core/index.ts';
import { toCap, type UsAlert } from './pairs.ts';

export const PLANTS = {
  hour: 'another hour',
  half: 'a.m. and p.m. swapped',
  day: 'the next day',
  zone: 'another time zone',
  level: 'another level',
  number: 'one number changed',
  place: 'one place replaced',
  advice: 'the advice dropped',
  phone: 'one digit of a phone number',
} as const;
export type Plant = keyof typeof PLANTS;

/** Seeds 1 and 20261225 were used while the rules were being mended. This one was run once after that. */
export const SEED = 20261226;
const PER_KIND = 60;

/** Mulberry32: a small, well-known generator, so that a seed gives the same numbers everywhere. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const ZONES: Record<string, string> = {
  '-04:00': 'AST',
  '-05:00': 'EST',
  '-06:00': 'CST',
  '-07:00': 'MST',
  '-08:00': 'PST',
  '-09:00': 'AKST',
  '-10:00': 'HST',
  '+10:00': 'ChST',
};
const LEVELS = ['Warning', 'Watch', 'Advisory'];
const MONTHS = 'January February March April May June July August September October November December'.split(
  ' ',
);
const DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
const UNIT = 'mph|knots|kt|feet|foot|ft|inch(?:es)?|degrees|miles?';
const AMOUNT = new RegExp(`\\d+(?= (?:to \\d+ )?(?:${UNIT})\\b)`);
const PHONE = /\b(?:1-)?\d{3}-\d{3}-\d{4}\b/;
/** "A Freeze Warning means ..." and "rip currents will be ..." tell nobody what to do. */
const NO_ORDER = /\bmeans?\b|\bwill be\b/;
const TIME_WORD =
  /\b(?:\d{1,4} ?[ap]\.?m\b|noon|midnight|today|tonight|tomorrow|morning|afternoon|evening|night|\w+day|January|December)\b/i;

interface Moment {
  hour: number;
  minute: number;
  day: Date;
  zone: string;
}
/** What the clock on the wall shows, read straight from the digits of the file. */
function momentOf(iso: string): Moment | undefined {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):\d\d([+-]\d\d:\d\d)$/.exec(iso);
  const zone = ZONES[m?.[6] ?? ''];
  if (!m || !zone) return undefined;
  const day = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return { hour: Number(m[4]), minute: Number(m[5]), day, zone };
}

type Style = 0 | 1 | 2;
function sayTime({ hour, minute, day, zone }: Moment, style: Style, withZone: boolean): string {
  const h = hour % 12 || 12;
  const m = minute ? `:${String(minute).padStart(2, '0')}` : '';
  const z = withZone ? ` ${zone}` : '';
  const date = `${MONTHS[day.getUTCMonth()]} ${day.getUTCDate()}`;
  const name = DAYS[day.getUTCDay()];
  if (style === 0) return `${h}${m} ${hour < 12 ? 'a.m.' : 'p.m.'}${z} ${name}`;
  if (style === 1) return `${h}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}${z} on ${date}`;
  return `${name}, ${date} at ${h}${m} ${hour < 12 ? 'am' : 'pm'}${z}`;
}

interface Pieces {
  event: string;
  places: string[];
  start?: Moment;
  end: Moment;
  style: Style;
  number: string;
  advice: string;
  phone: string;
}

const sentences = (text: string | undefined): string[] =>
  (text ?? '')
    .split(/\n\s*\n/)
    .flatMap((part) =>
      part
        .replace(/\s+/g, ' ')
        .replace(/^\W*[A-Z ]+\.\.\./, '')
        .match(/[^.!?]+(?:\.\d[^.!?]*)*[.!?]+(?=\s|$)/g),
    )
    .map((s) => (s ?? '').trim())
    .filter((s) => /^[A-Z]/.test(s) && !s.includes('...') && s.length > 15 && s.length < 200);

/** The parts of the rewrite. Undefined for the few alerts without an end, a level or a place to name. */
function piecesOf(a: UsAlert, roll: () => number): Pieces | undefined {
  const style = Math.floor(roll() * 3) as Style;
  const end = momentOf(a.ends ?? '');
  const onset = momentOf(a.onset ?? '');
  const places = a.areaDesc
    .split(';')
    .map((p) => p.trim().replace(/, [A-Z]{2}$/, ''))
    .filter((p) => p.length < 40)
    .slice(0, 3);
  const level = LEVELS.some((l) => a.event.endsWith(` ${l}`));
  if (!end || !level || !places.length || / has been (?:replaced|cancell?ed)/.test(a.headline))
    return undefined;
  const ahead = Date.parse(a.onset ?? a.sent) - Date.parse(a.sent) > 3_600_000;
  return {
    event: a.event,
    places,
    end,
    style,
    ...(ahead && onset ? { start: onset } : {}),
    number: sentences(a.description).find((s) => AMOUNT.test(s) && !TIME_WORD.test(s)) ?? '',
    advice:
      sentences(a.instruction).find((s) => !/\d/.test(s) && !TIME_WORD.test(s) && !NO_ORDER.test(s)) ?? '',
    phone: PHONE.exec(`${a.description}\n${a.instruction}`)?.[0] ?? '',
  };
}

const list = (names: string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

const write = (p: Pieces): string =>
  [
    `${p.event} for ${list(p.places)}${p.start ? ` from ${sayTime(p.start, p.style, false)}` : ''} until ${sayTime(p.end, p.style, true)}.`,
    p.number,
    p.advice,
    p.phone && `For more information call ${p.phone}.`,
  ]
    .filter(Boolean)
    .join(' ');

/** The same pieces with one thing changed, or undefined when the rewrite has nothing of that kind. */
function plant(
  kind: Plant,
  p: Pieces,
  a: UsAlert,
  others: UsAlert[],
  roll: () => number,
): Pieces | undefined {
  const pick = <T>(from: T[]): T => from[Math.floor(roll() * from.length)] as T;
  const { end } = p;
  switch (kind) {
    case 'hour': {
      const half = end.hour < 12 ? 0 : 12;
      return { ...p, end: { ...end, hour: half + ((end.hour - half + 1 + Math.floor(roll() * 11)) % 12) } };
    }
    case 'half':
      return { ...p, end: { ...end, hour: (end.hour + 12) % 24 } };
    case 'day':
      return { ...p, end: { ...end, day: new Date(end.day.getTime() + 86_400_000) } };
    case 'zone':
      return {
        ...p,
        end: { ...end, zone: pick(['EST', 'CST', 'MST', 'PST'].filter((z) => z !== end.zone)) },
      };
    case 'level': {
      const level = p.event.split(' ').at(-1);
      return { ...p, event: p.event.replace(/\w+$/, pick(LEVELS.filter((l) => l !== level))) };
    }
    case 'number': {
      const old = AMOUNT.exec(p.number)?.[0];
      return old
        ? { ...p, number: p.number.replace(AMOUNT, String(Number(old) + 1 + Math.floor(roll() * 9))) }
        : undefined;
    }
    case 'place': {
      // A name from another alert, none of whose words stand in this one.
      const known = `${a.areaDesc} ${a.headline} ${a.description} ${a.instruction}`.toLowerCase();
      for (let k = 0; k < 40; k++) {
        const name = (pick(others).areaDesc.split(';')[0] ?? '').trim().replace(/, [A-Z]{2}$/, '');
        const words = name.toLowerCase().match(/[a-z]{4,}/g) ?? [];
        if (!/^[A-Z][a-z]+(?: [A-Z][a-z]+)?$/.test(name) || words.some((w) => known.includes(w))) continue;
        const places = [...p.places];
        places[Math.floor(roll() * places.length)] = name;
        return { ...p, places };
      }
      return undefined;
    }
    case 'advice':
      return p.advice ? { ...p, advice: '' } : undefined;
    case 'phone': {
      if (!p.phone) return undefined;
      const at = p.phone.length - 1 - Math.floor(roll() * 4);
      const digit = (Number(p.phone[at]) + 1 + Math.floor(roll() * 9)) % 10;
      return { ...p, phone: p.phone.slice(0, at) + digit + p.phone.slice(at + 1) };
    }
  }
}

const LOOK: Record<Plant, FactKind[]> = {
  hour: ['end', 'time'],
  half: ['end', 'time'],
  day: ['end', 'time'],
  zone: ['end', 'time'],
  level: ['level'],
  number: ['amount'],
  place: ['place'],
  advice: ['advice'],
  phone: ['contact'],
};
const isMend = (f: Fact) => f.outcome === 'changed' || f.outcome === 'not in the official text';

export interface Trial {
  plant: Plant;
  alert: UsAlert;
  text: string;
  /** marked: called changed or added. asked: only a question, such as "left out". missed: no word about it. */
  result: 'marked' | 'asked' | 'missed';
}
export interface PlantedRun {
  trials: Trial[];
  /** The rewrites in which nothing was changed, with whatever was marked as changed or added all the same. */
  unchanged: { alert: UsAlert; text: string; marked: Fact[] }[];
}

const running = new Map<number, Promise<PlantedRun>>();
export function plantedRun(alerts: () => Promise<UsAlert[]>, seed = SEED): Promise<PlantedRun> {
  const known = running.get(seed);
  if (known) return known;
  const run = alerts().then((all) => runOn(all, seed));
  running.set(seed, run);
  return run;
}

function runOn(all: UsAlert[], seed: number): PlantedRun {
  const roll = random(seed);
  const shuffled = [...all];
  for (let k = shuffled.length - 1; k > 0; k--) {
    const other = Math.floor(roll() * (k + 1));
    [shuffled[k], shuffled[other]] = [shuffled[other] as UsAlert, shuffled[k] as UsAlert];
  }
  // One alert often comes in several parts with the same words. Each set of words is used once.
  const seen = new Set<string>();
  const able = shuffled.flatMap((alert) => {
    const pieces = piecesOf(alert, roll);
    const text = pieces && write(pieces);
    if (!text || seen.has(text)) return [];
    seen.add(text);
    return [{ alert, pieces, text, official: toCap(alert) }];
  });
  const read = (official: string, text: string) => compareRewrite(official, text, { language: 'en' }).facts;
  const plain = new Map<string, Fact[]>();
  const factsOf = (one: (typeof able)[number]): Fact[] => {
    const facts = plain.get(one.text) ?? read(one.official, one.text);
    plain.set(one.text, facts);
    return facts;
  };
  const unchanged = able
    .slice(0, PER_KIND)
    .map((one) => ({ alert: one.alert, text: one.text, marked: factsOf(one).filter(isMend) }));

  const trials: Trial[] = [];
  for (const kind of Object.keys(PLANTS) as Plant[]) {
    let n = 0;
    for (const one of able) {
      if (n === PER_KIND) break;
      const changed = plant(kind, one.pieces, one.alert, all, roll);
      if (!changed) continue;
      n++;
      const text = write(changed);
      // Only a mark that the unchanged rewrite did not have counts.
      const more = (counts: (f: Fact) => boolean) => {
        const both = (f: Fact) => LOOK[kind].includes(f.kind) && counts(f);
        return read(one.official, text).filter(both).length > factsOf(one).filter(both).length;
      };
      const marked = more((f) => (kind === 'advice' ? f.outcome === 'left out' : isMend(f)));
      const result = marked ? 'marked' : more((f) => f.outcome !== 'kept') ? 'asked' : 'missed';
      trials.push({ plant: kind, alert: one.alert, text, result });
    }
  }
  return { trials, unchanged };
}

/** Wilson's interval at 95 per cent for a share. */
export function interval(hits: number, of: number): [number, number] {
  if (!of) return [0, 1];
  const z = 1.96;
  const p = hits / of;
  const middle = p + (z * z) / (2 * of);
  const spread = z * Math.sqrt((p * (1 - p)) / of + (z * z) / (4 * of * of));
  const whole = 1 + (z * z) / of;
  return [Math.max(0, (middle - spread) / whole), Math.min(1, (middle + spread) / whole)];
}

export { handRun } from './handwritten.ts';
export { changedIn, pairOf, usAlerts } from './pairs.ts';
