/** Numbers with their units, and whether one is a correct conversion of another. */
import { NUMBER_WORDS } from '../digits.ts';
import { fold, spanOf } from './fold.ts';
import type { Span } from './types.ts';

export type Dimension = 'speed' | 'length' | 'temperature' | 'share' | 'duration' | 'count';

export interface AmountSaid extends Span {
  value: number;
  /** Written unit in its plain form, for example "mph". Empty for a bare number. */
  unit: string;
  dimension: Dimension;
  /** Places after the point, for judging a rounded conversion. */
  decimals: number;
  /** True for "15" in "15 to 25 mph": the next number belongs to it. */
  joined?: boolean;
  /** Measured from something else: "2.5 feet above flood stage", "9 degrees below freezing". */
  against?: 'freezing' | 'other';
}

/** Each unit in the base unit of its dimension: km/h, metres, degrees Celsius, percent, hours. */
const UNITS: [unit: string, dimension: Dimension, size: number, words: string][] = [
  [
    'mph',
    'speed',
    1.609344,
    'mph|m\\.p\\.h\\.?|miles? (?:per|an) hour|mile-per-hour|millas? por hora|mi/h|मील प्रति घंटे|मील प्रति घंटा|मील प्रति घंटा|मील/घंटा',
  ],
  [
    'km/h',
    'speed',
    1,
    'km/h|kmh|kph|km/hr|kmph|kilomet(?:er|re)s? (?:per|an) hour|kilometros? por hora|किलोमीटर प्रति घंटे|किलोमीटर प्रति घंटा|किमी प्रति घंटा|किमी प्रति घंटे|किमी/घंटा',
  ],
  ['m/s', 'speed', 3.6, 'm/s|met(?:er|re)s? per second|metros? por segundo'],
  ['kt', 'speed', 1.852, 'kts?|kn|knots?|nudos?|नॉट|नॉट्स|समुद्री मील प्रति घंटा'],
  ['nm', 'length', 1852, 'nm|nmi|nautical miles?|millas? nauticas?|m\\.n\\.|नॉटिकल मील|समुद्री मील'],
  ['km', 'length', 1000, 'km|kms|kilomet(?:er|re)s?|kilometros?|किमी|किलोमीटर'],
  ['mi', 'length', 1609.344, 'miles?|mi|millas?|मील'],
  ['ft', 'length', 0.3048, "feet|foot|ft|pies?|फीट|फ़ीट|फ़ीट|फुट|फ़ुट|फ़ुट|'(?=\\s|[,.;)]|$)"],
  [
    'in',
    'length',
    0.0254,
    'inch(?:es)?|in\\.(?=\\s|$)|in(?=\\s*(?:[,;)]|$|of (?:snow|rain|ice)))|pulgadas?|pulg\\.?|इंच|"',
  ],
  ['fathom', 'length', 1.8288, 'fathoms?|brazas?'],
  ['yd', 'length', 0.9144, 'yards?|yds?|yardas?|गज'],
  ['cm', 'length', 0.01, 'cm|cms|centimet(?:er|re)s?|centimetros?|सेमी|सेंटीमीटर'],
  ['mm', 'length', 0.001, 'mm|millimet(?:er|re)s?|milimetros?|मिमी|मिलीमीटर'],
  ['m', 'length', 1, 'met(?:er|re)s?|metros?|m|मीटर'],
  [
    '°F',
    'temperature',
    1,
    '°\\s?f|º\\s?f|degrees fahrenheit|degrees f|grados fahrenheit|grados f|f(?=\\s|[,.;)]|$)|डिग्री फ़ारेनहाइट|डिग्री फारेनहाइट|डिग्री फ़ारेनहाइट',
  ],
  [
    '°C',
    'temperature',
    1,
    '°\\s?c|º\\s?c|degrees celsius|degrees c|grados celsius|grados centigrados|grados c|c(?=\\s|[,.;)]|$)|डिग्री सेल्सियस',
  ],
  ['°', 'temperature', 1, 'degrees?|grados?|°|º|डिग्री'],
  ['%', 'share', 1, '%|percent|per cent|por ciento|प्रतिशत|फ़ीसदी|फीसदी'],
  ['h', 'duration', 1, 'hours?|hrs?|horas?|घंटे|घंटा|घंटों|घंटे|घंटा|घंटों'],
  ['min', 'duration', 1 / 60, 'minutes?|mins?|minutos?|मिनट|मिनटों'],
  ['d', 'duration', 24, 'days?|dias?|दिनों|दिन'],
  ['s', 'duration', 1 / 3600, 'seconds?|secs?|segundos?|सेकंड'],
];
const WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  un: 1,
  una: 1,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  doce: 12,
  veinte: 20,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
};
'thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ').forEach((name, k) => {
  WORDS[name] = 13 + k;
});
'trece catorce quince dieciseis diecisiete dieciocho diecinueve'.split(' ').forEach((name, k) => {
  WORDS[name] = 13 + k;
});
// "Twenty-five" is one number and no range from twenty to five.
'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ').forEach((ten, k) => {
  WORDS[ten] = 20 + 10 * k;
  'one two three four five six seven eight nine'.split(' ').forEach((one, n) => {
    for (const join of ['-', ' ']) WORDS[`${ten}${join}${one}`] = 21 + 10 * k + n;
  });
});
for (const [name, value] of NUMBER_WORDS) if (/\p{Script=Devanagari}/u.test(name)) WORDS[name] = value;
// "डेढ़" and "ढाई" are one and a half and two and a half. The first has two spellings in Unicode.
for (const name of ['डे\u0922\u093c', 'डे\u095d']) WORDS[name] = 1.5;
WORDS.ढाई = 2.5;
const FRACTIONS: Record<string, number> = {
  half: 0.5,
  quarter: 0.25,
  third: 1 / 3,
  tenth: 0.1,
  hundredth: 0.01,
  hundreth: 0.01,
  media: 0.5,
  medio: 0.5,
  cuarto: 0.25,
  decima: 0.1,
  centesima: 0.01,
  आधा: 0.5,
  आधे: 0.5,
};
const partOf = (word: string): number => FRACTIONS[word] ?? FRACTIONS[word.replace(/s$/, '')] ?? 0;
/** Chinese and Japanese write no space between a word and a number, so their letters are no edge. */
const LETTERS = '\\p{Script=Latin}\\p{Script=Devanagari}\\p{M}';
const WORD_END = `(?![${LETTERS}])`;
const UNIT = `(?:${UNITS.map(([, , , words]) => words).join('|')})(?![${LETTERS}\\p{N}/])`;
/** "A" and "un" count as one only before a unit or a fraction. In "de 8 a 15 cm" and "3 and 6 inches" they are no number. */
const ARTICLES = ['a', 'an', 'un', 'una'];
const byLength = (names: string[]): string => names.sort((a, b) => b.length - a.length).join('|');
const NAMES = byLength(Object.keys(WORDS));
const COUNTED = byLength(Object.keys(WORDS).filter((name) => !ARTICLES.includes(name)));
const PART = `(?:${Object.keys(FRACTIONS).join('|')})s?${WORD_END}`;
/** "and a half", "and three quarters", "y media": what follows a whole number, or its unit in "an inch and a half". */
const AND_PART = `\\s+(?:and|y)\\s+(?:(?:${NAMES})[\\s-]+${PART}|(?:half|media|medio)${WORD_END})`;
const GLYPHS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const GLYPH = `[${Object.keys(GLYPHS).join('')}]`;

