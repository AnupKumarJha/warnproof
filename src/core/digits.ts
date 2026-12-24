/** Numbers as values, whatever script they are written in. */

/** First digit of each script whose digits appear in alerts. Unicode keeps the ten digits of a script together. */
const ZEROS = [
  0x966,
  0x9e6,
  0xa66,
  0xae6,
  0xb66,
  0xbe6,
  0xc66,
  0xce6,
  0xd66, // Devanagari to Malayalam
  0x660,
  0x6f0, // Arabic, Persian and Urdu
  0xff10, // full width
];

/** Same length out as in, so positions still match. */
export const latinDigits = (text: string): string =>
  text.replace(/\p{Nd}/gu, (c) => {
    const code = c.codePointAt(0) as number;
    const zero = ZEROS.find((z) => code >= z && code <= z + 9);
    return zero === undefined ? c : String(code - zero);
  });

/** Number words used before "hours" and "days" in English and Hindi. */
export const NUMBER_WORDS: ReadonlyMap<string, number> = new Map([
  ['एक', 1],
  ['दो', 2],
  ['तीन', 3],
  ['चार', 4],
  ['पांच', 5],
  ['पाँच', 5],
  ['छह', 6],
  ['छः', 6],
  ['सात', 7],
  ['आठ', 8],
  ['नौ', 9],
  ['दस', 10],
  ['बारह', 12],
  ['अठारह', 18],
  ['चौबीस', 24],
  ['छत्तीस', 36],
  ['अड़तालीस', 48],
  ['बहत्तर', 72],
  ['one', 1],
  ['two', 2],
  ['three', 3],
  ['four', 4],
  ['five', 5],
  ['six', 6],
  ['seven', 7],
  ['eight', 8],
  ['nine', 9],
  ['ten', 10],
  ['twelve', 12],
  ['eighteen', 18],
  ['twenty', 20],
  ['twenty four', 24],
  ['twenty-four', 24],
]);

/**
 * The numbers a reader would act on. ३, ੩ and 3 agree; "three hours" is 3; 24,000 and 24 000 agree; 0,6 is 0.6;
 * dates and clock times fall apart into their numbers, so 24/12/2026 agrees with 2026-12-24. Links are left out.
 */
export function numbersIn(text: string): Set<string> {
  const plain = latinDigits(text)
    .replace(/https?:\/\/\S+|www\.\S+/g, ' ')
    .replace(
      /(?<![\p{L}\p{M}])(\p{L}[\p{L}\p{M}]*)(?=[\s-]{0,4}(?:hours?|hrs?|days?|घंट|घण्ट|दिन))/gu,
      (word) => String(NUMBER_WORDS.get(word.toLowerCase()) ?? word),
    )
    .replace(/(\d)[,\u00a0\u202f ](?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d),(?=\d{1,2}(?!\d))/g, '$1.');
  const values = (plain.match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n)));
  return new Set(values.filter((n) => n !== '0'));
}
