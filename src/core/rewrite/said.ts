/**
 * Every time the words name, in English, Spanish and Hindi: "until 800 PM CST tonight", "hasta las 7 de la noche",
 * "शुक्रवार सुबह 3 बजे तक". This file only reads. What a time means is worked out in `moments.ts`.
 */
import { daysIn } from '../until.ts';
import { END, fold, overlaps, START } from './fold.ts';
import { parted } from './sentences.ts';

type Half = 'a' | 'p';
export type Role = 'end' | 'start' | 'issued' | 'said';

export interface TimeSaid {
  from: number;
  to: number;
  text: string;
  role: Role;
  /** Minutes after midnight. Two values when the words do not say which half of the day; 1440 is the end of the day. */
  minutes?: number[];
  /** Hours after midnight of the day named: "evening" is 16 to 24. */
  part?: [number, number];
  /** 0 is Sunday. */
  weekday?: number;
  /** Without a month in "Thursday the 24th". */
  day?: number;
  month?: number;
  year?: number;
  /** Days from the day of the alert: "today" 0, "tomorrow" 1. Two values for कल, which can be either side. */
  offset?: number[];
  /** Minutes ahead of UTC. Two values when the words leave summer or winter time open: "Central Time". */
  zones?: number[];
  /** -1 for "early", 1 for "late". */
  edge?: -1 | 1;
  /** The other end of "from 5 PM to 9 PM". */
  partner?: TimeSaid;
  /** The words give no day: it was worked out from the other end of the range. */
  inferred?: boolean;
  /** The day stands further to the front of the sentence: "On Friday, a warning is in effect from 8 a.m. to 1 p.m.". */
  front?: TimeSaid;
}

type Feature = Omit<TimeSaid, 'from' | 'to' | 'text' | 'role' | 'partner' | 'front'>;
type Kind = 'clock' | 'part' | 'weekday' | 'date' | 'offset' | 'zone' | 'edge';
interface Atom {
  from: number;
  to: number;
  kinds: Kind[];
  feature: Feature;
}
interface Pattern {
  kinds: Kind[];
  pattern: RegExp;
  /** Undefined when the words are no time after all. `raw` keeps capital letters. */
  read: (m: RegExpExecArray, raw: string) => Feature | undefined;
}

const w = (words: string): RegExp => new RegExp(`${START}(?:${words})${END}`, 'gu');

const at = (hour: number, minute: number, half?: Half): number[] | undefined => {
  if (minute > 59 || hour > 24 || (hour === 24 && minute > 0)) return undefined;
  if (half)
    return hour > 12 || hour === 0 ? undefined : [((hour % 12) + (half === 'p' ? 12 : 0)) * 60 + minute];
  return hour > 12 || hour === 0
    ? [hour * 60 + minute]
    : [(hour % 12) * 60 + minute, ((hour % 12) + 12) * 60 + minute];
};
const clock = (minutes: number[] | undefined): Feature | undefined => minutes && { minutes };

const MONTHS: Record<string, number> = {};
[
  'jan january ene enero जनवरी',
  'feb february febrero फरवरी फ़रवरी',
  'mar march marzo मार्च',
  'apr april abr abril अप्रैल',
  'may mayo मई',
  'jun june junio जून',
  'jul july julio जुलाई',
  'aug august ago agosto अगस्त',
  'sep sept september septiembre setiembre सितंबर सितम्बर',
  'oct october octubre अक्टूबर अक्तूबर',
  'nov november noviembre नवंबर नवम्बर',
  'dec december dic diciembre दिसंबर दिसम्बर',
].forEach((names, k) => {
  for (const name of names.split(' ')) MONTHS[name] = k + 1;
});
const MONTH = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .join('|');
const date = (
  day: string | undefined,
  month: string | number | undefined,
  year?: string,
): Feature | undefined => {
  const d = Number(day);
  const m = typeof month === 'number' ? month : (MONTHS[month ?? ''] ?? 0);
  if (!m || m > 12 || d < 1 || d > daysIn(m)) return undefined;
  return { day: d, month: m, ...(year ? { year: Number(year.length === 2 ? `20${year}` : year) } : {}) };
};

/** "The 24th": the month nearest to the alert is meant. */
const dayOnly = (day: string | undefined): Feature | undefined =>
  Number(day) >= 1 && Number(day) <= 31 ? { day: Number(day) } : undefined;

const WEEKDAYS = [
  'sunday|sun|domingo|dom|रविवार|इतवार',
  'monday|mon|lunes|सोमवार',
  'tuesday|tues|tue|martes|मंगलवार',
  'wednesday|wed|miercoles|बुधवार',
  'thursday|thurs|thur|thu|jueves|गुरुवार|गुरूवार|बृहस्पतिवार|वीरवार',
  'friday|fri|viernes|शुक्रवार',
  'saturday|sat|sabado|शनिवार',
];
const weekday = (name: string): number => WEEKDAYS.findIndex((names) => names.split('|').includes(name));

/** Hours of the day, wide on purpose: forecasters and newsrooms draw these lines in different places. */
const PARTS: [words: string, hours: [number, number]][] = [
  ['madrugada|predawn|pre-dawn|तड़के|तड़के', [0, 7]],
  ['dawn|daybreak|sunrise|amanecer|भोर', [3, 9]],
  ['mid-morning|midmorning|media manana', [8, 12]],
  ['morning|manana|सुबह|सवेरे|प्रातः', [4, 12]],
  ['midday|mid-day', [10, 14]],
  ['mid-afternoon|midafternoon|media tarde', [13, 17]],
  ['afternoon|tarde|दोपहर', [12, 18]],
  ['dusk|sunset|nightfall|anochecer', [16, 21]],
  ['evening|शाम|सायं', [16, 24]],
  ['overnight', [20, 31]],
  ['nighttime|night|noche|रात', [18, 30]],
];
const partOf = (name: string): [number, number] | undefined =>
  PARTS.find(([words]) => words.split('|').includes(name))?.[1];