const NUMBER = [
  `\\d+(?:\\s+|-)\\d+/\\d+`,
  `\\d+/\\d+`,
  `\\d+\\s?${GLYPH}`,
  GLYPH,
  `\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?`,
  `\\d+${AND_PART}`,
  `\\d+(?:[.,]\\d+)?`,
  `\\.\\d+`,
  `साढ़े\\s+(?:\\d+|${COUNTED})${WORD_END}`,
  `(?:${NAMES})${AND_PART}`,
  `(?:(?:${NAMES})[\\s-]+)?${PART}`,
  `(?:${COUNTED})${WORD_END}`,
  // "A second danger" is no length of time, and "convertir a km/h" no speed.
  `(?:${ARTICLES.join('|')})(?=[\\s-]+(?!(?:seconds?|segundos?|k(?:m|n|p|t)\\S*|mph|m/s|nmi?|ft|cms?|mm|mi|yds?)(?![\\p{L}]))${UNIT})`,
].join('|');

const PART_ONLY = new RegExp(`^(?:(${NAMES})[\\s-]+)?(${PART})$`, 'u');
const partIn = (words: string): number | undefined => {
  const m = PART_ONLY.exec(words);
  return m ? (m[1] ? (WORDS[m[1]] ?? 1) : 1) * partOf(m[2] as string) : undefined;
};

