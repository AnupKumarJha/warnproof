/** Finds the holes in a sentence: slots nobody filled, words that lead nowhere, list items left out. */

export type GapKind = 'place' | 'time' | 'sender' | 'link' | 'other';
export interface Gap {
  kind: GapKind;
  from: number;
  to: number;
  /** The slot or the words around the hole, as written. */
  shown: string;
  /** The slot itself does not say what belongs in it, so `kind` comes from the words beside it. */
  guessed?: true;
}

/** Tags a web page or a rich text box leaves behind. `<area>`, `<time>` and `<link>` are not here: people use them as blanks. */
const TAGS =
  'a|abbr|b|big|blockquote|body|br|center|code|div|em|font|h[1-6]|head|hr|html|i|img|li|ol|p|pre|s|small|span|strong|sub|sup|table|tbody|td|th|thead|title|tr|u|ul';
/** Web code inside the words: a real tag, a closing tag, a tag with attributes, or an entity. */
export const WEB_CODE = new RegExp(
  `<(?:${TAGS})(?:\\s[^<>]{0,200})?/?>|</[a-z][a-z0-9]{0,20}>|<[a-z]+\\s[a-z-]+=[^<>]{0,200}>|&(?:[a-z]{2,8}|#\\d{2,5});`,
  'i',
);

/** Words in square or angle brackets count only when they name something to fill in. "[Level III]" does not. */
const FIELD_WORD =
  /^(?:SENDING AGENCY|AGENCY|SENDER|LOCATION|PLACE|AREA|DISTRICTS?|CITY|COUNTY|STATE|REGION|VILLAGE|TIME|DATE|UNTIL|START TIME|END TIME|EXPIRES?|URL|LINK|WEBSITE|NAME|HAZARD|EVENT|INSERT.*|VALUE|NUMBER|PHONE.*|स्थान|समय|जिला|ज़िला)$/i;
const isTag = new RegExp(`^(?:${TAGS})$`, 'i');

