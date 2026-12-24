import { type Found, findActions } from '../actions/index.ts';
import { type Block, clear, doesNotApply, found, notJudged, type Verdict } from './block.ts';

const isAction = (f: Found): boolean => f.kind === 'action';

/** DO-1: is there one specific thing a reader can do? Judged on everything the file says, not only the phone text. */
export function do1({ info, said, judged, plain, calledOff, saysNone, receipt }: Block): Verdict {
  if (calledOff || receipt) return doesNotApply;
  const field = plain ? 'headline' : 'instruction';
  const at = plain
    ? ({ field, from: info.headline.length, to: info.headline.length } as const)
    : ({ field, from: 0, to: info.instruction.length } as const);
  // "None" is an answer, and on a dangerous day it is more often a default nobody changed. So it is asked about.
  if (saysNone && !(judged && findActions(said, info.language)?.some(isAction)))
    return found({
      ...at,
      weight: 'ask',
      quote: info.instruction,
      reason: 'do.said-none',
      values: { severity: info.severity || '?' },
    });
  if (!judged) {
    if (plain || info.instruction) return notJudged;
    return found({ ...at, weight: 'ask', quote: '', reason: 'do.unread' });
  }
  const advice = findActions(said, info.language) ?? [];
  if (advice.some(isAction)) return clear;
  const refused = advice.find((f) => f.kind === 'unneeded')?.text;
  if (refused)
    return found({
      ...at,
      weight: 'ask',
      quote: refused,
      reason: 'do.not-needed',
      values: { quote: refused.replace(/\s+/g, ' ').slice(0, 120) },
    });
  const general = advice[0]?.text;
  return found({
    ...at,
    weight: 'mend',
    quote: general ?? info.instruction,
    reason: general ? 'do.general' : 'do.none',
    values: general ? { quote: general.replace(/\s+/g, ' ').slice(0, 120) } : {},
  });
}

/** DO-2: does the action reach the phone, and in the first message? */
export function do2({ info, said, phone, judged, calledOff, receipt }: Block): Verdict {
  if (calledOff || receipt || !judged) return doesNotApply;
  const first = findActions(said, info.language)?.find(isAction);
  if (!first) return doesNotApply;
  const shown = findActions(phone.text, info.language)?.find(isAction);
  if (!shown)
    return found({
      weight: 'ask',
      field: 'phone',
      from: 0,
      to: 0,
      quote: first.text,
      reason: 'do.absent',
      values: { quote: first.text.replace(/\s+/g, ' ').slice(0, 120) },
    });
  const { parts } = phone.sms;
  const part = parts.findIndex((p) => shown.from < p.to);
  if (part <= 0) return clear;
  return found({
    weight: 'note',
    field: 'phone',
    from: shown.from,
    to: shown.to,
    quote: shown.text,
    reason: 'do.late',
    values: { k: part + 1, n: parts.length },
  });
}
