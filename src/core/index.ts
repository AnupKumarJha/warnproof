/**
 * Warnproof as a library. Pure functions only: no page, network, clock or randomness.
 *
 * Start with `proofread(input)`. Show each mark with `explain(mark)`. Repair with `applyEdits`, check again with
 * `proofreadAlert`, and hand over with `draftCap` or `draftText`.
 */
export const version = '0.1.0';

export { type Found, findActions, looksEnglish } from './actions/index.ts';
export { hazardIn } from './checks/what.ts';
export { applyEdits, DRAFT_LINE, DRAFT_NOTE, draftCap, draftText, type Edit } from './draft.ts';
export { footing, footingOfAlert, type Verdict, verdictOn } from './foot.ts';
export { findGaps, type Gap, type GapKind } from './gaps.ts';
export { type Script, scriptsOf } from './language.ts';
export { FIELD_LIMIT, fieldText, markOnPhone } from './message.ts';
export { countBroadcast, countSms, countWithTables, plainSwaps } from './phone.ts';
export { feetToMetres, metresToFeet } from './place.ts';
export {
  checksThatApply,
  concerns,
  marksOn,
  type ProofreadAlertOptions,
  proofread,
  proofreadAlert,
  RULES_VERSION,
  viewOnPhone,
} from './proofread.ts';
export { guessLanguage, readAlert } from './read.ts';
export { validDate } from './structure.ts';
export { addHours, clockIn, inZone, isUtc, offsetOf, offsetText, statedHours } from './time.ts';
export * from './types.ts';
export { type StatedEnd, statedEnds } from './until.ts';
export { FOOT, type FootWords } from './wording/foot.ts';
export {
  checkName,
  type Explanation,
  explain,
  languageName,
  momentName,
  notChecked,
  type RuleQuote,
  ruleFor,
  zoneName,
} from './wording/index.ts';
