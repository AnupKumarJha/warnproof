/** Runs the fourteen checks and puts the marks in the order a reader should meet them. */
import { type Block, toBlock, type Verdict } from './checks/block.ts';
import { do1, do2 } from './checks/do.ts';
import { lang1, lang2, lang3 } from './checks/lang.ts';
import { phone1, phone2 } from './checks/phone.ts';
import { what1 } from './checks/what.ts';
import { when1, when2 } from './checks/when.ts';
import { where1, where2, where3 } from './checks/where.ts';
import { who1 } from './checks/who.ts';
import { primary } from './language.ts';
import { phoneText } from './message.ts';
import { countBroadcast, countSms, countWithTables } from './phone.ts';
import { readAlert } from './read.ts';
import {
  type Alert,
  CHECKS,
  type CheckId,
  type CheckOutcome,
  type Info,
  type Mark,
  type PhoneSource,
  type PhoneView,
  type Proof,
  type ProofreadOptions,
  type Weight,
} from './types.ts';
import { notChecked } from './wording/index.ts';

/** Changes whenever a check could answer differently. */
export const RULES_VERSION = '0.1.0';

const WEIGHTS: readonly Weight[] = ['mend', 'ask', 'note'];

/** How the phone shows one block, with every count. */
export function viewOnPhone(info: Info, source: PhoneSource = 'auto'): PhoneView {
  const shown = phoneText(info, source);
  const sms = countSms(shown.text);
  const tables = sms.encoding === 'UCS-2' ? countWithTables(shown.text, primary(info.language)) : undefined;
  const saves = tables !== undefined && tables.parts.length < sms.parts.length;
  return {
    info: info.index,
    ...shown,
    sms,
    broadcast: countBroadcast(shown.text),
    ...(saves ? { withTables: tables } : {}),
  };
}

const CHECK: Record<CheckId, (block: Block) => Verdict> = {
  'WHO-1': who1,
  'WHAT-1': what1,
  'WHERE-1': where1,
  'WHERE-2': where2,
  'WHERE-3': where3,
  'WHEN-1': when1,
  'WHEN-2': when2,
  'DO-1': do1,
  'DO-2': do2,
  'LANG-1': lang1,
  'LANG-2': ({ alert, info }) => lang2(alert, info),
  // One fact about the whole alert, so it is told once.
  'LANG-3': ({ alert, info, plain }) =>
    plain || info.index > 0 ? { findings: [], otherwise: 'does not apply' } : lang3(alert),
  'PHONE-1': phone1,
  'PHONE-2': phone2,
};

export interface ProofreadAlertOptions {
  phone?: PhoneSource;
  /** "text" for an alert that came from plain text, so that nothing is asked of a file that does not exist. */
  kind?: 'cap' | 'text';
  /** The name of an office that a person typed as the sender, so that it counts whatever it is. */
  sender?: string;
  /** See `ProofreadOptions.now`. */
  now?: string;
}

/** Checks an alert that is already read, for example after `applyEdits`. */
export function proofreadAlert(
  alert: Alert,
  options: ProofreadAlertOptions = {},
): Pick<Proof, 'phones' | 'marks' | 'outcomes'> {
  const phones = alert.infos.map((info) => viewOnPhone(info, options.phone));
  if (!alert.infos.length)
    return {
      phones,
      marks: [],
      outcomes: CHECKS.map((check) => ({ check, info: 0, outcome: 'does not apply' })),
    };
  const marks: Mark[] = [];
  const outcomes: CheckOutcome[] = [];
  alert.infos.forEach((info, k) => {
    const block = toBlock(alert, info, phones[k] as PhoneView, {
      plain: options.kind === 'text',
      sender: options.sender,
      now: options.now,
    });
    const here: Mark[] = [];
    for (const check of CHECKS) {
      const { findings, otherwise } = CHECK[check](block);
      outcomes.push({ check, info: k, outcome: findings.length ? 'marked' : otherwise });
      for (const f of findings) here.push({ check, info: k, values: {}, ...f });
    }
    // The sort is stable, so marks of one weight stay in the order of the checks.
    marks.push(...here.sort((a, b) => WEIGHTS.indexOf(a.weight) - WEIGHTS.indexOf(b.weight)));
  });
  settleFirstBlock(outcomes);
  return { phones, marks, outcomes };
}

/** LANG-2 compares a block with an earlier one, so the first block shares the result of those comparisons. */
function settleFirstBlock(outcomes: CheckOutcome[]): void {
  const [first, ...others] = outcomes.filter((o) => o.check === 'LANG-2');
  if (!first) return;
  first.outcome = others.some((o) => o.outcome === 'marked')
    ? 'marked'
    : others.some((o) => o.outcome === 'clear')
      ? 'clear'
      : others.some((o) => o.outcome === 'not judged')
        ? 'not judged'
        : 'does not apply';
}

/** Is this mark about the words of this block? A difference between two languages is about both of them. */
export const concerns = (mark: Mark, block: number): boolean => mark.info === block || mark.with === block;

/** The marks of one block, those it shares with another language included, most pressing first. */
export const marksOn = (marks: readonly Mark[], block: number): Mark[] =>
  marks
    .filter((m) => concerns(m, block))
    .sort((a, b) => WEIGHTS.indexOf(a.weight) - WEIGHTS.indexOf(b.weight));

/** How many of the fourteen checks had something to look at, in one block or in the whole alert. */
export const checksThatApply = (outcomes: readonly CheckOutcome[]): number =>
  new Set(outcomes.filter((o) => o.outcome !== 'does not apply').map((o) => o.check)).size;

/** Reads and checks a CAP 1.2 file or plain text. Never throws. */
export function proofread(input: string | Uint8Array, options: ProofreadOptions = {}): Proof {
  const reading = readAlert(input, options);
  const checked = reading.alert
    ? proofreadAlert(reading.alert, { phone: options.phone, kind: reading.kind, now: options.now })
    : { phones: [], marks: [], outcomes: [] };
  return { version: 1, rules: RULES_VERSION, reading, ...checked, notChecked: notChecked('en') };
}
