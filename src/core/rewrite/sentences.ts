/** Where a sentence begins and ends. "10 a.m. Put off travel" holds an end, and "10 a.m. Friday" and "Mobile, Ala., until" do not. */
import { spanOf } from './fold.ts';
import type { Span } from './types.ts';

const DAY_OR_ZONE =
  'Sun|Mon|Tue|Wed|Thu|Fri|Sat|Christmas|New Year|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Eastern|Central|Mountain|Pacific|Alaska|Hawaii|Atlantic|[ECMPAH]K?[SD]?T\\b';
/** The states as newspapers shorten them, apart from those that are also words: "Miss.", "Mass.", "Wash." and "Ill." may end a sentence. */
const STATE =
  'Ala|Ariz|Ark|Calif|Cal|Colo|Conn|Fla|Ga|Kans?|Ky|Md|Mich|Minn|Mont|Nebr?|Nev|Okla|Penn|Tenn|Tex|Wis|Wyo';
const NO_STOP = new RegExp(
  `\\b(?:(?:[AaPp]\\.\\s?[Mm]|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec|Mon|Tues?|Wed|Thu(?:rs?)?|Fri|Sat|Sun|${STATE}|Miss|Mass|Wash|Ore|Ill|Ind|Pa|La|Va|Vt|Del|Mo|[NS]\\.[A-Z]|R\\.I|W\\.\\s?Va)\\.(?=\\s+(?:[^\\p{Lu}\\s]|${DAY_OR_ZONE}))|(?:St|Mt|Ft|Dr|U\\.S)\\.|[AaPp]\\.(?=\\s[Mm]\\.))`,
  'gu',
);
const STOP = /[.!?।](?=\s|$)|\n(?=\s*(?:\n|[*•-]))/g;

const stopsIn = (text: string): number[] =>
  [...text.replace(NO_STOP, (m) => m.replace(/\./g, ' ')).matchAll(STOP)].map((m) => m.index);

/** The sentence around a position. */
export function sentenceAt(text: string, at: number): Span {
  const stops = stopsIn(text);
  const from = (stops.filter((s) => s < at).at(-1) ?? -1) + 1;
  return spanOf(text, from, stops.find((s) => s >= at) ?? text.length);
}
/** Does a sentence end between two positions? */
export const parted = (text: string): ((from: number, to: number) => boolean) => {
  const stops = stopsIn(text);
  return (from, to) => stops.some((s) => s >= from && s < to);
};
