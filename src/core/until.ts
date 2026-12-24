/**
 * "until 6 am on 26 December": the end of a warning as the words give it, and dates that cannot be or are already over.
 * Nothing here reads a clock. Hours without am or pm stay open to both halves of the day.
 */
import { latinDigits } from './digits.ts';
import { clockIn, dayNumber, isUnit, offsetOf, wallClock } from './time.ts';

export interface StatedEnd {
  from: number;
  to: number;
  text: string;
  /** Minutes after midnight. Two values when the words do not say which half of the day. Empty when only a day is given. */
  minutes: number[];
  day?: number;
  month?: number;
  year?: number;
  /** "UTC" is compared as UTC. */
  utc: boolean;
  /** Hours from UTC of a zone the words name, such as -6 for CST. A name we do not know is taken to be the zone of the file. */
  zone?: number;
  /** The hour, the minute or the day does not exist: "26 am", "31 February". */
  impossible: boolean;
}

const MONTHS_EN = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const MONTH_EN = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\\.(?=\\s+\\d))?';
const MONTHS_HI = [
  'जनवरी',
  'फ़रवरी|फ़रवरी|फरवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर|सितम्बर',
  'अक्टूबर|अक्तूबर',
  'नवंबर|नवम्बर',
  'दिसंबर|दिसम्बर',
];
const MONTH_HI = `(${MONTHS_HI.join('|')})`;
const monthNumber = (word: string): number =>
  /^[a-z]/i.test(word)
    ? MONTHS_EN.indexOf(word.slice(0, 3).toLowerCase()) + 1
    : MONTHS_HI.findIndex((names) => names.split('|').includes(word)) + 1;

const daysIn = (month: number, year = 2024): number => new Date(Date.UTC(year, month, 0)).getUTCDate();

type Draft = Partial<Omit<StatedEnd, 'from' | 'to' | 'text' | 'minutes'>> & { minutes?: number[] };

function clock(hour: number, minute: number, half: string | undefined, exact: boolean): Draft {
  const impossible = minute > 59 || hour > 24 || (hour === 24 && minute > 0) || (hour > 12 && half === 'a');
  if (impossible) return { impossible };
  const at = (h: number) => (h % 24) * 60 + minute;
  if (half && hour <= 12) return { minutes: [at((hour % 12) + (half === 'p' ? 12 : 0))] };
  return { minutes: exact || hour > 12 || hour === 0 ? [at(hour)] : [at(hour % 12), at((hour % 12) + 12)] };
}

const date = (day: number, month: number, year?: number): Draft => ({
  day,
  month,
  ...(year ? { year } : {}),
  ...(day < 1 || month < 1 || month > 12 || day > daysIn(month, year) ? { impossible: true } : {}),
});

const ZONES: Record<string, number> = {
  AST: -4,
  EDT: -4,
  EST: -5,
  CDT: -5,
  CST: -6,
  MDT: -6,
  MST: -7,
  PDT: -7,
  PST: -8,
  AKDT: -8,
  AKST: -9,
  HST: -10,
  IST: 5.5,
};