const NAMED: Record<string, number[]> = {
  est: [-300],
  edt: [-240],
  et: [-300, -240],
  cst: [-360],
  cdt: [-300],
  ct: [-360, -300],
  mst: [-420],
  mdt: [-360],
  mt: [-420, -360],
  pst: [-480],
  pdt: [-420],
  pt: [-480, -420],
  akst: [-540],
  akdt: [-480],
  akt: [-540, -480],
  hst: [-600],
  hast: [-600],
  ast: [-240],
  adt: [-180],
  chst: [600],
  sst: [-660],
  utc: [0],
  gmt: [0],
  ist: [330],
  ईएसटी: [-300],
  सीएसटी: [-360],
  एमएसटी: [-420],
  पीएसटी: [-480],
  एकेएसटी: [-540],
  एचएसटी: [-600],
  आईएसटी: [330],
  यूटीसी: [0],
};
const REGIONS: [words: string, winter: number][] = [
  ['eastern|del este|este|पूर्वी', -300],
  ['central|del centro|मध्य|सेंट्रल|केंद्रीय', -360],
  ['mountain|de la montana|de montana|de las montanas|माउंटेन|पर्वतीय', -420],
  ['pacific|del pacifico|pacifico|प्रशांत|पैसिफिक', -480],
  ['alaska|de alaska|अलास्का', -540],
  ['hawaii|hawaii-aleutian|de hawai|हवाई', -600],
  ['atlantic|del atlantico|atlantico', -240],
  ['chamorro|de chamorro', 600],
];
const NO_SUMMER = new Set([-600, 600]);
function region(name: string, season: string | undefined): Feature {
  const winter = REGIONS.find(([words]) => words.split('|').includes(name))?.[1] ?? 0;
  if (NO_SUMMER.has(winter) || /^(?:standard|estandar|मानक)$/.test(season ?? '')) return { zones: [winter] };
  return { zones: season ? [winter + 60] : [winter, winter + 60] };
}
const REGION = REGIONS.map(([words]) => words)
  .join('|')
  .split('|')
  .sort((a, b) => b.length - a.length)
  .join('|');
const SEASON = 'standard|daylight|daylight saving|estandar|de verano|मानक|डेलाइट';

const HM = '(\\d{1,2})(?:[:.]?(\\d\\d))?';
const AMPM = '\\s?([ap])\\s?\\.?\\s?m(?![\\p{Script=Latin}\\p{N}])(?:\\.(?!\\s*\\n))?';
/** Not the end of a longer number, a price or a version. Chinese writes no space before a number. */
const FREE = '(?<![\\p{Script=Latin}\\p{N}:,$]|(?<!\\.\\.)\\.|\\d/)';
const DAY_NAME =
  '(?:sun|mon|tues|wednes|thurs|fri|satur)day|(?:sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)\\b|christmas|new year';
const PART_NAME = '(?:mid-?)?(?:morning|afternoon)|evening|night';
/** The words after a bare hour that make it one: "10 tonight", "9 Friday morning", "7 in the evening", "5 on Monday". */
const DAY_AFTER = `,?\\s+(?:on\\s+)?(?:early\\s+|late\\s+)?(?:tonight|tomorrow|today|this (?:${PART_NAME})|in the (?:${PART_NAME})|at night|${DAY_NAME})`;
const HOURS = 'one two three four five six seven eight nine ten eleven twelve'.split(' ');
const HOUR = `(\\d{1,2}|${HOURS.join('|')})(?::(\\d\\d))?`;
/** What happens at an hour and not at a height or a speed. */
const CLOCKED =
  '(?:starts?|begins?|ends?|expires?|lifts?|closes?|opens?|(?:high|low) tides? (?:is|are|comes?|hits?|arrives?))';
const HORAS = 'una dos tres cuatro cinco seis siete ocho nueve diez once doce'.split(' ');
const hourOf = (words = ''): number => HOURS.indexOf(words) + 1 || HORAS.indexOf(words) + 1 || Number(words);
/** "7", "7:30", "siete", "7 y media". */
const HORA = `(\\d{1,2}|${HORAS.join('|')})(?:[:.](\\d\\d))?(?:\\s+y\\s+(media|cuarto|quince|treinta))?`;
/** "de la noche" and "de esta noche" make the number before them an hour, whatever stands in front. */
const DE_LA_NOCHE = `\\s+(?:de|en|por)\\s+(?:la|esta)\\s+(?:manana|tarde|noche|madrugada)${END}`;
const MIDDAY = '\\s+(?:del?\\s+)?(?:la\\s+)?(?:mediodia|medianoche)';
/** After "hasta las 7": what would make the seven a number of things. */
const THINGS = `(?![\\p{L}\\p{N}:]|[.,]\\d|${MIDDAY}|\\s+(?:braza|milla|primer|ultim|proxim|mill|kilomet|metro|pulgada|pies|nudo|grado|persona|casa|famili|condado|zona|comunidad|ciudad|isla|carretera|playa|escuela|estacion)|\\s*(?:km|mph|%|°))`;
function hora(m: RegExpExecArray): Feature | undefined {
  const minute = m[2] ?? { media: 30, treinta: 30, cuarto: 15, quince: 15 }[m[3] ?? ''] ?? 0;
  return clock(at(hourOf(m[1]), Number(minute)));
}
/**
 * "Lows from 5 to 10 tonight" and "totals from 4 to 8 Friday" are no hours. In "lows of 20 degrees from 10 tonight" the
 * measure has its number already, so the next one is an hour.
 */
