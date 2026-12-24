/** Times in the file and times in the words. Nothing here reads a clock. */
import { latinDigits, NUMBER_WORDS } from './digits.ts';

const MOMENT = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?(?:(Z)|([+-])(\d\d):?(\d\d))$/;

/**
 * A CAP time as milliseconds, or NaN. It is more forgiving than the format check ("Z" and fractions are read) so that
 * a file with an untidy time still gets its other checks. A time without an offset is NaN: it names no moment.
 */
export function millis(time: string | undefined): number {
  const m = MOMENT.exec(time?.trim() ?? '');
  if (!m) return Number.NaN;
  const [year, month, day, hour, minute, second] = m.slice(1, 7).map((x) => Number(x ?? 0)) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 24 || minute > 59 || second > 59)
    return Number.NaN;
  const offset = m[7] ? 0 : (m[8] === '-' ? -1 : 1) * (Number(m[9]) * 60 + Number(m[10]));
  return Date.UTC(year, month - 1, day, hour, minute, second) - offset * 60_000;
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** The same moment moved by some hours, written with the same offset. Undefined when the time cannot be read. */
export function addHours(time: string, hours: number): string | undefined {
  const start = millis(time);
  if (Number.isNaN(start)) return undefined;
  const offset = /([+-])(\d\d):?(\d\d)$/.exec(time.trim());
  const minutes = offset ? (offset[1] === '-' ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3])) : 0;
  const d = new Date(start + hours * 3_600_000 + minutes * 60_000);
  const zone =
    minutes === 0 && offset?.[1] !== '+' ? '-00:00' : `${offset?.[1]}${offset?.[2]}:${offset?.[3]}`;
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}${zone}`;
}

/** Hour, minute, day and month as the file writes them, in the file's own time zone. */
export function clockIn(
  time: string,
): { hour: number; minute: number; day: number; month: number } | undefined {
  const m = MOMENT.exec(time.trim());
  return m ? { hour: Number(m[4]), minute: Number(m[5]), day: Number(m[3]), month: Number(m[2]) } : undefined;
}

/** Days since 1970. */
export const dayNumber = (year: number, month: number, day: number): number =>
  Date.UTC(year, month - 1, day) / 86_400_000;

/** Minutes ahead of UTC, as the time is written. */
export function offsetOf(time: string): number {
  const offset = /([+-])(\d\d):?(\d\d)$/.exec(time.trim());
  return offset ? (offset[1] === '-' ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3])) : 0;
}

/** What the clock on the wall shows at this moment, as if it were UTC: in the zone the time is written in, or in UTC. */
export const wallClock = (time: string, inUtc: boolean): number =>
  millis(time) + (inUtc ? 0 : offsetOf(time) * 60_000);

/** Does a unit follow the number? "3.50 m" is a height, "18.30" is a time. */
export const isUnit = (after: string): boolean =>
  /^\s*(?:%|°|(?:mm|cm|m|km|kmph|kph|mph|met(?:er|re)s?|ft|feet|foot|inch(?:es)?|in|kg|kn|knots?|mb|hpa|lakh|crore|million|मीटर|मिमी|सेमी|किमी|फीट|फ़ुट|फुट|इंच)(?![\p{L}\p{M}]))/iu.test(
    after,
  );

export interface StatedHours {
  hours: number;
  from: number;
  to: number;
  text: string;
}

const ENGLISH_SPAN =
  /\b(?:next|within|during the next|coming|for the next)\s+(\d+(?:\.\d+)?|[a-z]+(?:[- ]four)?)(?:\s*(?:-|to)\s*(\d+))?\s*(hours?|hrs?|days?|minutes?|mins?)\b/i;
const HINDI_SPAN =
  /(?:अगले|आगामी)\s+(\d+|[\p{L}\p{M}]+)(?:\s*(?:-|से)\s*(\d+))?\s*(घंट[\p{L}\p{M}]*|घण्ट[\p{L}\p{M}]*|दिन[\p{L}\p{M}]*)/u;
const PUNJABI_SPAN = /ਅਗਲੇ\s+(\d+)()\s*(ਘੰਟ[\p{L}\p{M}]*)/u;

/** "next 3 hours", "within 2 to 3 hours" (the larger counts), "अगले तीन घंटे". */
export function statedHours(text: string): StatedHours | undefined {
  const plain = latinDigits(text);
  const m = ENGLISH_SPAN.exec(plain) ?? HINDI_SPAN.exec(plain) ?? PUNJABI_SPAN.exec(plain);
  if (!m) return undefined;
  const [span, first, last, unit] = m as unknown as [string, string, string | undefined, string];
  const amount = last
    ? Number(last)
    : /^\d/.test(first)
      ? Number(first)
      : (NUMBER_WORDS.get(first.toLowerCase()) ?? 0);
  if (!amount) return undefined;
  const hours = amount * (/^(?:day|दिन)/i.test(unit) ? 24 : /^min/i.test(unit) ? 1 / 60 : 1);
  const to = m.index + span.length;
  return { hours, from: m.index, to, text: text.slice(m.index, to) };
}

const MONTH = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
/** Anything that answers "when": a clock time, a date, a day, "tonight", "next 3 hours". */
const TIME_WORDS = [
  /\b\d{1,2}(?:[:.]\d\d)?\s?(?:am|pm|hrs?|hours?|h|IST|UTC|GMT|LT|local time)\b/i,
  /\b\d{1,2}:\d\d\b/,
  /\b\d{4}\s?(?:hrs?|hours|UTC|IST|LT)\b/i,
  /\b(?:today|tonight|tomorrow|now|immediately|overnight|midnight|noon|this (?:morning|afternoon|evening|week|weekend)|mon|tues|wednes|thurs|fri|satur|sun)(?:day)?\b/i,
  /\bnext \w+ (?:hours?|days?)\b/i,
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTH})`, 'i'),
  new RegExp(`\\b(?:${MONTH})\\w*\\.?\\s+\\d{1,2}`, 'i'),
  /\d{1,4}[/-]\d{1,2}[/-]\d{1,4}/,
  /घंट|घण्ट|आज|कल|सुबह|शाम|रात|बजे|तुरंत|तत्काल|दिनों/,
  /ਘੰਟ|ਅੱਜ|ਸਵੇਰ|ਰਾਤ/,
];

export function hasTime(text: string): boolean {
  const plain = latinDigits(text);
  if (TIME_WORDS.some((pattern) => pattern.test(plain))) return true;
  // "18.30" is a time. "3.50 m", "42.75" and "25.61,85.14" are not.
  for (const m of plain.matchAll(/(?<![\d.,-])(\d{1,2})\.(\d\d)(?![\d.]|,\d)/g))
    if (Number(m[1]) <= 24 && Number(m[2]) <= 59 && !isUnit(plain.slice(m.index + m[0].length))) return true;
  return false;
}
