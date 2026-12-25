import segments from '../../../data/oracle/segments.json';
import { countBroadcast, countSms } from '../../core/index.ts';
import type { Check, Group } from '../harness.ts';
import { FCC, filled, LANGUAGES, SEGMENTS, TS038, TS040, TS041, template } from '../material.ts';

const parts = (
  id: string,
  claim: string,
  text: string,
  expected: number,
  source: Check['source'],
): Check => ({
  id,
  claim,
  source,
  expected,
  unit: expected === 1 ? 'message' : 'messages',
  run: () => countSms(text).parts.length,
});
const digits = (n: number): string => '1'.repeat(n);
/** The longest run of one letter that still fits `limit` pieces. */
function longest(letter: string, count: (text: string) => number): number {
  let n = 0;
  while (count(letter.repeat(n + 1)) <= 1) n++;
  return n;
}
const FLOOD = 'Flash Flood Warning';
const flood = (tag: string, language: string, expected: number): Check =>
  parts(
    `ffw-${tag}`,
    `The official flash flood warning in ${language} takes ${expected} messages.`,
    filled(template(tag, FLOOD)),
    expected,
    {
      ...FCC(`${FLOOD}, ${language}, with the blanks filled in. Counted by sms-segments-calculator 1.3.1`),
    },
  );