function numberIn(words: string): { value: number; decimals: number } | undefined {
  const text = words.trim();
  const glyph = new RegExp(`^(\\d*)\\s?(${GLYPH})$`).exec(text);
  if (glyph) return { value: Number(glyph[1] || 0) + (GLYPHS[glyph[2] as string] as number), decimals: 2 };
  const fraction = /^(?:(\d+)(?:\s+|-))?(\d+)\/(\d+)$/.exec(text);
  if (fraction) {
    const value = Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3]);
    return Number.isFinite(value) ? { value, decimals: 2 } : undefined;
  }
  if (/^[\d.,]+$/.test(text)) {
    // 24,000 is a thousand mark, and so is the Spanish 3.500; 0,6 is a Spanish point.
    const plain = /^\d{1,3}(?:,\d{3})+/.test(text)
      ? text.replace(/,/g, '')
      : /^[1-9]\d{0,2}\.\d{3}$/.test(text)
        ? text.replace('.', '')
        : text.replace(',', '.');
    return { value: Number(plain), decimals: plain.split('.')[1]?.length ?? 0 };
  }
  const whole = (name = ''): number => WORDS[name] ?? (Number(name) || 0);
  const mixed = /^(\S+)\s+(?:and|y)\s+(.+)$/u.exec(text);
  if (mixed) return { value: whole(mixed[1]) + (partIn(mixed[2] as string) ?? 0), decimals: 2 };
  // "साढ़े तीन" is three and a half.
  const hindi = /^साढ़े\s+(\S+)$/u.exec(text);
  if (hindi) return { value: whole(hindi[1]) + 0.5, decimals: 1 };
  const part = partIn(text);
  if (part !== undefined) return { value: part, decimals: 2 };
  const value = WORDS[text];
  return value === undefined ? undefined : { value, decimals: value % 1 ? 1 : 0 };
}

/** What joins the two ends of "15 to 25 kt", "one to two inches" and "2-4 ft". The unit then counts for both. */
const LINK =
  /^\s*(?:-|–|—|to|and|or|a|y|o|e|से|या|और|up to|to locally|to around|to near|to as much as|to as high as|hasta)\s*(?:locally |around |near |about |up to |el |los |las )?$/u;
// Three dots open a line, "* WHAT...1 to 2 ft", and are no decimal point.
// "5th Street" and "the 24th" count nothing.
const NUMBER_AND_UNIT = new RegExp(
  `(?<![${LETTERS}\\p{N},/]|(?<!\\.\\.)\\.)(?!\\d+(?:st|nd|rd|th)${WORD_END})(?<sign>[-–]|minus |negative |menos )?(?<number>${NUMBER})(?:(?:(?<=[\\d½¼¾⅓⅔⅛])\\s*-?\\s*|[\\s-]+)(?:of an? |of a |an? |de )?(?<unit>${UNIT})(?<more>${AND_PART}(?![\\s-]+(?:${UNIT}|of an? |size)))?)?`,
  'gu',
);
/** The number is a distance from something, "3 feet above flood stage" or "two hours longer", and no reading of its own. "Above sea level" is a height like any other. */
const AGAINST =
  /^\s*(?:(?:above|below|over|under)\s+(?:(?:the|its|their|minor|moderate|major)\s+)*(?:(?:flood|action|record)\s+stage|(?:river\s+)?banks?|bankfull(?:\s+stage)?|normal|average|the usual|usual|(?<freezing>freezing)|(?:the |its )?(?:record|crest))|(?:higher|lower|deeper|warmer|colder|cooler)\s+than|longer|later|earlier|sooner)\b/u;
const BELOW =
  /^\s*(?:degrees? |grados? )?(?:below(?=\s*(?:zero|[,.;)]|$|in |expected|with |could|or |and |to ))|bajo cero)|^\s*(?:डिग्री )?शून्य से नीचे/u;

/** "Temperatures as low as 23": the unit is in the word before. */
const TEMPERATURE =
  /(?<![\p{L}])(?:temperatures?|lows?(?!\s+(?:water|tide|pressure|visibility|lying))|highs?(?!\s+(?:surf|winds?|tides?|water|seas?|waves?|risk|rip|fire|pressure))|wind chills?|heat ind(?:ex|ices)|temperaturas?|minimas?|maximas?)(?![\p{L}])[^.;:\n\d]{0,40}$/u;

interface Piece extends Omit<AmountSaid, 'unit' | 'dimension'> {
  unit?: string;
  minus: boolean;
  below: boolean;
  spelled: boolean;
}

