import { findGaps } from '../gaps.ts';
import { hasTime, millis, statedHours } from '../time.ts';
import { agrees, endAsTime, impossibleTimes, pastDate, statedEnds } from '../until.ts';
import { type Block, clear, doesNotApply, type Finding, found, type Verdict } from './block.ts';

const HOUR = 3_600_000;

/** Times that do not exist, and in pasted text a day that is already over. */
function oddDates({ info, plain, now }: Block): Finding[] {
  const fields = plain ? (['headline'] as const) : (['headline', 'description', 'instruction'] as const);
  const findings: Finding[] = fields.flatMap((field) =>
    impossibleTimes(info[field]).map(({ from, to, text }) => ({
      weight: 'mend' as const,
      field,
      from,
      to,
      quote: text,
      reason: 'time.impossible',
    })),
  );
  const past = plain && now ? pastDate(info.headline, now) : undefined;
  if (past)
    findings.push({
      weight: 'ask',
      field: 'headline',
      from: past.from,
      to: past.to,
      quote: past.text,
      reason: 'date.past',
    });
  return findings;
}

/** WHEN-1: is there an end, is it in the right order, does it exist, and does the phone text give any time? */
export function when1(block: Block): Verdict {
  const odd = oddDates(block);
  const { findings, otherwise } = endOf(block);
  return { findings: [...odd, ...findings], otherwise };
}

function endOf({ alert, info, phone, judged, plain, calledOff, receipt }: Block): Verdict {
  const atEnd = { field: 'phone', from: phone.text.length, to: phone.text.length, quote: '' } as const;
  const timeless =
    judged !== undefined &&
    !calledOff &&
    !hasTime(phone.text) &&
    !findGaps(phone.text, info.language).some((g) => g.kind === 'time');
  const noTime = found({ ...atEnd, weight: 'ask', reason: 'time.none' });
  if (plain) return timeless ? noTime : judged ? clear : { findings: [], otherwise: 'not judged' };

  if (!info.expires) {
    if (calledOff || receipt) return doesNotApply;
    const weight = hasTime(phone.text) ? 'note' : 'ask';
    return found({ weight, field: 'expires', from: 0, to: 0, quote: '', reason: 'end.missing' });
  }
  const end = millis(info.expires);
  // A time nobody can read is a fault of the file and is reported there.
  if (Number.isNaN(end) || Number.isNaN(millis(alert.sent))) return doesNotApply;
  const late = (reason: string, than: string) =>
    found({
      weight: 'mend',
      field: 'expires',
      from: 0,
      to: info.expires?.length ?? 0,
      quote: info.expires ?? '',
      reason,
      values: { ends: info.expires ?? '', than },
    });
  if (end <= millis(alert.sent)) return calledOff ? clear : late('end.before-sent', alert.sent);
  const start = info.effective ?? alert.sent;
  if (end <= millis(start)) return late('end.before-start', start);
  return timeless ? noTime : clear;
}

/** The end of the event as the US service gives it, beside the end of the message. */
const EVENT_END = 'eventEndingTime';

/** "until 23:00" in the words against 08:00 in the file. One end that agrees is enough: a long text names several. */
function clocksDiffer({ alert, info, phone }: Block): { compared: boolean; finding?: Finding } {
  const ends = [info.expires ?? '', ...info.parameters.filter((p) => p[0] === EVENT_END).map((p) => p[1])];
  const start = info.effective ?? alert.sent;
  const texts = [
    ...(['headline', 'instruction', 'description'] as const).map((field) => ({ field, text: info[field] })),
    ...(phone.pieces.length ? [] : [{ field: 'phone' as const, text: phone.text }]),
  ];
  const stated = texts
    .flatMap(({ field, text }) => statedEnds(text).map((end) => ({ field, end })))
    .map((s) => ({ ...s, fits: ends.map((time) => agrees(s.end, time)) }))
    .filter(({ fits }) => fits[0] !== undefined);
  const [first] = stated;
  if (!first || stated.some(({ fits }) => fits.includes(true))) return { compared: Boolean(first) };
  const { field, end } = first;
  const values = { ends: info.expires ?? '', stated: endAsTime(end, start) ?? '' };
  const at = { field, from: end.from, to: end.to, quote: end.text };
  return { compared: true, finding: { ...at, weight: 'ask', reason: 'clock.differ', values } };
}

/** WHEN-2: do the hours in the words agree with the end time in the file, counted from any sensible start? */
export function when2(block: Block): Verdict {
  const { alert, info, plain } = block;
  const end = millis(info.expires);
  if (plain || Number.isNaN(end)) return doesNotApply;
  let compared = false;
  for (const field of ['headline', 'description'] as const) {
    const stated = statedHours(info[field]);
    if (!stated) continue;
    const spans = [info.effective ?? alert.sent, alert.sent, info.onset ?? alert.sent]
      .map((start) => (end - millis(start)) / HOUR)
      .filter((h) => !Number.isNaN(h));
    // An end before the start is WHEN-1's business.
    if (!spans.length || (spans[0] as number) <= 0) continue;
    compared = true;
    if (spans.every((h) => Math.abs(h - stated.hours) >= 1))
      return found({
        weight: 'ask',
        field,
        from: stated.from,
        to: stated.to,
        quote: stated.text,
        reason: 'hours.differ',
        values: {
          stated: Math.round(stated.hours * 10) / 10,
          file: Math.round((spans[0] as number) * 10) / 10,
          ends: info.expires ?? '',
        },
      });
  }
  const clock = clocksDiffer(block);
  if (clock.finding) return found(clock.finding);
  return compared || clock.compared ? clear : doesNotApply;
}
