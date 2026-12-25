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

/** "+05:30" for 330. UTC is "-00:00", as CAP wants it. */
export const offsetText = (minutes: number): string =>
  `${minutes > 0 ? '+' : '-'}${pad(Math.floor(Math.abs(minutes) / 60))}:${pad(Math.abs(minutes) % 60)}`;

function write(moment: number, minutes: number, zone = offsetText(minutes)): string {
  const d = new Date(moment + minutes * 60_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}${zone}`;
}

/** The same moment moved by some hours, written with the same offset. Undefined when the time cannot be read. */
export function addHours(time: string, hours: number): string | undefined {
  const start = millis(time);
  if (Number.isNaN(start)) return undefined;
  const zone = /[+]00:00$/.exec(time.trim())?.[0];
  return write(start + hours * 3_600_000, offsetOf(time), zone);
}

/** The same moment as a clock shows it that many minutes ahead of UTC. Undefined when the time cannot be read. */
export function inZone(time: string, minutes: number): string | undefined {
  const moment = millis(time);
  return Number.isNaN(moment) ? undefined : write(moment, minutes);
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

/**
 * Is this time written in UTC? Then it does not say what the clock on the wall shows. "+00:00" counts as UTC too, because
 * files that mean UTC often write it that way.
 */
export const isUtc = (time: string): boolean => /(?:[+-]00:?00|Z)$/.test(time.trim());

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

const MONTH =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:em[a-z]+)?|oct(?:o?b[a-z]+)?|nov(?:em[a-z]+)?|dec(?:em[a-z]+)?)';
/** Whole Hindi words only: "कल" is also inside "निकलें" (go out), and "रात" inside "गुजरात". */
const HINDI_TIMES =
  'घंट[\\p{L}\\p{M}]*|घण्ट[\\p{L}\\p{M}]*|मिनट[\\p{L}\\p{M}]*|दिनों|आज|कल|सुबह|शाम|दोपहर|रात|रातभर|बजे|(?:सोम|मंगल|बुध|गुरु|शुक्र|शनि|रवि)वार|' +
  'जनवरी|फ़रवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|अक्तूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर';
/**
 * Anything that answers "when": a clock time, a date, a day, "tonight", "next 3 hours". Words that only say how fast to
 * act (now, immediately, तुरंत, तत्काल) are no answer: a message read hours later still says "now".
 */
const TIME_WORDS = [
  /\b\d{1,2}(?:[:.]\d\d)?\s?(?:am|pm|hrs?|hours?|h|mins?|minutes?|days?|IST|UTC|GMT|LT|local time)\b/i,
  /\b\d{1,2}:\d\d\b/,
  /\b\d{4}\s?(?:hrs?|hours|UTC|IST|LT)\b/i,
  /\b(?:today|tonight|tomorrow|overnight|midnight|noon|this (?:morning|afternoon|evening|week|weekend)|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i,
  // Short names of days need a number or a small word beside them: "stay out of the sun" is no day.
  /\b(?:(?:until|till|on|by|from)\s+(?:mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\b|(?:mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)[.,]?\s+\d)/i,
  /\bnext \w+ (?:hours?|days?|minutes?)\b/i,
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b`, 'i'),
  new RegExp(`\\b${MONTH}\\.?\\s+\\d{1,2}`, 'i'),
  /\d{1,4}[/-]\d{1,2}[/-]\d{1,4}/,
  new RegExp(`(?<![\\p{L}\\p{M}])(?:${HINDI_TIMES})(?![\\p{L}\\p{M}])`, 'u'),
  /ਘੰਟ|(?<![\p{L}\p{M}])(?:ਅੱਜ|ਸਵੇਰੇ?|ਰਾਤ)(?![\p{L}\p{M}])/u,
];

export function hasTime(text: string): boolean {
  // The dot in फ़रवरी can be typed as a sign of its own. One spelling for both.
  const plain = latinDigits(text).normalize('NFC');
  if (TIME_WORDS.some((pattern) => pattern.test(plain))) return true;
  // "18.30" is a time. "3.50 m", "42.75" and "25.61,85.14" are not.
  for (const m of plain.matchAll(/(?<![\d.,-])(\d{1,2})\.(\d\d)(?![\d.]|,\d)/g))
    if (Number(m[1]) <= 24 && Number(m[2]) <= 59 && !isUnit(plain.slice(m.index + m[0].length))) return true;
  return false;
}