/** Every number with a unit, and every bare number in digits. `text` may have stretches blanked out. */
export function amountsSaid(raw: string, text = fold(raw)): AmountSaid[] {
  const pieces: Piece[] = [];
  for (const m of text.matchAll(NUMBER_AND_UNIT)) {
    const { sign, number = '', unit, more = '' } = m.groups ?? {};
    const read = numberIn(number);
    if (!read) continue;
    const to = m.index + m[0].trimEnd().length;
    // "2-4 feet" and "2 -4 feet" are ranges, "as low as -10" is cold: a dash after a number or straight after a letter joins.
    const dash = /^[-–]$/.test(sign ?? '');
    const minus = Boolean(sign) && !(dash && /\p{L}$|\p{N}\s?$/u.test(text.slice(0, m.index)));
    const from = m.index + (dash && !minus ? 1 : 0);
    const against = AGAINST.exec(text.slice(to, to + 60).replace(/\n/g, ' '));
    pieces.push({
      ...spanOf(raw, from, to),
      ...read,
      ...(more
        ? { value: read.value + (partIn(more.replace(/^\s+(?:and|y)\s+/, '')) ?? 0), decimals: 2 }
        : {}),
      ...(against ? { against: against.groups?.freezing ? 'freezing' : 'other' } : {}),
      minus,
      below: BELOW.test(text.slice(to, to + 24)),
      spelled: !/[\d½¼¾⅓⅔⅛]/.test(number),
      ...(unit
        ? { unit: UNITS.find(([, , , words]) => new RegExp(`^(?:${words})$`, 'u').test(unit))?.[0] ?? '' }
        : {}),
    });
  }
  // From the end, so that a range of three takes the unit of the last.
  for (let k = pieces.length - 2; k >= 0; k--) {
    const [a, b] = [pieces[k], pieces[k + 1]] as [Piece, Piece];
    if (a.unit !== undefined || !LINK.test(text.slice(a.to, b.from))) continue;
    if (b.unit !== undefined) a.unit = b.unit;
    if (b.below) a.below = true;
    if (a.unit !== undefined) a.joined = true;
  }
  // "Temperatures as low as 29 to 32": what the word before says of the first number holds for the second.
  const opens = pieces.map((p) => p.from);
  for (let k = 1; k < pieces.length; k++) {
    const [a, b] = [pieces[k - 1], pieces[k]] as [Piece, Piece];
    if (a.unit === undefined && b.unit === undefined && LINK.test(text.slice(a.to, b.from)))
      opens[k] = opens[k - 1] as number;
  }
  return pieces.flatMap(({ below, spelled, unit, minus, ...p }, k): AmountSaid[] => {
    const bare = unit === undefined && !spelled && p.decimals === 0 && p.value <= 135;
    const first = opens[k] as number;
    const lead = text.slice(Math.max(0, first - 60), first).replace(/\n(?!\n)/g, ' ');
    const warm = bare && TEMPERATURE.test(lead);
    if (warm && opens[k + 1] === first) p.joined = true;
    const named = UNITS.find(([u]) => u === (warm ? '°' : unit));
    if (!named && !below && spelled) return [];
    // Only degrees go below zero. The dash of "- 10 inches" in a list is no minus.
    const cold = (below || minus) && (!named || named[1] === 'temperature');
    return [
      {
        ...p,
        value: cold ? -p.value : p.value,
        unit: named?.[0] ?? (below ? '°' : ''),
        dimension: named?.[1] ?? (below ? 'temperature' : 'count'),
      },
    ];
  });
}

const sizeOf = (unit: string): number => UNITS.find(([u]) => u === unit)?.[2] ?? 1;
/** Bare degrees in a US text are Fahrenheit, but the text did not say so. */
const celsius = (a: AmountSaid): number => (a.unit === '°C' ? a.value : ((a.value - 32) * 5) / 9);

export type Match = 'same' | 'converted' | 'rounded' | 'rough';

/** Is `a`, from the rewrite, the amount `b` of the official text? Undefined when it is not. */
export function matches(a: AmountSaid, b: AmountSaid): Match | undefined {
  if (a.dimension !== b.dimension) return undefined;
  if (a.unit === b.unit && Math.abs(a.value - b.value) < 1e-6) return 'same';
  if (a.dimension === 'temperature') {
    const open = a.unit === '°' || b.unit === '°';
    if (open && Math.abs(a.value - b.value) < 1e-6) return 'same';
    if ((a.unit === '°C') === (b.unit === '°C')) return undefined;
    // One is in Celsius. The other is in Fahrenheit, or in degrees of a US text, which are the same.
    const target = a.unit === '°C' ? celsius(b) : (celsius(b) * 9) / 5 + 32;
    const off = Math.abs(a.value - target);
    return off <= 0.5 * 10 ** -a.decimals + 1e-9 ? 'converted' : off <= 1.5 ? 'rounded' : undefined;
  }
  if (a.unit === b.unit || a.dimension === 'count' || a.dimension === 'share') return undefined;
  const target = (b.value * sizeOf(b.unit)) / sizeOf(a.unit);
  const off = Math.abs(a.value - target);
  if (off <= 0.5 * 10 ** -a.decimals + 1e-9 && (target >= 5 || off / target <= 0.05)) return 'converted';
  const share = off / Math.max(target, 1e-9);
  if (share <= 0.05) return 'rounded';
  return share <= 0.1 || (off <= 0.5 && target >= 1) ? 'rough' : undefined;
}

/** In the base unit of its dimension: hours, metres, km/h. */
export const inBase = (a: AmountSaid): number => a.value * sizeOf(a.unit);