export const messages: Group = {
  id: 'messages',
  title: 'It counts messages the way phone networks do',
  about:
    'One curly quote can turn one message into three. The limits come from the standards phone networks follow, and the examples from a counter that a large messaging company publishes.',
  checks: [
    parts(
      'sms-160',
      '160 plain characters fit one message.',
      digits(160),
      1,
      SEGMENTS('index.test.js, "GSM-7 in one segment"'),
    ),
    parts(
      'sms-161',
      'One more needs two.',
      digits(161),
      2,
      SEGMENTS('index.test.js, "GSM-7 in two segments"'),
    ),
    parts(
      'sms-307',
      '307 plain characters need three.',
      digits(307),
      3,
      SEGMENTS('index.test.js, "GSM-7 in three segments"'),
    ),
    {
      id: 'sms-70',
      claim: 'With one letter outside the plain alphabet, 70 characters fit one message.',
      source: TS038('Clause 4, PDF page 11, "up to 70 UCS2 characters"'),
      expected: 70,
      unit: 'characters',
      run: () => longest('क', (t) => countSms(t).parts.length),
    },
    parts(
      'sms-emoji-1',
      'One emoji and 68 digits fit one message.',
      `😜${digits(68)}`,
      1,
      SEGMENTS('index.test.js, "UCS-2 message in one segment"'),
    ),
    parts(
      'sms-emoji-2',
      'One emoji and 69 digits need two.',
      `😜${digits(69)}`,
      2,
      SEGMENTS('index.test.js, "UCS-2 message in two segments"'),
    ),
    parts(
      'sms-emoji-3',
      'One emoji and 133 digits need three.',
      `😜${digits(133)}`,
      3,
      SEGMENTS('index.test.js, "UCS-2 message in three segments"'),
    ),
    parts(
      'sms-flag-1',
      'A flag and 66 digits fit one message.',
      `🇮🇹${digits(66)}`,
      1,
      SEGMENTS('index.test.js, "UCS-2 with two bytes extended characters in one segments boundary"'),
    ),
    parts(
      'sms-flag-2',
      'A flag and 67 digits need two.',
      `🇮🇹${digits(67)}`,
      2,
      SEGMENTS('index.test.js, "UCS-2 with extended characters in two segments boundary"'),
    ),
    parts(
      'sms-joined-1',
      'A rainbow flag, four characters joined, and 64 digits fit one message.',
      `🏳️‍🌈${digits(64)}`,
      1,
      SEGMENTS('index.test.js, "UCS-2 with four bytes extended characters in one segments boundary"'),
    ),
    parts(
      'sms-joined-2',
      'A rainbow flag and 65 digits need two.',
      `🏳️‍🌈${digits(65)}`,
      2,
      SEGMENTS('index.test.js, "UCS-2 with four bytes extended characters in two segments boundary"'),
    ),
    parts(
      'sms-accent',
      '71 capital A with an accent need two messages.',
      'Á'.repeat(71),
      2,
      SEGMENTS('index.test.js, "One grapheme UCS-2 characters", 71 of Á'),
    ),
    parts(
      'sms-euro',
      'A euro sign takes the room of two characters, so 81 of them need two messages.',
      '€'.repeat(81),
      2,
      TS038(
        'Clause 6.2.1.1, PDF page 22, "reserved for symbols of international significance", with € in the table overleaf',
      ),
    ),
    {
      id: 'sms-escape',
      claim: 'A character that takes two places is never cut in half.',
      source: TS040('Clause 9.2.3.24.1, PDF page 77, "an escape-sequence shall not be split in the middle"'),
      expected: 152,
      unit: 'characters in the first of two messages',
      run: () => countSms(`${'a'.repeat(152)}€${'b'.repeat(100)}`).parts[0]?.used ?? 0,
    },
    parts(
      'sms-longest',
      'The longest plain message, 39,015 characters, has 255 parts.',
      'a'.repeat(39_015),
      255,
      TS040('Clause 9.2.3.24.1, PDF page 77, "39015 (255*153) default alphabet characters"'),
    ),
    parts(
      'sms-longest-16',
      'The longest message in other scripts, 17,085 characters, has 255 parts.',
      'क'.repeat(17_085),
      255,
      TS040('Clause 9.2.3.24.1, PDF page 77, "17085 (255*67) UCS2 characters"'),
    ),
    {
      id: 'cb-page',
      claim: '93 plain characters fill one page of a cell broadcast.',
      source: TS041('Clause 2, PDF page 11, "equates to 93 characters"'),
      expected: 93,
      unit: 'characters',
      run: () => longest('a', (t) => countBroadcast(t).pages.length),
    },
    {
      id: 'cb-page-2',
      claim: 'One character more needs a second page.',
      source: TS041('Clause 2, PDF page 11, "equates to 93 characters"'),
      expected: 2,
      unit: 'pages',
      run: () => countBroadcast('a'.repeat(94)).pages.length,
    },
    {
      id: 'cb-41',
      claim: 'In Hindi and other scripts, 41 characters fill a page.',
      source: TS038('Clause 5, PDF page 15, "41 characters each"'),
      expected: 41,
      unit: 'characters',
      run: () => longest('क', (t) => countBroadcast(t).pages.length),
    },
    {
      id: 'cb-15',
      claim: 'Fifteen full pages, 1,395 characters, fit a cell broadcast.',
      source: TS041('Clause 2, PDF page 11, "Up to 15 of these pages"'),
      expected: true,
      run: () => countBroadcast('a'.repeat(1395)).fits,
    },
    {
      id: 'cb-16',
      claim: 'One character more does not.',
      source: TS041('Clause 2, PDF page 11, "Up to 15 of these pages"'),
      expected: false,
      run: () => countBroadcast('a'.repeat(1396)).fits,
    },
    flood('en', 'English', 2),
    flood('hi', 'Hindi', 4),
    flood('ar', 'Arabic', 3),
    flood('fr', 'French', 5),
    flood('ko', 'Korean', 2),
    {
      id: 'ffw-fr-why',
      claim: 'Two characters alone make the French one expensive: a curly apostrophe and ê.',
      source: TS038('Clause 6.2.1, PDF page 21, "GSM 7 bit Default Alphabet", whose table holds neither'),
      expected: 'U+2019 U+00EA',
      run: () => [...new Set(countSms(filled(template('fr', FLOOD))).forcing.map((f) => f.code))].join(' '),
    },
    {
      id: 'seg-oracle',
      claim: '270 official texts get the same alphabet and count from a program we did not write.',
      source: {
        title: 'sms-segments-calculator 1.3.1',
        where: 'data/oracle/segments.json, its output on the FCC templates',
        url: 'https://www.npmjs.com/package/sms-segments-calculator/v/1.3.1',
      },
      expected: 270,
      run: () => {
        const theirs = segments.results as unknown as Record<string, [string, number][]>;
        return LANGUAGES.flatMap((l) =>
          l.texts.map((text, k) => ({ text, answer: theirs[l.tag]?.[k] })),
        ).filter(({ text, answer }) => {
          const ours = countSms(text);
          return ours.encoding === answer?.[0] && ours.parts.length === answer[1];
        }).length;
      },
    },
  ],
};