/** What can follow "until", each tried once and in any order. */
const PIECES: { kind: 'clock' | 'date' | 'zone'; pattern: RegExp; read: (m: string[]) => Draft }[] = [
  {
    kind: 'clock',
    pattern: /(\d{1,2})(?:[:.]?(\d\d))?\s*([ap])\.?m\b\.?/iy,
    read: ([, h, m, half]) => clock(Number(h), Number(m ?? 0), half?.toLowerCase(), false),
  },
  {
    kind: 'clock',
    pattern: /(\d{1,2})([:.])(\d\d)(?::\d\d)?(?![\d:])(?:\s*(?:hrs?|hours|h)\b)?/iy,
    read: ([all, h, , m]) => clock(Number(h), Number(m), undefined, /^0|h/i.test(all as string)),
  },
  {
    kind: 'clock',
    pattern: /(\d\d)(\d\d)\s*(?:hrs?|hours|h)\b|(\d\d)(\d\d)(?=\s*(?:UTC|GMT|IST|LT)\b)/iy,
    read: ([, h, m, h2, m2]) => clock(Number(h ?? h2), Number(m ?? m2), undefined, true),
  },
  { kind: 'clock', pattern: /(?:12\s+)?noon\b/iy, read: () => ({ minutes: [720] }) },
  { kind: 'clock', pattern: /(?:12\s+)?midnight\b/iy, read: () => ({ minutes: [0] }) },
  { kind: 'zone', pattern: /\(?(UTC|GMT)\b\)?/y, read: () => ({ utc: true }) },
  {
    kind: 'zone',
    pattern: /\(?([A-Z]{2,4}T|LT|local time)\b\)?/y,
    read: ([, name]) => {
      const zone = ZONES[name as string];
      return zone === undefined ? {} : { zone };
    },
  },
  {
    kind: 'date',
    pattern: /(\d{4})-(\d\d)-(\d\d)(?!\d)/y,
    read: ([, y, m, d]) => date(Number(d), Number(m), Number(y)),
  },
  {
    kind: 'date',
    pattern: new RegExp(
      `(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?[\\s-]+${MONTH_EN}(?![a-z])(?:,?[\\s-]+(\\d{4})(?!\\d))?`,
      'iy',
    ),
    read: ([, d, month, y]) => date(Number(d), monthNumber(month as string), y ? Number(y) : undefined),
  },
  {
    kind: 'date',
    pattern: new RegExp(
      `${MONTH_EN}(?![a-z])\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])(?:,?\\s+(\\d{4})(?!\\d))?`,
      'iy',
    ),
    read: ([, month, d, y]) => date(Number(d), monthNumber(month as string), y ? Number(y) : undefined),
  },
];
const SMALL =
  /(?:[\s,/]+|(?:on|at|of|the|about|around)\b|(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b)*/iy;

/** "60 may cause": without a year or an end of the sentence, "may" is more often a verb. */
const isVerb = (word: string | undefined, year: string | undefined, after: string): boolean =>
  /^may$/i.test(word ?? '') &&
  !year &&
  !/^\s*(?:$|[.,;:)]|at\b|to\b|and\b|from\b|until\b|till\b)/i.test(after);

const make = (text: string, from: number, to: number, parts: Draft): StatedEnd => ({
  from,
  to,
  text: text.slice(from, to),
  minutes: [],
  utc: false,
  impossible: false,
  ...parts,
});

function readEnglish(text: string, start: number, at: number): StatedEnd | undefined {
  const parts: Draft = {};
  const seen = new Set<string>();
  let end = 0;
  let here = at;
  for (;;) {
    SMALL.lastIndex = here;
    here += SMALL.exec(text)?.[0].length ?? 0;
    const next = PIECES.find(({ kind, pattern }) => {
      pattern.lastIndex = here;
      return !seen.has(kind) && (kind !== 'zone' || seen.has('clock')) && pattern.test(text);
    });
    if (!next) break;
    next.pattern.lastIndex = here;
    const m = next.pattern.exec(text) as RegExpExecArray;
    // "3.50 m" is a height and "18.30" is a time.
    if (next.kind === 'clock' && m[2] === '.' && isUnit(text.slice(here + m[0].length))) break;
    if (
      next.kind === 'date' &&
      m.some((word) => isVerb(word, /\d{4}/.exec(m[0])?.[0], text.slice(here + m[0].length)))
    )
      break;
    seen.add(next.kind);
    const read = next.read([...m]);
    Object.assign(parts, read, parts.impossible || read.impossible ? { impossible: true } : {});
    here += m[0].length;
    end = here;
  }
  return seen.has('clock') || seen.has('date') ? make(text, start, end, parts) : undefined;
}