const MEASURED =
  /\b(?:temperatures?|lows|highs|(?:low|high)(?= (?:of|from|near|around|at|by)\b)|chills?|totals?|accumulations?|amounts?|index)\b(?:(?!\b(?:degrees?|inch(?:es)?|feet|foot|mph|knots)\b)[^.;:\n\d]){0,40}(?:\d+\s*(?:to|and|or|-|–)\s*)?$/;
const HINDI_HALF: [RegExp, (h: number) => Half][] = [
  [/^(?:सुबह|सवेरे|प्रातः|तड़के|तड़के)$/, () => 'a'],
  [/^(?:शाम|सायं)$/, () => 'p'],
  [/^रात$/, (h) => (h === 12 || h <= 5 ? 'a' : 'p')],
  [/^दोपहर$/, (h) => (h === 11 ? 'a' : 'p')],
];
const MIDNIGHT = [0, 1440];

/** An hour without "a.m." or "p.m.". Undefined when the words before it measure something. */
function bareHour(m: RegExpExecArray, hour?: string, minute = '0', sure = false): Feature | undefined {
  const n = hourOf(hour);
  const lead = m.input.slice(Math.max(0, m.index - 60), m.index);
  return n < 1 || n > 12 || (!sure && MEASURED.test(lead)) ? undefined : clock(at(n, Number(minute)));
}