/** Every way we know of writing "fill this in". The first group, if any, is the word inside. */
const SLOTS: { pattern: RegExp; when?: (word: string) => boolean }[] = [
  {
    pattern: /\[\s*([A-Z][A-Z0-9 _/'-]{1,40}|स्थान|समय|जिला|ज़िला|insert [^\]]{1,40})\s*\]/giu, // [LOCATION]
    when: (word) => FIELD_WORD.test(word),
  },
  { pattern: /\[\s*(?:\.{2,}|…|-+)?\s*\]/g }, // [ ] and [...]
  { pattern: /\{#([^{}#\n]{0,40})#\}/g }, // {#var#}, as bulk message services write it
  { pattern: /\{\{?\s*([\w .-]{1,40})\s*\}?\}/g }, // {{place}}
  { pattern: /<\s*(\p{L}[\p{L}\p{M}\d _/-]{1,38})\s*>/gu, when: (word) => !isTag.test(word) }, // <district>
  { pattern: /\$\{?([A-Za-z_]\w{1,30})\}?/g }, // ${area}
  { pattern: /%([A-Za-z][A-Za-z_]{1,30})%/g }, // %AREA%
  { pattern: /%[sd]\b/g },
  { pattern: /(?<![\w#])#([A-Za-z][\w-]{1,30})#(?!\w)/g }, // #place#, but not #flood #rain
  { pattern: /\(((?:name of|insert|enter|specify|mention) [^():\d\n]{2,40})\)/gi }, // (name of district)
  { pattern: /_{3,}/g },
  { pattern: /\.{5,}|…{2,}|(?<=\b(?:until|till|in|at|near|for|from|of|over|by)\s{0,3})\.{4}/gi }, // until ........
  { pattern: /(?<![\p{L}\d])(?:X{2,5}|null|undefined|NaN|TBD|TBC|TBA|N\/A)(?![\p{L}\d])/gu },
];

/** "until ____" waits for a time and "near ____" for a place, whatever the blank looks like. */
function kindFromWords(before: string, after: string): GapKind {
  if (/\b(?:until|till|by|up ?to)\s*$/i.test(before) || /^\s*(?:बजे\s*)?तक/u.test(after)) return 'time';
  if (
    /\b(?:in|at|near|over|around|across|for|from)\s*$/i.test(before) ||
    /^\s*(?:में|के पास|पर)(?!\p{L})/u.test(after)
  )
    return 'place';
  return before.trim() === '' && /^\s*:/.test(after) ? 'sender' : 'other';
}

function kindOf(word: string): GapKind {
  if (/AGENC|SENDER|OFFICE/i.test(word)) return 'sender';
  if (/LOCATION|PLACE|AREA|DISTRICT|CITY|COUNTY|STATE|REGION|VILLAGE|स्थान|जिला|ज़िला/i.test(word))
    return 'place';
  if (/TIME|DATE|UNTIL|EXPIR|समय/i.test(word)) return 'time';
  if (/URL|LINK|WEB/i.test(word)) return 'link';
  return 'other';
}

/** "over  in next": a preposition, two or more spaces or a comma, then a word that cannot start a place or a time. */
const WIDE_HOLE =
  /\b(over|in|at|near|around|across|of|for|from|until|till|to|between)([ \t\u00a0]{2,}|[ \t\u00a0]*,[ \t\u00a0]*)(?=(?:in|on|during|for|from|until|till|with|and|or|is|are|will|within|by|at)\s)/gi;
/** "over in next 3 hours": one space, because some software tidies the double one away. */
const TIDIED_HOLE =
  /\b(over|at|near|across|until|till|between)([ \t\u00a0])(?=(?:in|during|for|within) (?:the )?next \d)/gi;
/** "near ." */
const HOLE_BEFORE_STOP =
  /\b(near|between|until|till|districts? of|areas? of|parts of|places over|places in)([ \t\u00a0]*)(?=[.;:]|\n\n|$)/gi;
/** Hindi: a sentence that starts with "in", "on" or "of", so the place that belongs before it is missing. */
const HINDI_HOLE = /(?:^|[।|:]\s*)(?=(?:में|पर|के|की|का|तक|से)\s)/gu;
/** "Aligarh, , Badaun" */
const LIST_HOLE = /[,،][ \t]+(?=[,،])/g;

export function findGaps(raw: string, language: string): Gap[] {
  // Agencies wrap lines by hand, so one line break inside a sentence counts as a space. The length stays the same,
  // so positions still match the original.
  const text = raw.replace(/([^\n])\n(?=[^\n\s*•-])/g, '$1 ');
  const found: Gap[] = [];
  let slots: Gap[] = [];
  const afterWord = (m: RegExpMatchArray, kind: GapKind) => {
    const start = m.index as number;
    // "until ........" is one blank, not a blank and a hole.
    if (slots.some((g) => g.from <= start + m[0].length && g.to >= start)) return;
    found.push({
      kind,
      from: start + (m[1] as string).length,
      to: start + m[0].length,
      shown: raw.slice(start, start + m[0].length),
    });
  };

  for (const { pattern, when } of SLOTS)
    for (const m of text.matchAll(pattern)) {
      const [from, to] = [m.index, m.index + m[0].length];
      const word = (m[1] ?? '').trim();
      if ((when && !when(word)) || found.some((g) => from < g.to && to > g.from)) continue;
      const named = word ? kindOf(word) : 'other';
      const kind = named === 'other' ? kindFromWords(text.slice(0, from), text.slice(to)) : named;
      found.push({
        kind,
        from,
        to,
        shown: raw.slice(from, to),
        ...(kind === named ? {} : { guessed: true }),
      });
    }
  slots = [...found];
  if (/^en/i.test(language)) {
    for (const m of text.matchAll(WIDE_HOLE))
      afterWord(m, /until|till|from|to/i.test(m[1] as string) ? 'time' : 'place');
    for (const m of text.matchAll(TIDIED_HOLE))
      afterWord(m, /until|till/i.test(m[1] as string) ? 'time' : 'place');
    for (const m of text.matchAll(HOLE_BEFORE_STOP))
      if (!/^\s{0,20}:/.test(text.slice(m.index + m[0].length, m.index + m[0].length + 21)))
        afterWord(m, /until|till/i.test(m[1] as string) ? 'time' : 'place');
  }
  if (/^hi/i.test(language))
    for (const m of text.matchAll(HINDI_HOLE)) {
      const at = m.index + m[0].length;
      found.push({ kind: 'place', from: at, to: at, shown: raw.slice(m.index, m.index + 24) });
    }
  for (const m of text.matchAll(LIST_HOLE))
    found.push({
      kind: 'place',
      from: m.index + 1,
      to: m.index + m[0].length,
      shown: raw.slice(m.index, m.index + m[0].length),
    });

  return found
    .sort((a, b) => a.from - b.from)
    .filter(
      (gap, k, all) => k === 0 || gap.from > (all[k - 1] as Gap).from || gap.from >= (all[k - 1] as Gap).to,
    );
}