const HINDI_END = new RegExp(
  `(?:(\\d{1,2})\\s+${MONTH_HI}(?:\\s+(\\d{4}))?[,\\s]*(?:को\\s+)?)?(?:(?:आज|कल)\\s+)?(?:(सुबह|प्रातः|सवेरे|शाम|सायं|रात|दोपहर)\\s+(?:के\\s+)?)?(?:(\\d{1,2})(?:[:.](\\d\\d))?\\s*बजे\\s*)?(?:(\\d{1,2})\\s+${MONTH_HI}(?:\\s+(\\d{4}))?\\s*)?तक(?![\\p{L}\\p{M}])`,
  'gu',
);

function readHindi(text: string, m: RegExpMatchArray): StatedEnd | undefined {
  const [all, day1, month1, year1, part, hour, minute, day2, month2, year2] = m;
  const [day, month, year] = [day1 ?? day2, month1 ?? month2, year1 ?? year2];
  if (!hour && !day) return undefined;
  const h = Number(hour);
  const half = !part
    ? undefined
    : /सुबह|प्रातः|सवेरे/.test(part)
      ? 'a'
      : part === 'रात'
        ? h === 12 || h <= 5
          ? 'a'
          : 'p'
        : part === 'दोपहर' && h === 11
          ? 'a'
          : 'p';
  const when = hour ? clock(h, Number(minute ?? 0), half, /^0/.test(hour)) : {};
  const on = day ? date(Number(day), monthNumber(month as string), year ? Number(year) : undefined) : {};
  return make(text, m.index as number, (m.index as number) + all.length, {
    ...when,
    ...on,
    impossible: Boolean(when.impossible || on.impossible),
  });
}

/** Every "until ..." that names a time or a day, in English and Hindi. */
export function statedEnds(raw: string): StatedEnd[] {
  const text = latinDigits(raw);
  const out: StatedEnd[] = [];
  for (const m of text.matchAll(/\b(?:until|till|up ?to|through|valid to)\b(?=\s)/gi)) {
    const end = readEnglish(text, m.index, m.index + m[0].length);
    if (end) out.push({ ...end, text: raw.slice(end.from, end.to) });
  }
  for (const m of text.matchAll(HINDI_END)) {
    const end = readHindi(text, m);
    if (end) out.push({ ...end, text: raw.slice(end.from, end.to) });
  }
  return out.sort((a, b) => a.from - b.from);
}

const MINUTE = 60_000;
/** Half an hour: agencies round, and a slip at night is larger. */
const CLOSE = 30;

/** Every moment the words could mean, as wall-clock milliseconds in the zone of the file. */
function meanings(end: StatedEnd, like: number): number[] {
  const near = new Date(like);
  const year = end.year ?? near.getUTCFullYear();
  if (end.day && end.month) {
    const midnight = Date.UTC(year, end.month - 1, end.day);
    // "until midnight on 26 December" is said of both ends of that day.
    return end.minutes.flatMap((m) =>
      m === 0 ? [midnight, midnight + 1440 * MINUTE] : [midnight + m * MINUTE],
    );
  }
  const today = Date.UTC(year, near.getUTCMonth(), near.getUTCDate());
  return end.minutes.flatMap((m) => [-1, 0, 1].map((d) => today + (d * 1440 + m) * MINUTE));
}

/** Does this end agree with a time in the file? Undefined when the two cannot be compared. */
export function agrees(end: StatedEnd, time: string): boolean | undefined {
  const file = wallClock(time, end.utc);
  if (Number.isNaN(file) || end.impossible) return undefined;
  // A file in UTC does not say what the clock on the wall shows.
  if (!end.utc && /[+-]00:?00$|Z$/.test(time.trim())) return undefined;
  if (end.zone !== undefined && end.zone * 60 !== offsetOf(time)) return undefined;
  if (end.minutes.length) return meanings(end, file).some((t) => Math.abs(t - file) < CLOSE * MINUTE);
  const day = Date.UTC(end.year ?? new Date(file).getUTCFullYear(), (end.month ?? 1) - 1, end.day);
  // "until 26 December" ends during that day or in the night after it.
  return file >= day && file <= day + 36 * 60 * MINUTE;
}