const PATTERNS: Pattern[] = [
  {
    kinds: ['date'],
    pattern: /(?<![\d/-])(\d{4})-(\d\d)-(\d\d)(?!\d)/gu,
    read: (m) => date(m[3], Number(m[2]), m[1]),
  },
  {
    kinds: ['date'],
    pattern: /(?<![\d/-])(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d\d)(?![\d/-])/gu,
    // 12/24/2026 and 24/12/2026. Where both readings are possible the American one is taken.
    read: (m) => (Number(m[1]) <= 12 ? date(m[2], Number(m[1]), m[3]) : date(m[1], Number(m[2]), m[3])),
  },
  {
    kinds: ['clock'],
    pattern: new RegExp(`${FREE}${HM}${AMPM}`, 'gu'),
    read: (m) => clock(at(Number(m[1]), Number(m[2] ?? 0), m[3] as Half)),
  },
  {
    // "from 9 to 11 a.m.": the first number is a clock time because the second is.
    kinds: ['clock'],
    pattern: new RegExp(
      `${FREE}(\\d{1,2})(?::(\\d\\d))?(?=\\s*(?:-|–|—|to|and|until|a|y|hasta)\\s*(?:las?\\s+)?${HM}${AMPM})`,
      'gu',
    ),
    read: (m) => (Number(m[1]) <= 12 ? clock(at(Number(m[1]), Number(m[2] ?? 0))) : undefined),
  },
  {
    kinds: ['clock'],
    pattern:
      /(?<![\p{Script=Latin}\p{N}:.,/$-])(\d{1,2}):(\d\d)(?::\d\d)?(?![\d:])(\s?(?:hrs?|hours|horas|h)(?![\p{Script=Latin}\p{N}]))?/gu,
    read: (m) => {
      const exact = m[3] || /^0/.test(m[1] ?? '');
      const hour = Number(m[1]);
      if (exact && hour <= 24 && Number(m[2]) <= 59) return { minutes: [hour * 60 + Number(m[2])] };
      return clock(at(hour, Number(m[2])));
    },
  },
  {
    kinds: ['clock'],
    pattern:
      /(?<![\p{Script=Latin}\p{N}:.,/$-])([01]\d|2[0-4])([0-5]\d)(?=\s?(?:hrs?|hours|utc|gmt|ist)(?![\p{Script=Latin}\p{N}]))(?:\s?(?:hrs?|hours))?/gu,
    read: (m) => ({ minutes: [Number(m[1]) * 60 + Number(m[2])] }),
  },
  {
    kinds: ['clock'],
    pattern: /(?<![\p{Script=Latin}\p{N}:.,/$-])(\d{1,2})\s?h\s?(\d\d)?(?![\p{Script=Latin}\p{N}])/gu,
    read: (m) => (Number(m[1]) <= 24 ? { minutes: [Number(m[1]) * 60 + Number(m[2] ?? 0)] } : undefined),
  },
  {
    kinds: ['clock'],
    pattern: /(?<![\p{Script=Latin}\p{N}:.,/$-])(\d{1,2})(?::(\d\d))? o'clock/gu,
    read: (m) => clock(at(Number(m[1]), Number(m[2] ?? 0))),
  },
  {
    // "until 10 tonight", "by 9 Friday morning": the day after it makes the number an hour.
    kinds: ['clock'],
    pattern: new RegExp(
      `(?<=${START}(until|till|til|by|before|after|at|from|between|through|around|about)\\s+(?:(?:about|around|at|nearly|just after|just before)\\s+)?)${HOUR}(?=${DAY_AFTER})`,
      'gu',
    ),
    read: (m) => bareHour(m, m[2], m[3], /^(?:until|till|til)$/.test(m[1] ?? '')),
  },
  {
    // "from 5 to 10 tonight", "from 11 tonight to 9 tomorrow": the hour that goes with the first or the second.
    kinds: ['clock'],
    pattern: new RegExp(
      `(?<=${START}(?:from|between)\\s+)${HOUR}(?=\\s*(?:-|–|—|to|and|until|till|through)\\s*${HOUR}${DAY_AFTER})`,
      'gu',
    ),
    read: (m) => bareHour(m, m[1], m[2]),
  },
  {
    kinds: ['clock'],
    pattern: new RegExp(
      `(?<=${START}(?:from|between)\\s+${HOUR}[^.;\\n]{0,30}?\\s*(?:-|–|—|to|and|until|till|through)\\s*)${HOUR}(?=${DAY_AFTER})`,
      'gu',
    ),
    read: (m) => bareHour(m, m[3], m[4]),
  },
  {
    // "8 in the morning to 1 in the afternoon".
    kinds: ['clock'],
    pattern: new RegExp(
      `(?<![\\p{L}\\p{N}:.,/$-])${HOUR}(?=\\s+(?:in the (?:morning|afternoon|evening)|at night)${END})`,
      'gu',
    ),
    read: (m) => bareHour(m, m[1], m[2]),
  },
  {
    // "8 a.m. Eastern, 7 Central": the second clock of a region on the border of two zones.
    kinds: ['clock'],
    pattern:
      /(?<=(?:\d\s?[ap]\.?\s?m\.?\s*(?:eastern|central|mountain|pacific|[ecmp][sd]?t)|noon(?:\s+(?:eastern|central|mountain|pacific))?)\s*(?:[/(,]|or)\s*)(\d{1,2})(?::(\d\d))?(?=\s+(?:eastern|central|mountain|pacific|[ecmp][sd]?t)(?![\p{L}\p{N}]))/gu,
    read: (m) => (Number(m[1]) <= 12 ? clock(at(Number(m[1]), Number(m[2] ?? 0))) : undefined),
  },
  {
    // "until 10", "until Friday at 10", "Friday morning at 9", "it ends at 6", "high tide is at 11".
    kinds: ['clock'],
    pattern: new RegExp(
      `(?<=${START}(?:until|till|(?:${DAY_NAME}|tonight|tomorrow|today|${PART_NAME})(?:\\s+(?:${PART_NAME}))?,?\\s+(?:at|by)|${CLOCKED}\\s+(?:at|by))\\s+)${HOUR}(?=\\s*(?:[.,;)](?!\\d)|$|\\n|and\\b|in\\b|for\\b|with\\b))`,
      'gu',
    ),
    read: (m) => bareHour(m, m[1], m[2], true),
  },
  {
    // "8 de la mañana", "las 7 de esta noche".
    kinds: ['clock'],
    pattern: new RegExp(`(?<![\\p{L}\\p{N}:.,/$-])${HORA}(?=${DE_LA_NOCHE})`, 'gu'),
    read: hora,
  },
  {
    // "de 8 a 1 de la tarde": the first number is an hour because the second is.
    kinds: ['clock'],
    pattern: new RegExp(
      `(?<=${START}(?:de|desde|entre)\\s+(?:las?\\s+)?)${HORA}(?=\\s*(?:-|–|—|a|y|hasta)\\s*(?:las?\\s+)?(?:\\d{1,2}|${HORAS.join('|')})(?::\\d\\d)?${DE_LA_NOCHE})`,
      'gu',
    ),
    read: hora,
  },
  {
    // "hasta las 7": after these words the number is an hour, unless things are counted.
    kinds: ['clock'],
    pattern: new RegExp(
      `(?<=${START}(?:hasta|desde|entre|partir de|antes de|despues de|hacia|alrededor de) las? )${HORA}${THINGS}`,
      'gu',
    ),
    read: hora,
  },
  {
    // "de las 7 a las 9". "A las 3 comunidades" is no hour, so here the words after it have to agree.
    kinds: ['clock'],
    pattern: new RegExp(
      `(?<=${START}(?:de|y|a|sobre) las? )${HORA}(?!${MIDDAY})(?=\\s*(?:[.,;)]|$|\\n|-|–|del |hoy|manana|esta |este |en punto|horas?${END}|para |y |a |hasta |de (?:hoy|manana|este )|(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)))`,
      'gu',
    ),
    read: hora,
  },
  {
    kinds: ['clock'],
    pattern: new RegExp(
      `(?:(सुबह|सवेरे|प्रातः|तड़के|तड़के|शाम|सायं|रात|दोपहर)\\s+(?:के\\s+|को\\s+)?)?(?<![\\p{N}:.,])${HM}\\s*बजे`,
      'gu',
    ),
    read: (m) => {
      const hour = Number(m[2]);
      if (m[1] === 'रात' && hour === 12) return { minutes: MIDNIGHT };
      const half = HINDI_HALF.find(([words]) => words.test(m[1] ?? ''))?.[1](hour);
      return clock(at(hour, Number(m[3] ?? 0), hour > 12 ? undefined : half));
    },
  },
  { kinds: ['clock'], pattern: w('(?:12 (?:del )?)?(?:noon|mediodia)'), read: () => ({ minutes: [720] }) },
  {
    kinds: ['clock'],
    pattern: w('(?:12 (?:de (?:la )?)?)?(?:midnight|medianoche|आधी रात|मध्यरात्रि|अर्धरात्रि)'),
    read: () => ({ minutes: MIDNIGHT }),
  },
  {
    // The first day of "Dec. 24-25" does not go with the weekday before it: "Thursday and Friday, Dec. 24-25".
    kinds: ['date', 'weekday'],
    pattern: new RegExp(
      `${START}(${MONTH})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d%]|:\\d|\\s?[ap]\\.?\\s?m)(?=\\s?[-–]\\s?\\d{1,2}(?!\\d))`,
      'gu',
    ),
    read: (m, raw) => (m[1] === 'may' && raw.startsWith('may') ? undefined : date(m[2], m[1])),
  },
  {
    kinds: ['date'],
    pattern: new RegExp(
      `${START}(${MONTH})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d%]|:\\d|\\s?[ap]\\.?\\s?m)(?:,?\\s+(?:de(?:l)?\\s+)?(\\d{4})(?!\\d))?`,
      'gu',
    ),
    // "Gusts may 50 mph" is no date. Nobody writes the month without its capital in English.
    // "Boya de mar 2" is a buoy at sea; the month is "Mar 2" or "mar. 2".
    read: (m, raw) =>
      (m[1] === 'may' && raw.startsWith('may')) || /^mar\s/.test(raw) ? undefined : date(m[2], m[1], m[3]),
  },
  {
    kinds: ['date'],
    pattern: new RegExp(
      `(?<![\\p{N}:.,/-])(\\d{1,2})(?:st|nd|rd|th|\\.?º|ro)?\\s+(?:of\\s+|de\\s+)?(${MONTH})${END}(?:\\.?,?\\s+(?:de(?:l)?\\s+)?(\\d{4})(?!\\d))?`,
      'gu',
    ),
    read: (m, raw) => (m[2] === 'may' && !/May|MAY/.test(raw) ? undefined : date(m[1], m[2], m[3])),
  },
  {
    // "Thursday and Friday, Dec. 24-25": the second day. The month before it is the month of both.
    kinds: ['date', 'weekday'],
    pattern: new RegExp(
      `(?<=${START}(${MONTH})\\.?\\s+\\d{1,2}\\s?[-–]\\s?)(\\d{1,2})(?![\\d%]|:\\d|\\s?[ap]\\.?\\s?m)`,
      'gu',
    ),
    read: (m) => date(m[2], m[1]),
  },
  {
    // "12/24: ..." and "Thursday 12/24". A half inch, "1/2 inch", is no date.
    kinds: ['date'],
    pattern: new RegExp(
      `(?<=(?:^|\\n)\\s*|${START}(?:${DAY_NAME}|on|until|through),?\\s+)(\\d{1,2})/(\\d{1,2})(?=\\s*(?:[:,;)–—-]|\\.(?!\\d)|$|\\n|at |from |until ))`,
      'gu',
    ),
    read: (m) => date(m[2], Number(m[1])),
  },
  {
    // "until 7 p.m. on the 24th".
    kinds: ['date'],
    pattern: new RegExp(
      `(?<=${START}(?:on|until|till|through|thru|by|to|from|${DAY_NAME}),?\\s+the\\s+)(\\d{1,2})(?:st|nd|rd|th)(?=\\s*(?:[.,:;)–—-]|$|\\n|at |from |until |to |in |for |and ))`,
      'gu',
    ),
    read: (m) => dayOnly(m[1]),
  },
  {
    // "hasta las 7 de la noche del jueves 24", "el día 24".
    kinds: ['date'],
    pattern:
      /(?<=(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|(?:el|del) dia) )(\d{1,2})(?=\s*(?:[.,:;)–—-](?!\d)|$|\n|a las? |de (?!la|esta)|desde |hasta |en |para |y |al? ))/gu,
    read: (m) => dayOnly(m[1]),
  },
  { kinds: ['date'], pattern: w('christmas eve|nochebuena'), read: () => ({ day: 24, month: 12 }) },
  {
    kinds: ['date'],
    pattern: w('christmas day|dia de navidad|christmas(?= (?:morning|afternoon|evening|night))'),
    read: () => ({ day: 25, month: 12 }),
  },
  { kinds: ['date'], pattern: w("new year's eve|nochevieja"), read: () => ({ day: 31, month: 12 }) },
  { kinds: ['date'], pattern: w("new year's day|dia de ano nuevo"), read: () => ({ day: 1, month: 1 }) },
  {
    kinds: ['offset', 'part'],
    pattern: w('tonight|esta noche|आज रात'),
    read: () => ({ offset: [0], part: [17, 31] }),
  },
  {
    kinds: ['offset', 'part'],
    pattern: w('(?:this|esta) (morning|afternoon|evening|manana|tarde|madrugada)'),
    read: (m) => ({ offset: [0], part: partOf(m[1] ?? '') as [number, number] }),
  },
  { kinds: ['offset'], pattern: w('pasado manana'), read: () => ({ offset: [2] }) },
  { kinds: ['offset'], pattern: w('today|hoy|आज'), read: () => ({ offset: [0] }) },
  {
    kinds: ['part'],
    pattern: w(
      '(?:(?:de|por|en|a) )?la (manana|tarde|noche|madrugada)|(?<=(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo) )(noche|tarde)',
    ),
    read: (m) => ({ part: partOf(m[1] ?? m[2] ?? '') as [number, number] }),
  },
  { kinds: ['offset'], pattern: w('tomorrow|manana'), read: () => ({ offset: [1] }) },
  { kinds: ['offset'], pattern: w('कल'), read: () => ({ offset: [1, -1] }) },
  { kinds: ['offset'], pattern: w('परसों'), read: () => ({ offset: [2, -2] }) },
  {
    kinds: ['part'],
    pattern: w(PARTS.map(([words]) => words.replace(/\|(?:manana|tarde|noche)\b/g, '')).join('|')),
    read: (m) => {
      const part = partOf(m[0]);
      return part && { part };
    },
  },
  {
    kinds: ['weekday'],
    pattern: w(`(${WEEKDAYS.join('|')})(?:\\.(?=\\s|,|\\.))?`),
    read: (m, raw) => {
      const name = m[1] as string;
      // "Stay out of the sun" and "the winds sat over the bay" are no days; "Sun." and "SAT" may be.
      if (/^(?:sun|sat|wed|mon|dom)$/.test(name) && !/^[A-Z]/.test(raw)) return undefined;
      if (name === 'sun' && !/^(?:SUN|Sun\.)/.test(raw)) return undefined;
      return { weekday: weekday(name) };
    },
  },
  {
    kinds: ['edge'],
    pattern: w(
      'early|temprano(?: en)?|(?:a |en )?(?:las )?primeras horas(?: de(?! la ))?|a primera hora(?: de)?',
    ),
    read: () => ({ edge: -1 }),
  },
  {
    kinds: ['edge'],
    pattern: w(
      'late|tarde en(?= la noche)|(?:a |en )?(?:las )?(?:ultimas|altas) horas(?: de(?! la ))?|a ultima hora(?: de)?|देर',
    ),
    read: () => ({ edge: 1 }),
  },
  {
    kinds: ['zone'],
    pattern: w(`${Object.keys(NAMED).join('|')}`),
    // "et", "ist" and "pt" are also ordinary words or shortenings.
    read: (m, raw) => (/^[a-z]/.test(raw) ? undefined : { zones: NAMED[m[0]] as number[] }),
  },
  {
    kinds: ['zone'],
    pattern: w(`(${REGION}) (?:(${SEASON}) )?(?:time|समय)`),
    read: (m) => region(m[1] ?? '', m[2]),
  },
  {
    kinds: ['zone'],
    pattern: w(`(?:hora|tiempo) (?:(${SEASON}) )?(${REGION})(?: (${SEASON}))?`),
    read: (m) => region(m[2] ?? '', m[1] ?? m[3]),
  },
  {
    kinds: ['zone'],
    pattern: w(
      '(eastern|central|mountain|pacific)(?=\\s*(?:[,.;:)(/–—-]|$|(?:on|and|or|to|until|till|through|thru|tonight|today|tomorrow|this|early|late|christmas) |tonight|today|tomorrow|mon|tue|wed|thu|fri|sat|sun))',
    ),
    read: (m) => region(m[1] ?? '', undefined),
  },
];

