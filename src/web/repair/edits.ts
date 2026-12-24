/** Works out the change behind each repair button. Pure, so the same repairs can be tried in a test. */
import { type Alert, addHours, clockIn, type Edit, type Info, type PhoneView } from '../../core/index.ts';

/** The field a person changes when they change the words on the phone. */
export function phoneWords(info: Info, phone: PhoneView): { field: Edit['field']; value: string } {
  return phone.source === 'headline' || phone.source === 'headline+instruction'
    ? { field: 'headline', value: info.headline }
    : { field: 'phone', value: phone.text };
}

/** Adds a sentence, closing the one before it if nobody did. */
export function addSentence(text: string, sentence: string): string {
  const before = text.trimEnd();
  if (!before) return sentence.trim();
  return `${before}${/[.!?।:]$/.test(before) ? '' : /[\u0900-\u097f]$/.test(before) ? '।' : '.'} ${sentence.trim()}`;
}

/** "in next 3 hours" read together: the small words before a span belong to it. */
export function spanStart(text: string, from: number): number {
  const lead = /(?:\b(?:in|within|during|for|over)\s+)?(?:the\s+)?$/i.exec(text.slice(0, from));
  return from - (lead?.[0].length ?? 0);
}

const MONTHS = 'January February March April May June July August September October November December'.split(
  ' ',
);

/** "until 3:05 am on 4 July" */
export function untilInEnglish(time: string): string | undefined {
  const c = clockIn(time);
  if (!c) return undefined;
  const hour = c.hour % 12 || 12;
  const half = c.hour % 24 < 12 ? 'am' : 'pm';
  return `until ${hour}:${String(c.minute).padStart(2, '0')} ${half} on ${c.day} ${MONTHS[c.month - 1]}`;
}

export const endAfter = (info: Info, sent: string, hours: number): string | undefined =>
  addHours(info.effective ?? sent, hours);

/** What a date box needs, and back again with the time zone the file uses. */
export const forDateBox = (time: string | undefined): string =>
  /^[\d-]+T\d\d:\d\d/.exec(time ?? '')?.[0] ?? '';
export const fromDateBox = (value: string, like: string): string =>
  `${value.slice(0, 16)}:00${/[+-]\d\d:\d\d$/.exec(like)?.[0] ?? '-00:00'}`;

/**
 * A new end time belongs to every language that had the same old one. Otherwise a repair in one language would make the
 * file contradict itself in the next.
 */
export function withTwins(alert: Alert, edit: Edit): Edit[] {
  const old = alert.infos[edit.info]?.expires;
  if (edit.field !== 'expires' || !old) return [edit];
  const twins = alert.infos.filter((i) => i.index !== edit.info && i.expires === old);
  return [edit, ...twins.map((i) => ({ ...edit, info: i.index }))];
}
