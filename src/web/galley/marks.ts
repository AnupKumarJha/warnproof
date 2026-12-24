/** Which sign a mark gets, where on the sheet it stands, and what its repair is. */
import {
  type CheckOutcome,
  checksThatApply,
  concerns,
  type Info,
  type Mark,
  markOnPhone,
  type PhoneView,
} from '../../core/index.ts';
import type { Sign } from './ink.ts';

/** A stretch of the sheet that can carry marks: the phone text, a field of the file, or one area. */
export type Surface =
  | 'phone'
  | 'headline'
  | 'description'
  | 'instruction'
  | 'expires'
  | 'language'
  | `area${number}`
  | `height${number}`;

export interface Spot {
  id: string;
  surface: Surface;
  from: number;
  to: number;
  sign: Sign;
}

const WEIGHTS: readonly Mark['weight'][] = ['mend', 'ask', 'note'];

/** The marks of one sheet, those it shares with another language included, most pressing first. */
export const marksOn = (marks: readonly Mark[], block: number): Mark[] =>
  marks
    .filter((m) => concerns(m, block))
    .sort((a, b) => WEIGHTS.indexOf(a.weight) - WEIGHTS.indexOf(b.weight));

export interface Verdict {
  /** Marks to mend or to answer on this sheet that nobody has dealt with. */
  left: number;
  /** Marks a person let stand, in any language. They are settled, but the alert is not free of marks. */
  stood: number;
  /** The other languages, each with what is left there and how many checks could not be made. */
  others: { info: number; left: number; skipped: number }[];
  /** Checks that could not be made on this sheet. */
  skipped: number;
  /** How many of the fourteen had something to look at, in the whole alert. */
  apply: number;
  /** No language of the alert has a mark to mend or a question. Only then may a sheet say that no problem was found. */
  clean: boolean;
}

/** What may be said at the foot of one sheet. An alert goes out whole, so this looks at every language in it. */
export function verdictOn(
  proof: { marks: readonly Mark[]; outcomes: readonly CheckOutcome[] },
  block: number,
  settled: (mark: Mark) => boolean = () => false,
): Verdict {
  const pressing = proof.marks.filter((m) => m.weight !== 'note');
  const leftOn = (k: number) => pressing.filter((m) => concerns(m, k) && !settled(m)).length;
  const skippedOn = (k: number) =>
    proof.outcomes.filter((o) => o.info === k && o.outcome === 'not judged').length;
  const blocks = [...new Set(proof.outcomes.map((o) => o.info))];
  return {
    left: leftOn(block),
    stood: pressing.filter(settled).length,
    others: blocks
      .filter((k) => k !== block)
      .map((k) => ({ info: k, left: leftOn(k), skipped: skippedOn(k) })),
    skipped: skippedOn(block),
    apply: checksThatApply(proof.outcomes),
    clean: pressing.length === 0,
  };
}

/** Stays the same while other words change, so that a mark put away stays away. */
export function markIds(marks: readonly Mark[]): Map<Mark, string> {
  const seen = new Map<string, number>();
  return new Map(
    marks.map((m) => {
      const name = [m.info, m.check, m.reason, m.area ?? '', m.quote.trim()].join('~').replace(/\s+/g, '_');
      const count = seen.get(name) ?? 0;
      seen.set(name, count + 1);
      return [m, `${name}~${count}`];
    }),
  );
}

const isBlank = (text: string): boolean => text.trim() === '';

function signFor(mark: Mark, marked: string): Sign {
  if (mark.reason.startsWith('length.')) return 'none';
  if (isBlank(marked) && (mark.field === 'instruction' || mark.field === 'area' || mark.field === 'expires'))
    return 'line';
  if (isBlank(marked)) return 'caret';
  switch (mark.check) {
    case 'WHERE-1':
      return mark.reason.startsWith('slot.') ? 'ring' : 'caret';
    case 'WHERE-2':
    case 'WHERE-3':
      return 'wave';
    case 'DO-1':
      return 'line';
    default:
      return 'ring';
  }
}

/** The words a surface shows. */
export function surfaceText(surface: Surface, info: Info, phone: PhoneView): string {
  if (surface === 'phone') return phone.text;
  if (surface.startsWith('area')) return info.areas[Number(surface.slice(4))]?.desc ?? '';
  if (surface.startsWith('height')) return info.areas[Number(surface.slice(6))]?.altitude ?? '';
  if (surface === 'language') return info.languageDeclared ? info.language : '';
  return info[surface as 'headline' | 'description' | 'instruction' | 'expires'] ?? '';
}

/** Every mark finds a place: on the phone text if its words are there, else on its own field. */
export function spotFor(mark: Mark, id: string, info: Info, phone: PhoneView, plain: boolean): Spot {
  const end = phone.text.length;
  const at = (surface: Surface, from: number, to: number): Spot => ({
    id,
    surface,
    from,
    to,
    sign: signFor(mark, surfaceText(surface, info, phone).slice(from, to)),
  });
  if (mark.check === 'LANG-2' && mark.field !== 'expires' && !plain)
    return { ...at('language', 0, info.language.length), sign: 'line' };
  const onPhone = markOnPhone(phone, mark);
  if (onPhone && phone.text) {
    // A note about the whole text points at its end, where something can be added.
    const whole = onPhone.from === 0 && onPhone.to === 0;
    return whole ? at('phone', end, end) : at('phone', onPhone.from, onPhone.to);
  }
  if (plain || mark.field === 'phone') return at('phone', end, end);
  if (mark.field === 'area') {
    const k = mark.area ?? 0;
    if (mark.reason === 'height.feet') return at(`height${k}`, 0, info.areas[k]?.altitude?.length ?? 0);
    return at(`area${k}`, 0, info.areas[k]?.desc.length ?? 0);
  }
  if (mark.field === 'expires') return at('expires', 0, info.expires?.length ?? 0);
  return at(mark.field, mark.from, mark.to);
}

/** Puts words into a gap and keeps one space on each side of them. */
export function putIn(text: string, from: number, to: number, words: string): string {
  const left = text.slice(0, from);
  const right = text.slice(to);
  const before = left && !/[\s(["'“‘]$/.test(left) ? ' ' : '';
  const after = right && !/^[\s.,;:!?।)\]"'”’]/.test(right) ? ' ' : '';
  return left + before + words.trim() + after + right;
}

export const isGap = (mark: Mark): boolean => mark.check === 'WHERE-1';
