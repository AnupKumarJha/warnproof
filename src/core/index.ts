/**
 * Warnproof as a library. Pure functions only: no page, network, clock or randomness.
 *
 * Start with `proofread(input)`. Show each mark with `explain(mark)`. Repair with `applyEdits`, check again with
 * `proofreadAlert`, and hand over with `draftCap` or `draftText`. `compareRewrite` compares an official alert with a
 * shortened or translated version of it, and `explainFact` puts each finding into words. `checkAlertNames` looks for names of
 * US weather alerts that are no longer in use. `askForShort` and `askForSpanish` write a request to an AI for a short version or a
 * translation, and `askSecondReader` the question for another AI that reads the result. None of them sends anything.
 */
export const version = '0.1.0';

export { type Found, findActions, looksEnglish } from './actions/index.ts';
export {
  type AlertName,
  checkAlertNames,
  NAMES_AS_OF,
  NAMES_TODAY,
  type NamesReport,
  RENAMED_ALERTS,
  type RenamedAlert,
} from './alert-names.ts';
export { hazardIn } from './checks/what.ts';
export { applyEdits, DRAFT_LINE, DRAFT_NOTE, draftCap, draftText, type Edit } from './draft.ts';
export { findQuote, hasWords } from './find-quote.ts';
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
export { askForShort, askForSpanish, levelLine } from './requests.ts';
export {
  compareRewrite,
  FACT_KINDS,
  type Fact,
  type FactKind,
  type FactOutcome,
  type Reach,
  type RewriteOptions,
  type RewriteReport,
  type Span,
} from './rewrite/index.ts';
export { type LevelWords, levelWords, SPANISH_WORDS } from './rewrite/levels.ts';
export { askSecondReader, readSecondReader, type SecondReading } from './second-reader.ts';
export { validDate } from './structure.ts';
export { addHours, clockIn, inZone, isUtc, offsetOf, offsetText, statedHours } from './time.ts';
export * from './types.ts';
export { type StatedEnd, statedEnds } from './until.ts';
export { explainName, NAMES_NOTES } from './wording/alert-names.ts';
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
export { explainFact, FACT_NAMES, OUTCOME_NAMES, REWRITE_NOTES } from './wording/rewrite.ts';