/** The end as the file would write it: the first moment after the start that fits the words. */
export function endAsTime(end: StatedEnd, start: string): string | undefined {
  const from = wallClock(start, false);
  const zone = /(?:[+-]\d\d:?\d\d)$/.exec(start.trim())?.[0];
  if (Number.isNaN(from) || !zone || end.utc || end.impossible) return undefined;
  const fits = meanings(end, from)
    .filter((t) => t > from)
    .sort((a, b) => a - b)[0];
  return fits === undefined ? undefined : `${new Date(fits).toISOString().slice(0, 19)}${zone}`;
}

export interface OddDate {
  from: number;
  to: number;
  text: string;
}

const EVERY_DATE = [
  new RegExp(
    `(?<![\\d:.,-])(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?[\\s-]+${MONTH_EN}(?![a-z])(?:,?[\\s-]+(\\d{4})(?!\\d))?`,
    'gi',
  ),
  new RegExp(`(\\d{1,2})\\s+${MONTH_HI}(?:\\s+(\\d{4}))?`, 'gu'),
];
function everyDate(text: string): (OddDate & { day: number; month: number; year?: number })[] {
  return EVERY_DATE.flatMap((pattern) =>
    [...text.matchAll(pattern)].flatMap((m) => {
      const [all, day, month, year] = m as unknown as [string, string, string, string | undefined];
      const to = (m.index as number) + all.length;
      if (isVerb(month, year, text.slice(to, to + 12))) return [];
      const at = { from: m.index as number, to, text: all, day: Number(day), month: monthNumber(month) };
      return [{ ...at, ...(year ? { year: Number(year) } : {}) }];
    }),
  );
}

/** "26 am", "31 February": a time or a day that does not exist. */
export function impossibleTimes(raw: string): OddDate[] {
  const text = latinDigits(raw);
  const out: OddDate[] = statedEnds(text)
    .filter((e) => e.impossible)
    .map(({ from, to }) => ({ from, to, text: raw.slice(from, to) }));
  const add = (from: number, to: number) => {
    if (!out.some((o) => from < o.to && to > o.from)) out.push({ from, to, text: raw.slice(from, to) });
  };
  for (const m of text.matchAll(/(?<![\d:.,-])(?<!\d )(\d{1,2})(?:[:.](\d\d))?\s?([ap])m\b/gi))
    if (clock(Number(m[1]), Number(m[2] ?? 0), m[3]?.toLowerCase(), false).impossible)
      add(m.index, m.index + m[0].length);
  for (const d of everyDate(text)) if (date(d.day, d.month, d.year).impossible) add(d.from, d.to);
  return out.sort((a, b) => a.from - b.from);
}

/** The latest day the words name, when it is already over at `now`. A date without a year is taken as the nearest one. */
export function pastDate(raw: string, now: string): OddDate | undefined {
  const text = latinDigits(raw);
  const today = clockIn(now);
  const here = wallClock(now, false);
  if (!today || Number.isNaN(here)) return undefined;
  const ends = statedEnds(text);
  const moments = everyDate(text)
    .filter((d) => !date(d.day, d.month, d.year).impossible)
    .map((d) => {
      const year = d.year ?? nearestYear(d.day, d.month, here);
      const end = ends.find((e) => e.from <= d.from && e.to >= d.to && e.minutes.length);
      // Without an hour the whole day counts. Midnight can be either end of the day, so the later one is taken.
      const minutes = end ? Math.max(...end.minutes.map((m) => m || 1440)) : 1440;
      return { ...d, at: Date.UTC(year, d.month - 1, d.day) + minutes * MINUTE };
    })
    .sort((a, b) => b.at - a.at);
  const last = moments[0];
  return last && last.at < here
    ? { from: last.from, to: last.to, text: raw.slice(last.from, last.to) }
    : undefined;
}

function nearestYear(day: number, month: number, here: number): number {
  const year = new Date(here).getUTCFullYear();
  const distance = (y: number) => Math.abs(dayNumber(y, month, day) - here / (1440 * MINUTE));
  return [year - 1, year, year + 1].sort((a, b) => distance(a) - distance(b))[0] as number;
}
