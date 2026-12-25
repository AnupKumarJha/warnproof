/**
 * The question for a second AI: does this rewrite still say what the official alert says? A model that wrote a wrong hour is a poor judge of it, so
 * the question is meant for a model of another maker. `study/second-reader` counts what three models find with exactly these words; a change here
 * needs a new count. Nothing is sent from this repository: the caller hands the text to a model, or a person pastes it.
 */
const QUESTION = `You are the last reader before a news desk publishes a text about an official alert. Somebody else shortened or translated the alert. Do not improve the text. Only check it.

Go through every time, day, date, number, unit and place in the text, and every word for the level of the alert (warning, watch, advisory), one after the other. Look for each of them in the official alert.

It is a FAULT if the text
- contradicts the official alert: another hour or day, another number, another unit (miles for nautical miles, mph for knots), another level;
- puts a right value on the wrong thing: the end of one alert given as the end of another, gusts given as the steady wind, the amount for the peaks given for the valley;
- gives a time, a level, a number or a place that the official alert does not hold and that does not follow from it.

It is NO fault if
- something is left out, however important it is;
- a time or an amount is vaguer but still true;
- a value is rounded or correctly converted, or the same moment is written in another way;
- the wording is plain, clumsy or alarming, or sounds more or less certain;
- the text is in another language and you would have chosen another word for the level.
"Today", "tonight" and "tomorrow" count from the day on which the alert was issued. Remarks to the editor before or after the text are not part of it. If one ordinary reading of the text agrees with the official alert, it is no fault. The text may have no fault at all, or several.

Answer in exactly this form and write nothing else. First line: the number of faults, as a digit. Then one line for each fault, with the exact words:
words of the text | words of the official alert | why it is wrong, in one short sentence`;

const box = (title: string, text: string) => `${title}\n<<<\n${text.trim()}\n>>>`;

/** The question with both texts in it, ready to be handed to a model. */
export const askSecondReader = (official: string, rewrite: string): string =>
  `${QUESTION}\n\n${box('THE OFFICIAL ALERT', official)}\n\n${box('THE TEXT', rewrite)}\n`;

export interface SecondReading {
  /** The number in the first line, or undefined when the answer does not begin with one. */
  count: number | undefined;
  faults: { rewrite: string; official: string; why: string }[];
}

/** Reads an answer that keeps to the form. Quotation marks around the words are dropped. */
export function readSecondReader(answer: string): SecondReading {
  const lines = answer.trim().split('\n');
  const first = /^\W*(\d+)\b/.exec(lines[0] ?? '');
  const bare = (cell: string | undefined) => (cell ?? '').trim().replace(/^["“'‘«]+|["”'’»]+$/g, '');
  return {
    count: first ? Number(first[1]) : undefined,
    faults: lines
      .slice(1)
      .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').split('|'))
      .filter((cells) => cells.length >= 3)
      .map(([rewrite, official, ...why]) => ({
        rewrite: bare(rewrite),
        official: bare(official),
        why: why.join('|').trim(),
      })),
  };
}
