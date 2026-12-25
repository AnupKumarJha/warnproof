/**
 * What an AI model writes to the editor around the text it was asked for: "Here is the rewrite:", "(52 words)", "Before publishing: ...".
 * None of it is meant for readers. It is set aside, shown, and not compared.
 */
import { fold, spanOf } from './fold.ts';
import type { Span } from './types.ts';

const PUBLISH = '(?:publish(?:ing|ed)?|post(?:ing|ed)?|publication|run(?:ning)?)';
const PUBLICAR = '(?:publi(?:car|cacion|que|quen|ca|can)(?:l[oa]s?|se)?)';

/** The heading of a note. What follows it as a list belongs to it. */
const HEADING = new RegExp(
  [
    `(?:(?:a |one |two |three |some |quick )*(?:notes?|things?|points?)(?: to (?:check|confirm|consider|note|verify))? |(?:to )?(?:check|verify|confirm|note)s? )?(?:before|for) (?:you )?(?:it(?:'s| is) )?${PUBLISH}\\b`,
    "(?:editor(?:ial|'s|s')?|style|translat(?:ion|or(?:'s)?)|production) notes?\\b",
    'notes? (?:for|to|on) (?:the |your |you )?(?:editors?|desk|newsroom|translation|translator|you)\\b',
    `(?:dos |tres |algunas? )?(?:notas?|puntos?|cosas?)? ?(?:que (?:verificar|confirmar|revisar) )?antes de (?:que (?:se )?)?${PUBLICAR}\\b`,
    `notas? (?:editorial(?:es)?|de (?:la )?(?:edicion|estilo|redaccion|traduccion)|del traductor|al editor|para (?:la |el |su )?(?:redaccion|editor(?:es)?|traduccion|equipo|${PUBLICAR}))\\b`,
    'word count\\b',
    'conteo de palabras\\b',
    'प्रकाशित करने से पहले',
    'प्रकाशन से पहले',
    'संपादक(?:ीय)? (?:के लिए )?(?:नोट|टिप्पणी)',
  ].join('|'),
  'u',
);
/** Something nobody says to readers. One sentence of this kind makes the paragraph a note. */
const TALK = new RegExp(
  [
    `\\bbefore (?:it(?:'s| is) )?(?:you )?${PUBLISH}(?! office)`,
    "\\b(?:don't|do not|shouldn't|should not) (?:be )?(?:post|run|publish)(?:ed)?(?: (?:it|this)\\b| as\\b)",
    "\\b(?:if|when) (?:you|this|it)(?: are|'re)? ?(?:publish|post|runs?\\b|running|ran\\b|using)(?!s? (?:out|low|into|over))",
    '\\bpublishing (?:this|it)\\b',
    "\\bi(?:'ve| have|'d| would|'ll| will| can)? (?:wrote|written|left|kept|keep|used|translated|rewrite|rewrote|suggest|recommend|omitted|added|converted|treated|assumed|put)\\b",
    '\\btoday is (?:\\w+,? )?(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\\b',
    '\\bhoy es (?:el |\\w+,? )?\\d{1,2} de\\b',
    `\\bantes de (?:que (?:se )?)?${PUBLICAR}\\b`,
    `\\bsi (?:el (?:sitio|medio|articulo) )?(?:se )?(?:l[oa]s? )?${PUBLICAR}\\b`,
    '\\bse (?:mantuv|utiliz|tradu|anad|omiti|dejo|especific|conserv)\\w* .*\\b(?:terminologia|original|traduccion|ingles|espanol|version|oficial|lector|publico|periodistic)',
    '\\b(?:original|source) (?:[\\w/]+ ){0,2}(?:alert|text|bulletin|message|wording)\\b.*\\b(?:translat|kept|left|consolidat|duplicat|repeat|preserv|both)',
    '\\bis translated as\\b',
    '\\bbreaking[- ]news box\\b',
  ].join('|'),
  'u',
);
/** "I left out", "I used": with the accent the AI speaks of itself, without it ("deje", "utilice") the text speaks to its readers. */
const I_IN_SPANISH =
  /(?<!\p{L})(?:traduje|mantuve|conservé|omití|utilicé|usé|dejé|cambié|convertí|añadí|agregué|recomiendo|sugiero|puedo (?:convertir|adaptar|ajustar))(?!\p{L})/iu;
/** "Here is the rewrite:" and "Draft for the news box (52 words):" stand alone and end with a colon. */
const OPENING =
  /^(?:(?:sure|certainly|of course|claro|por supuesto)\b.*|(?:here(?:'s| is| are)|below is|this is|if you need|aqui (?:tiene|tienes|esta|va)|a continuacion|esta es|draft|borrador|version|rewrite|translation|traduccion|plain[- ]english)\b.*|.*\(\d+ (?:words|palabras)\)):$/u;
const COUNTED =
  /[([]?\s*(?:word count: ?|about |approx(?:imately|\.)? |~ ?)?\d+ (?:words|palabras)\.?\s*[)\]]|\bword count: ?\d+/gu;
const MARKUP = /[*_`>#]+/g;
const ITEM = /^\s*(?:[*•·–-]|\d+[.)])\s+/;
const RULE_LINE = /^[\s>]*(?:[-*_]\s*){3,}$/;

interface Paragraph extends Span {
  /** Folded, without the marks for bold, quotations and headings. */
  plain: string;
}

function paragraphs(raw: string): Paragraph[] {
  const out: Paragraph[] = [];
  // A blank line ends a paragraph; so does a line of dashes, and a new item of a list.
  let from = -1;
  let at = 0;
  const close = (to: number) => {
    if (from < 0) return;
    const span = spanOf(raw, from, to);
    out.push({ ...span, plain: fold(span.text).replace(MARKUP, '').replace(/\s+/g, ' ').trim() });
    from = -1;
  };
  for (const line of raw.split('\n')) {
    if (!line.trim() || RULE_LINE.test(line) || /^[\s>]+$/.test(line)) close(at - 1);
    if (line.trim() && !/^[\s>]+$/.test(line)) {
      if (ITEM.test(line)) close(at - 1);
      if (from < 0) from = at;
      if (RULE_LINE.test(line)) close(at + line.length);
    }
    at += line.length + 1;
  }
  close(raw.length);
  return out;
}

/** The stretches of a rewrite that speak to the editor, in order. Never the whole text: then nothing is set aside. */
export function notesIn(raw: string): Span[] {
  const all = paragraphs(raw);
  const notes: Span[] = [];
  let open = false;
  let kept = 0;
  for (const p of all) {
    if (RULE_LINE.test(p.text)) {
      // A line of dashes ends a list of notes that stands in front of the text.
      open = false;
      continue;
    }
    const item = ITEM.test(p.text);
    const words = p.plain.replace(/^(?:[•·–-]|\d+[.)])\s*/, '').replace(/^\(/, '');
    const heading = new RegExp(`^(?:${HEADING.source})`, 'u').test(words);
    if (heading || TALK.test(words) || OPENING.test(words) || I_IN_SPANISH.test(p.text)) {
      notes.push(spanOf(raw, p.from, p.to));
      open = heading || (open && item) || words.endsWith(':');
      continue;
    }
    if (open && item) {
      notes.push(spanOf(raw, p.from, p.to));
      continue;
    }
    open = false;
    let rest = p.plain;
    for (const m of fold(p.text).matchAll(COUNTED)) {
      notes.push(spanOf(raw, p.from + m.index, p.from + m.index + m[0].length));
      rest = rest.replace(m[0], '');
    }
    if (/[\p{L}\p{N}]/u.test(rest)) kept++;
  }
  return kept ? notes : [];
}
