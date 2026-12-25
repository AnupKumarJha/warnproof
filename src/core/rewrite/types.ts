/** What `compareRewrite` gives back. */
import type { FileFault, Weight } from '../types.ts';
import type { LevelWords } from './levels.ts';

export const FACT_KINDS = ['level', 'end', 'start', 'time', 'place', 'amount', 'advice', 'contact'] as const;
/** end: until when. start: from when. time: any other time or day. contact: phone numbers and web addresses. */
export type FactKind = (typeof FACT_KINDS)[number];

export type FactOutcome = 'kept' | 'changed' | 'less exact' | 'left out' | 'not in the official text';

export interface Span {
  from: number;
  to: number;
  /** The exact words, as they stand in the text. */
  text: string;
}

export interface Fact {
  kind: FactKind;
  outcome: FactOutcome;
  /** changed and "not in the official text" are to mend; left out and less exact are a question. Kept has a weight only when a person should still look. */
  weight?: Exclude<Weight, 'note'>;
  /** Machine-readable reason, for example "end.zone" or "level.spanish". */
  reason: string;
  /** Where the official text says it. Empty when it does not. */
  official: Span[];
  /** Where the rewrite says it. Empty when it does not. */
  rewrite: Span[];
  /** Values the wording needs, for example { named: 3, of: 12 }. */
  values: Record<string, string | number>;
}

/** full: every kind of fact is compared. digits: only numbers, clock times and phone numbers, because the tool cannot read the language. */
export type Reach = 'full' | 'digits';

export interface RewriteReport {
  version: 1;
  /** The official alert as a reader sees it. Positions in `Fact.official` refer to `text`. */
  official: { kind: 'cap' | 'text'; text: string; language: string; faults: FileFault[] };
  /**
   * Positions in `Fact.rewrite` refer to `text`. `notes` are the passages in it that an AI model seems to have written to the editor, such as
   * "Here is the rewrite:" or "Before publishing: ...". They are not for readers and were not compared.
   */
  rewrite: { text: string; language: string; notes: Span[] };
  reach: Reach;
  /** In the order of `FACT_KINDS`. What the rewrite adds comes after what it was asked to keep. */
  facts: Fact[];
  /** Kinds that were not compared, because the tool cannot judge them in this language. */
  notJudged: FactKind[];
}

export interface RewriteOptions {
  /** Language of the rewrite, for example "es". Guessed when absent. */
  language?: string;
  /** Language of the official text when it is plain text. A CAP file declares its own. */
  officialLanguage?: string;
  /** When the official text was sent, in CAP form. Only for plain text: a CAP file says it. Without it days of the week can be compared only when the text itself gives a date. */
  sent?: string;
  /** When the event starts and ends, in CAP form, if the caller knows it from elsewhere. */
  starts?: string;
  ends?: string;
  /**
   * The newsroom's own Spanish words for the levels, as `levelWords` reads them. A Spanish rewrite is then held to this list and not to what the
   * agencies write.
   */
  words?: LevelWords;
}
