/**
 * Ground truth. Most expected values are printed in a standard, a published test file or an official template, or are
 * counted from one. The rest are our own labels, sentences or reading, and their source says so (`source.own`). The test suite, `npm run proof` and the Proof page run this one list.
 */
import { actions } from './groups/actions.ts';
import { format } from './groups/format.ts';
import { blanks } from './groups/gaps.ts';
import { languages } from './groups/languages.ts';
import { messages } from './groups/messages.ts';
import { nothingToMend } from './groups/nothing-to-mend.ts';
import { placeAndTime } from './groups/place-time.ts';
import { rewrites } from './groups/rewrites.ts';
import { tables } from './groups/tables.ts';
import type { Group } from './harness.ts';

export const groups: Group[] = [
  format,
  messages,
  tables,
  blanks,
  placeAndTime,
  languages,
  actions,
  nothingToMend,
  rewrites,
];