/** What may stand between two pieces of one time: "5 PM on Thursday", "jueves a las 5". */
const GLUE =
  /^(?:[\s,()]|(?<![\p{L}\p{M}])(?:on|at|of|the|this|in|en punto|horas|hrs?|las|la|los|el|este|esta|proximo|del|de|por|en|around|about|local time|time|hora local|को|के|की|का|लगभग|करीब|क़रीब)(?![\p{L}\p{M}]))*$/u;
const GLUE_TO_CLOCK =
  /^(?:[\s,()]|(?<![\p{L}\p{M}])(?:on|at|the|this|in|a|al|las|la|el|este|del|de|por|en|around|about|को|के|लगभग|करीब|क़रीब)(?![\p{L}\p{M}]))*$/u;

function atomsIn(text: string, raw: string): Atom[] {
  const atoms: Atom[] = [];
  for (const { kinds, pattern, read } of PATTERNS)
    for (const m of text.matchAll(pattern)) {
      const from = m.index;
      const to = from + m[0].length;
      if (atoms.some((a) => from < a.to && a.from < to)) continue;
      const feature = read(m as RegExpExecArray, raw.slice(from, to));
      if (feature) atoms.push({ from, to, kinds, feature });
    }
  return atoms.sort((a, b) => a.from - b.from);
}

