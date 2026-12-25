/**
 * Two requests to an AI, word for word as they were tried in this repository: a short English version (`study/rewrites`, request A) and a
 * Spanish translation that keeps the level (`study/word-list`). A change here needs a new count. Nothing is sent from this repository:
 * the caller hands the text to a model, or a person pastes it.
 *
 * One more sentence in the short request, "Name the level …, give the start and the end with the date and the hour, and keep every unit",
 * was tried in `study/english-line` and is not used: it brought the exact end, and the time of issue as the start.
 */
import type { LevelWords } from './rewrite/levels.ts';

const SHORT =
  'Rewrite this official weather alert in plain English for the breaking-news box of a local news website, in at most 60 words.';
const over = (request: string, official: string) => `${request}\n\n${official.trim()}\n`;

/** Asks for a short English version of the alert, in the plain words of the first study. */
export const askForShort = (official: string): string => over(SHORT, official);

/** The sentence that names a newsroom's words for the three levels. */
export const levelLine = ({ Warning, Watch, Advisory }: LevelWords): string =>
  `Always use these words for the level of an alert: Warning = ${Warning}, Watch = ${Watch}, Advisory = ${Advisory}.`;

/** Asks for a Spanish translation of the alert that uses these words for the levels. */
export const askForSpanish = (official: string, words: LevelWords): string =>
  over(
    `Translate this official weather alert into Spanish for a local news website. ${levelLine(words)}`,
    official,
  );
