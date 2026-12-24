/** What every check is given about one language block, worked out once. */
import { type JudgedLanguage, judgedLanguage, looksEnglish } from '../actions/index.ts';
import { scriptsOf } from '../language.ts';
import { everythingSaid } from '../message.ts';
import type { Alert, CheckId, Info, Mark, Outcome, PhoneView } from '../types.ts';

export interface Block {
  alert: Alert;
  info: Info;
  phone: PhoneView;
  /** Headline, description and instruction together. */
  said: string;
  /** The language the word lists can judge, or undefined. Text that only claims to be English is not judged as English. */
  judged: JudgedLanguage | undefined;
  /** Pasted text: there is no file to compare it with. */
  plain: boolean;
  /** A cancellation or an all-clear asks nothing of the reader. */
  calledOff: boolean;
  /** The only response type is "None": the file itself says that nobody has to do anything. */
  saysNone: boolean;
  /** The name of an office that a person typed as the sender. It counts even when no list knows it. */
  sender: string | undefined;
  /** The time where the reader is, in CAP form, if the caller gave one. */
  now: string | undefined;
  /** An acknowledgement or an error report goes to systems, not to people. */
  receipt: boolean;
}

export interface Given {
  plain: boolean;
  sender?: string | undefined;
  now?: string | undefined;
}

export function toBlock(alert: Alert, info: Info, phone: PhoneView, { plain, sender, now }: Given): Block {
  const said = everythingSaid(info);
  const claimed = judgedLanguage(info.language);
  const believable = claimed === 'hi' || (looksEnglish(said) && scriptsOf(said)[0]?.[0] !== 'Cyrillic');
  const types = info.responseTypes;
  const allClear = types.includes('AllClear') && types.every((r) => r === 'AllClear' || r === 'None');
  return {
    alert,
    info,
    phone,
    said,
    judged: believable ? claimed : undefined,
    plain,
    calledOff: alert.msgType === 'Cancel' || allClear,
    saysNone: types.length > 0 && types.every((r) => r === 'None'),
    sender,
    now,
    receipt: alert.msgType === 'Ack' || alert.msgType === 'Error',
  };
}

/** A mark before it is told which check and which block it belongs to. */
export type Finding = Omit<Mark, 'check' | 'info' | 'values'> & { values?: Mark['values'] };

export interface Verdict {
  findings: Finding[];
  /** The outcome when nothing was found. */
  otherwise: Exclude<Outcome, 'marked'>;
}

export type Check = (block: Block) => Verdict;
export type CheckTable = Partial<Record<CheckId, Check>>;

export const found = (...findings: Finding[]): Verdict => ({ findings, otherwise: 'clear' });
export const clear: Verdict = { findings: [], otherwise: 'clear' };
export const notJudged: Verdict = { findings: [], otherwise: 'not judged' };
export const doesNotApply: Verdict = { findings: [], otherwise: 'does not apply' };

/** Lower-case words of three letters or more. */
export const wordsOf = (text: string): string[] => text.toLowerCase().match(/\p{L}[\p{L}\p{M}]{2,}/gu) ?? [];
