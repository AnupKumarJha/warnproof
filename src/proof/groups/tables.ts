/** The national alphabet tables of TS 23.038 Annex A, on which the shorter Indian-language messages rest. */
import printed from '../../../data/oracle/printed-tables.json';
import shift from '../../../data/shift-tables.json';
import { countWithTables } from '../../core/index.ts';
import type { Check, Group } from '../harness.ts';
import { TS038 } from '../material.ts';

const LANGUAGES = ['bn', 'gu', 'hi', 'kn', 'ml', 'or', 'pa', 'ta', 'te', 'ur'] as const;

/**
 * Characters we count as present that the printed table of the same language does not hold. Only membership changes
 * a count, so sets are compared, not positions. The page break is printed as a footnote mark and is left out.
 */
export const notInPrint = (): string[] =>
  LANGUAGES.flatMap((language) =>
    (['locking', 'single'] as const).flatMap((kind) => {
      const paper = new Set(printed.tables[language][kind].characters);
      return [...shift[language][kind]]
        .filter((c) => c !== '\f' && !paper.has(c))
        .map((c) => `${language} ${kind} ${c}`);
    }),
  );

const hindi = (
  id: string,
  claim: string,
  text: string,
  expected: number,
  unit: string,
  where: string,
  value: (t: NonNullable<ReturnType<typeof countWithTables>>) => number,
): Check => ({
  id,
  claim,
  source: TS038(where),
  expected,
  unit,
  run: () => {
    const counted = countWithTables(text, 'hi');
    if (!counted) throw new Error('The Hindi tables do not hold this text.');
    return value(counted);
  },
});

export const tables: Group = {
  id: 'tables',
  title: 'The tables that make Indian-language messages shorter',
  about:
    'The standard lets a network send ten Indian languages in the cheaper alphabet. These checks say our copy of the tables and our arithmetic follow the print. They do not say that any network or phone in India uses them.',
  checks: [
    {
      id: 'tab-ids',
      claim: 'The ten languages carry the numbers the standard gives them.',
      source: TS038('Table 6.2.1.2.4.1, PDF page 25'),
      expected: 'bn 4, gu 5, hi 6, kn 7, ml 8, or 9, pa 10, ta 11, te 12, ur 13',
      run: () => LANGUAGES.map((l) => `${l} ${shift[l].id}`).join(', '),
    },
    hindi(
      'tab-155',
      'With one Hindi table, 155 letters fit one message.',
      'क'.repeat(155),
      1,
      'message',
      'Annex C.3, PDF page 57, "the maximum number of characters per single message to 155"',
      (t) => t.parts.length,
    ),
    hindi(
      'tab-152',
      'With two tables named, 152 places fit one message.',
      `${'क'.repeat(150)}१`,
      1,
      'message',
      'Annex C.3, PDF page 57, "the maximum number of characters per single message to 152"',
      (t) => t.parts.length,
    ),
    hindi(
      'tab-ka',
      'The letter क takes one place in the Hindi table.',
      'क',
      1,
      'place',
      'Annex A.3.6, PDF page 45, "Hindi National Language Locking Shift Table"',
      (t) => t.units,
    ),
    hindi(
      'tab-digit',
      'The Hindi digit १ takes two places, through the second table.',
      '१',
      2,
      'places',
      'Annex A.2.6, PDF page 33, "Hindi National Language Single Shift Table"',
      (t) => t.units,
    ),
    {
      id: 'tab-print',
      claim: 'Every character in our twenty tables is printed in the same table of the standard.',
      source: TS038(
        'Annex A.2, PDF page 28, "National Language Single Shift Tables", and Annex A.3, PDF page 41, "National Language Locking Shift Tables", read cell by cell with research/shift_tables.py',
      ),
      expected: 0,
      unit: 'characters not in print',
      knownDifference:
        'The current printing has six faults, and we follow the character each cell is meant to hold, as Android does. Kannada prints one letter twice, so ಡ is missing. Punjabi prints OA6D, with a letter O, for ੭. Tamil prints ௯ twice, so ௮ is missing. Telugu prints 06CC and 06CD, which are Arabic letters, for the digits 0C6C and 0C6D, and leaves out the euro sign that the other single tables hold.',
      run: () => notInPrint().length,
    },
  ],
};
