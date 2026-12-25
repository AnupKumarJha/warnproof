/** Phone numbers and web addresses. "5 1 1", "5-1-1" and 511 are one number. */
import { fold, spanOf } from './fold.ts';
import type { Span } from './types.ts';

export interface ContactSaid extends Span {
  what: 'phone' | 'link';
  /** Digits only, or the address without its scheme, "www." and trailing marks. */
  value: string;
}

const LINK =
  /(?:https?:\/\/|www\.)[^\s<>"'()]+|(?<![\p{L}\p{N}@.])[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:gov|org|com|net|edu|us|mil|info|int|in)(?![\p{L}\p{N}])(?:\/[^\s<>"'()]*)?/gu;
const LONG =
  /(?<![\p{N}.,/-])(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]\d{4}(?!\d)|(?<![\p{N}.,/-])1[\s.-]?8(?:00|33|44|55|66|77|88)[\s.-][a-z0-9-]{7,9}/gu;
/** "1...800...2 6 7...8 1 0 1": forecasters spell a number for the voice that reads it out on the radio. */
const READ_OUT =
  /(?<![\p{N},/-]|(?<!\.)\.)(?:\+?1(?:\.{2,3}|\s?-\s?))?\d\s?\d\s?\d(?:\.{2,3}|\s?-\s?)\d\s?\d\s?\d(?:\.{2,3}|\s?-\s?)\d\s?\d\s?\d\s?\d(?!\s?\d)/gu;
/** Numbers of three digits that are services in North America. Others count when somebody is told to call them. */
const SERVICE =
  /(?<![\p{N},/:$-]|(?<!\.)\.)([2-9])([ -]?|\.{2,3})1\2?1(?![\p{N}]|[.,/:]\d|-\d)|(?<![\p{N}.,/:$-])988(?!\d)/gu;
const ROAD_BEFORE =
  /(?:highway|hwy|route|road|rd|sr|us|cr|fm|interstate|exit|i|mile marker|carretera|ruta)[\s.-]*$/u;
const CALL =
  /(?<=(?:call|calling|dial|dialing|phone|text|llame al?|llamando al?|marque(?: el)?|marcando(?: el)?|telefono|number|numero|नंबर|फ़ोन|फोन|डायल)\s(?:us at |to )?)(\d{3,5})(?!\d)(?! (?:mph|ft|feet))/gu;
/** "1077 पर कॉल करें": the word for calling comes after the number. */
const CALL_AFTER = /(?<!\d)(\d{3,5})(?=\s*(?:पर|नंबर पर)\s*(?:कॉल|फ़ोन|फोन|डायल|संपर्क))/gu;

/** "Tornado Watch number 742" is a name, and nobody can call it. */
const ALERT_BEFORE =
  /(?:watch|warning|advisory|statement|vigilancia|aviso|advertencia|alerta|tornados?|tormentas?|severas?|electricas?)\s+(?:number|numero|no\.?|n\.?º)\s*$/u;

export function contactsSaid(raw: string): ContactSaid[] {
  const text = fold(raw);
  const out: ContactSaid[] = [];
  const add = (what: ContactSaid['what'], from: number, words: string, value: string) => {
    const to = from + words.length;
    if (!out.some((o) => from < o.to && o.from < to)) out.push({ ...spanOf(raw, from, to), what, value });
  };
  for (const m of text.matchAll(LINK)) {
    const words = m[0].replace(/[.,;:!?)\]]+$/, '');
    add(
      'link',
      m.index,
      words,
      words
        .replace(/^https?:\/\//, '')
        .replace(/^www\./, '')
        .replace(/\/+$/, ''),
    );
  }
  for (const pattern of [LONG, READ_OUT])
    for (const m of text.matchAll(pattern))
      add('phone', m.index, m[0], m[0].replace(/[^\da-z]/g, '').replace(/^1(?=[\da-z]{10}$)/, ''));
  for (const m of text.matchAll(SERVICE))
    if (
      !ROAD_BEFORE.test(text.slice(Math.max(0, m.index - 14), m.index)) &&
      !/^\s*(?:mph|ft|feet|kt|nm|miles|people)/.test(text.slice(m.index + m[0].length))
    )
      add('phone', m.index, m[0], m[0].replace(/\D/g, ''));
  for (const pattern of [CALL, CALL_AFTER])
    for (const m of text.matchAll(pattern))
      if (!ALERT_BEFORE.test(text.slice(Math.max(0, m.index - 40), m.index)))
        add('phone', m.index, m[0], m[0]);
  return out.sort((a, b) => a.from - b.from);
}