const SAME_AGAIN = /^[\s,(/–—-]*(?:(?:or|that is|which is|that's|o|o sea|es decir)(?![\p{L}]))?[\s,]*$/u;

interface Cluster extends Feature {
  from: number;
  to: number;
  kinds: Set<Kind>;
  /** "715 PM EST /615 PM CST/": the second is the first again. */
  again?: Cluster;
}

function clustersIn(text: string, atoms: Atom[]): Cluster[] {
  const out: Cluster[] = [];
  let last: Cluster | undefined;
  for (const atom of atoms) {
    const gap = last ? text.slice(last.to, atom.from) : '';
    const isClock = atom.kinds.includes('clock');
    const near = last !== undefined && !/\n\s*\n/.test(gap);
    const glued = near && (GLUE.test(gap) || (isClock && GLUE_TO_CLOCK.test(gap)));
    const clash = last && atom.kinds.some((k) => last?.kinds.has(k));
    if (last && near && isClock && last.kinds.has('clock') && /^\s*[/(]\s*$/.test(gap)) {
      last = { ...atom.feature, from: atom.from, to: atom.to, kinds: new Set(atom.kinds), again: last };
      out.push(last);
    } else if (last && (glued || (near && last.again && /^\s*[/)]\s*$/.test(gap))) && !clash) {
      Object.assign(last, atom.feature);
      last.to = atom.to;
      for (const k of atom.kinds) last.kinds.add(k);
    } else {
      last = { ...atom.feature, from: atom.from, to: atom.to, kinds: new Set(atom.kinds) };
      out.push(last);
    }
  }
  // "8 a.m. Eastern, 7 a.m. Central": two clocks for one moment, without a bracket or a stroke.
  out.forEach((c, k) => {
    const first = out[k - 1];
    if (!first || c.again || !first.zones || !c.zones || !SAME_AGAIN.test(text.slice(first.to, c.from)))
      return;
    const same = c.minutes?.filter((m) =>
      first.minutes?.some((n) =>
        first.zones?.some((z, i) => (n - z - (m - (c.zones?.[i] ?? c.zones?.[0] ?? 0))) % 1440 === 0),
      ),
    );
    if (same?.length) Object.assign(c, { minutes: same, again: first });
  });
  // The day after "/615 PM CST/ Thursday" belongs to both clocks, and so does a day before them.
  for (const c of out)
    if (c.again) {
      const { minutes, zones, from, to, kinds, again, ...day } = c;
      const { minutes: _m, zones: _z, from: _f, to: _t, kinds: _k, again: _a, ...before } = c.again;
      Object.assign(c.again, { ...day, ...before });
      Object.assign(c, { ...before, ...day });
    }
  // A zone or "early" by itself is no time.
  return out.filter((c) => [...c.kinds].some((k) => k !== 'zone' && k !== 'edge'));
}

const SMALL =
  '(?:(?:at|on|by|about|around|approximately|roughly|near|nearly|just|shortly|sometime|at least|the|end of|as|late|early|las?|el|los|al|a|alrededor|de|aproximadamente|cerca|por|lo menos|al menos)\\s+)*';
const before = (words: string): RegExp => new RegExp(`${START}(?:${words})[\\s:]+${SMALL}$`, 'u');
const ENDS = before(
  "until|till|'til|til|through|thru|up to|ending|ends?|ended|expir(?:es?|ing|ed)|no later than|hasta|vence|vencen|(?:is|are|be|being) (?:lifted|over|dropped)|runs? out|finish(?:es)?|concludes?|comes? to an end|termina|terminan|terminara|finaliza|finalizan|finalizara|expira|expiran|expirara|concluye|culmina",
);
const STARTS = before(
  'from|starting|starts?|started|beginning|begins?|began|since|effective|takes? effect|taking effect|goes into effect|go into effect|into effect|kicks? in|desde|a partir|comienza|comienzan|comenzando|comenzara|empieza|empezando|empezara|inicia|iniciara|entra en vigor|entrara en vigor|entra en vigencia',
);
const ISSUED = before('issued|updated|posted|as of|emitid[oa]s?|emitio|publicad[oa]s?|actualizad[oa]s?|जारी');
const BETWEEN = before('between|entre');
/** "The highest stage in the 24 hours ending at 4 PM" looks back. */
const LOOKS_BACK = new RegExp(`\\b(?:hours?|period|day) ending[\\s:]+${SMALL}$`, 'u');
/** ".SAT THROUGH SUN..." heads a line of a sea forecast and says nothing about the warning. */
const FORECAST_LINE = /(?:^|\n)\.[a-z][a-z ]{2,40}\.{2,3}/g;
const FROM_ES = /(?<![\p{L}])(?:de|del|desde)\s+(?:las?\s+|el\s+)?$/u;
const TO =
  /^\s*,?\s*(?:to|until|till|through|thru|-|–|—|hasta|through to)\s*(?:(?:at|about|around|the|las?|el|late|early)\s+)*$/u;
const TO_ES = /^\s*(?:a|al)\s*(?:las?\s+|la\s+)?$/u;
const AND = /^\s*(?:and|y)\s*(?:las?\s+)?$/u;
const HINDI_UNTIL = /^\s*(?:तक)(?![\p{L}\p{M}])/u;
const HINDI_FROM = /^\s*(?:से)(?![\p{L}\p{M}])/u;

export const hasDay = (t: Cluster | TimeSaid): boolean =>
  t.weekday !== undefined || t.day !== undefined || t.offset !== undefined;

/** The day of another time, moved by one day at most. */
export function dayOf({ weekday, day, month, year, offset }: TimeSaid, move: number): Feature {
  const out: Feature = {};
  if (weekday !== undefined) out.weekday = (weekday + move + 7) % 7;
  if (day !== undefined && month === undefined) out.day = day + move;
  else if (day !== undefined && month !== undefined) {
    const moved = new Date(Date.UTC(year ?? 2024, month - 1, day + move));
    Object.assign(out, { day: moved.getUTCDate(), month: moved.getUTCMonth() + 1 });
    if (year !== undefined) out.year = moved.getUTCFullYear();
  }
  if (offset) out.offset = offset.map((k) => k + move);
  return out;
}

/** Where a new thought begins, so that a day before it says nothing about an hour after it. */
const OTHER_THOUGHT =
  /;|(?<![\p{L}])(?:but|so|while|although|though|pero|aunque|mientras|लेकिन)(?![\p{L}\p{M}])/u;
const AND_THEN = /(?<![\p{L}])(?:and|y|और)(?![\p{L}\p{M}])/u;
/** Nothing but small words between the beginning of a sentence and a day: "On Friday, ...", "El viernes ...". */
const AT_THE_FRONT =
  /^[\s"'“”*•–—-]*(?:(?:on|for|come|by|para|por|from|this|early|late|starting|beginning|el|este|para el|desde el|a partir del)\s+)*$/;

/**
 * "On Friday, a warning is in effect from 8 a.m. to 1 p.m.", "Dec. 25: warning, 8 a.m. to 1 p.m.": the day in front
 * belongs to every hour of the sentence that has none of its own.
 */
function takeFrontDays(
  raw: string,
  text: string,
  said: readonly TimeSaid[],
  clusters: readonly Cluster[],
): void {
  const sentenceEnds = parted(raw);
  said.forEach((t, k) => {
    if (!t.minutes || hasDay(t) || t.role === 'issued') return;
    const front = said
      .slice(0, k)
      .filter((d) => hasDay(d) && !sentenceEnds(d.from, t.from))
      .at(-1);
    if (!front || front.minutes || (front.role !== 'said' && front.role !== 'start')) return;
    // "Until 10 a.m. Friday" has its day behind it, and so has "from 8 a.m. to 1 p.m. Friday".
    const between = text.slice(front.to, t.from);
    if (OTHER_THOUGHT.test(between)) return;
    const lead = text.slice(0, front.from);
    const opens = Math.max(0, ...[...lead.matchAll(/\n|[.!?।:](?=\s)/g)].map((m) => m.index + 1));
    if (AND_THEN.test(between) && !AT_THE_FRONT.test(lead.slice(opens))) return;
    const part = front.part;
    // "Tonight ... until 7 a.m." ends tomorrow.
    const over =
      part && t.minutes.length === 1 && t.minutes.every((m) => m < (part[0] - 1) * 60) && t.role !== 'start';
    Object.assign(t, dayOf(front, over ? 1 : 0), { front });
    if (part && t.minutes.length > 1 && !t.part) t.part = part;
    if (clusters[k]?.again && said[k - 1]?.front === front) t.role = (said[k - 1] as TimeSaid).role;
  });
}

/** Every time in the text, in order. Positions refer to `raw`. */
export function timesSaid(raw: string): TimeSaid[] {
  // A line that ends inside "this\nevening" is no end of anything. As long as before, so that positions stay.
  const text = fold(raw.replace(/(?<=[\p{L}\p{N},/])\n(?=[\p{Ll}\p{N}(/])/gu, ' '));
  const clusters = clustersIn(text, atomsIn(text, raw));
  const heads = [...text.matchAll(FORECAST_LINE)].map((m) => ({ from: m.index, to: m.index + m[0].length }));
  const inHead = (c: { from: number; to: number }) => heads.some((h) => overlaps(h, c));
  const said: TimeSaid[] = clusters.map((c): TimeSaid => {
    const { kinds: _kinds, again: _again, ...rest } = c;
    const lead = text.slice(Math.max(0, c.from - 80), c.from);
    const tail = text.slice(c.to, c.to + 6);
    const role: Role = ISSUED.test(lead)
      ? 'issued'
      : inHead(c) || LOOKS_BACK.test(lead)
        ? 'said'
        : ENDS.test(lead) || HINDI_UNTIL.test(tail)
          ? 'end'
          : STARTS.test(lead) || HINDI_FROM.test(tail)
            ? 'start'
            : 'said';
    return { ...rest, role, text: raw.slice(c.from, c.to) };
  });
  for (const s of said) if (s.part) Object.assign(s, half(s));
  takeFrontDays(raw, text, said, clusters);
  said.forEach((b, k) => {
    const c = clusters[k] as Cluster;
    const again = c.again && said[clusters.indexOf(c.again)];
    if (again) {
      b.role = again.role;
      if (again.partner) b.partner = again.partner;
      return;
    }
    // Two clocks for one moment count as one step back: "from 7 AM EST /6 AM CST/ to 4 PM EST".
    let j = k - 1;
    while (clusters[j]?.again) j--;
    const a = said[j];
    const nearest = said[k - 1];
    if (!a || !nearest) return;
    const gap = text.slice(nearest.to, b.from).replace(/^\s*\//, '');
    const lead = text.slice(Math.max(0, a.from - 40), a.from);
    const range =
      TO.test(gap) ||
      (HINDI_FROM.test(gap) && b.role === 'end') ||
      (TO_ES.test(gap) && (FROM_ES.test(lead) || a.minutes !== undefined)) ||
      (AND.test(gap) && BETWEEN.test(lead));
    if (!range || a.role === 'end' || a.role === 'issued' || inHead(b)) return;
    a.role = 'start';
    b.role = 'end';
    a.partner = b;
    b.partner = a;
    // "From 10 PM to 5 AM Thursday" starts on Wednesday, and "from 5 PM Thursday to 3 AM" ends on Friday.
    const overnight = a.minutes && b.minutes && Math.min(...a.minutes) >= Math.max(...b.minutes) ? 1 : 0;
    // "Tonight from 10 until 1 p.m. Thursday": the day and its part stand before the small word.
    const before = said[clusters.indexOf(clusters[j] as Cluster) - 1];
    if (
      before &&
      !hasDay(a) &&
      !a.part &&
      !before.minutes &&
      /^\s*,?\s*(?:from|between)\s+$/.test(text.slice(before.to, a.from))
    ) {
      const { part, weekday, day, month, year, offset } = before;
      const known = { part, weekday, day, month, year, offset };
      Object.assign(a, Object.fromEntries(Object.entries(known).filter(([, v]) => v !== undefined)));
    }
    // "On Friday, from 10 p.m. to 5 a.m.": the end took the day in front too, and lies a day later.
    if (b.front && a.front === b.front && a.minutes) Object.assign(b, dayOf(a, overnight));
    if (!hasDay(a)) Object.assign(a, dayOf(b, -overnight), { inferred: true });
    else if (!hasDay(b) && (b.minutes || !b.part)) Object.assign(b, dayOf(a, overnight));
    // "Friday morning through afternoon" is one day, and "Thursday night through morning" two.
    else if (!hasDay(b) && a.part && b.part) Object.assign(b, dayOf(a, b.part[0] < a.part[0] ? 1 : 0));
    if (!a.zones && b.zones) a.zones = b.zones;
    if (!b.zones && a.zones) b.zones = a.zones;
  });
  for (const s of said) Object.assign(s, half(s));
  return said;
}

/** "7 de la noche" is 19:00: the part of the day settles which half is meant. So does the end of "6 to 9 p.m.". */
function half({ minutes = [], part, role, partner }: TimeSaid): Partial<TimeSaid> {
  if (minutes.length < 2 || minutes.includes(1440)) return {};
  // "1 Friday morning" is an hour after midnight, however early that is for a morning.
  if (part && part[1] === 12) return { minutes: minutes.filter((m) => m < 720) };
  if (part) {
    const inside = (slack: number) =>
      minutes.filter((m) => [m / 60, m / 60 + 24].some((h) => h >= part[0] - slack && h <= part[1] + slack));
    const fits = inside(0).length ? inside(0) : inside(1);
    return fits.length ? { minutes: fits } : {};
  }
  const [end, ...more] = partner?.minutes ?? [];
  if (role !== 'start' || end === undefined || more.length) return {};
  const earlier = minutes.filter((m) => m < end);
  return earlier.length ? { minutes: [Math.max(...earlier)] } : {};
}

/** "until further notice" is an end without a time. */
export const FURTHER_NOTICE =
  /(?<![\p{L}])(?:until|till) further notice|hasta (?:un )?(?:nuevo aviso|proximo aviso|previo aviso|nueva orden)|अगली सूचना तक|अगले आदेश तक/gu;
