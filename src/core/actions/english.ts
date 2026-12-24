/**
 * "Does it say what to do?" in English.
 *
 * The lists were frozen before they met the sealed test set, and widened on 25 December 2026 after a review found
 * common sentences they misread. The sealed scores belong to the lists before that change (docs/VALIDATION.md,
 * section 3). Change a word only together with a sentence in data/labels/sentences.json.
 */
import type { Found } from './index.ts';

/** Verbs that protect a person when they start a clause. */
const V =
  'avoid|stay|remain|keep|move|go|leave|evacuate|seek|shelter|secure|tie|bring|close|shut|lock|turn|drive|slow|reduce|boil|drink|wear|dress|cover|postpone|delay|cancel|limit|restrict|suspend|store|stock|charge|unplug|disconnect|switch|use|carry|cross|walk|swim|enter|touch|approach|burn|light (?:a|an|any|no|open|fires?|candles?)|dispose|venture|travel|sail|navigate|navigating|return|drop|hold|get|pull|park|stop|have|pack|clear|put|let|open|eat|cook|wash|protect|bathe|surf|fish|climb|ski|lie|crouch|run|clean|fill|raise|wrap|insulate|drain|operate|board|refrain|attempt|stand|sit|sleep|wait|plan|allow|consider|abandon|harvest|remove|head|abstain|take (?:immediate |safe |quick |your )?(?:cover|shelter|refuge)|take (?:your |the )?(?:pets?|children|medicines?|livestock)|check on|look in on|be off|be out of|relocate|vacate|fasten|proceed (?:to|immediately)|shift (?:to(?! (?:the )?(?:north|south|east|west))|your|people|livestock|valuables|immediately|at once)';
/** Words that may stand before the verb. */
const LEAD =
  '(?:please|kindly|and|or|then|also|now|immediately|instead|otherwise|always|only|just|if possible|where possible|if necessary|ensure (?:that )?you|make sure (?:that )?you|be sure to|try to|remember to|you)';
const NOT = "(?:do not|don't|dont|never|not|no)";
const ADV =
  '(?:\\s+(?:also|always|only|immediately|not|never|even|carefully|strictly|either|safely|quickly|completely|preferably))*';
/** "Stay indoors", "Please do not cross the river". */
const IMPERATIVE = new RegExp(`^(?:${LEAD}[\\s,]+)*(?:${NOT}\\s+(?:${LEAD}\\s+)?)?(?:${V})\\b`, 'i');
/** Is this word by itself the start of an order? "Warning Move away" does not name a place called Move. */
export const isOrder = (word: string): boolean =>
  new RegExp(`^(?:${V}|follow|call|listen|take|be)$`, 'i').test(word);
/** "People should stay indoors", "Residents are advised to move". The verb is a group, so that its clause can be judged. */
const TOLD = new RegExp(
  `\\b(?:should|must|shall|need to|needs to|have to|has to|had better|ought to|(?:are|is|be|being|strongly|hereby)\\s+(?:\\w+\\s+)?(?:advised|urged|asked|requested|recommended|encouraged|reminded|warned|instructed|ordered|cautioned)(?:\\s+(?:to|not to|against))?|(?:advised|urged|recommended|advisable|important|best)\\s+(?:to|not to|against)|recommend(?:ed|s)?(?:\\s+to)?)${ADV}\\s+(?:to\\s+|not to\\s+|not\\s+)?(?<verb>${V})\\b`,
  'i',
);
const PEOPLE =
  '(?:fishermen|fisherfolk|fishers|people|public|residents|citizens|villagers|tourists|motorists|drivers|mariners|sailors|pilgrims|devotees|trekkers|farmers|parents|everyone)';
/** "Fishermen not to venture into sea", "recommended that mariners seek safe harbor": the short style of bulletins. */
const TOLD_BRIEFLY = new RegExp(
  `\\b${PEOPLE}\\s+(?:are\\s+)?(?:not\\s+)?to\\s+(?<verb>${V})\\b|\\b(?:recommended|advised|requested|urged|important|essential)\\s+that\\s+(?:all\\s+)?(?:${PEOPLE}|you)\\s+(?<that>${V})\\b`,
  'i',
);
/** "You do not need to evacuate" and "move if you want" name an action and take it back. */
const NOT_NEEDED = new RegExp(
  `\\b(?:no (?:need|reason|requirement|order)(?: for \\w+(?: \\w+)?)? to|(?:do|does|did)(?: not|n't) (?:need|have) to|need(?: not|n't)(?: to)?|not (?:necessary|required|needed|compulsory|mandatory|obliged)(?: for \\w+(?: \\w+)?)? to|(?:has|have) not been (?:asked|told|ordered|advised) to)\\s+(?:${V})\\b|\\bif you (?:want|wish|like|prefer|feel like)\\b`,
  'i',
);
/** What somebody was told yesterday is a report, not advice. */
const REPORTED =
  /\b(?:was|were|had been)\s+(?:\w+\s+)?(?:advised|urged|asked|requested|told|instructed|ordered|warned|encouraged|recommended)\b/i;
const TRAVEL =
  /\btravel (?:should|is) (?:be )?(?:restricted|limited|avoided|not recommended|discouraged)|\b(?:activit(?:y|ies)|movement|travel|fishing|swimming|boating|sailing|navigation|entry|access)\b[^.]{0,40}?\b(?:is|are) (?:not (?:advised|recommended|allowed|permitted)|prohibited|suspended|banned|forbidden)/i;
/** "Travel could be difficult" describes; "Travel only if you must" instructs. */
const NOUN =
  /^(?:travel|light|cover|drive|cross|shelter|limit|park|cook|plan|delay|move|wind|slow|store|board|clear|open|head|fish|surf|store)\w*\s+(?:(?:and|or)\s+\w+\s+)?(?:could|may|might|will|would|is|are|was|were|has|have|can|conditions?|impacts?|times?|delays?|disruptions?|problems?|advisor(?:y|ies)|warnings?|moving|to moderate)\b|^(?:open|clear|light|cold|calm)\s+(?:sea|seas|ocean|water|waters|sky|skies|weather|conditions?|spells?|nights?|winds?|rain|snow|showers?)\s+(?!from\b)(?:\w+\s+)?(?:is|are|will|may|could|likely|expected|tonight|today|tomorrow|over|with|in)\b|^(?:clear|light|calm)\s+(?:sky|skies|weather|winds?|seas?)\b/i;
/** Advice that sounds like an instruction and leaves the reader no wiser. */
const VAGUE = [
  /^\W*(?:please\s+|kindly\s+)?(?:take|adopt|exercise|use|observe)\s+(?:\w+\s+){0,4}(?:precautions?|actions?|measures?|steps?|care|caution|common sense|heed)\b/i,
  /\b(?:stay|keep|remain|be)\s+(?:\w+self\s+|yourselves\s+)?(?:very\s+|extra\s+)?(?:tuned|informed|alert|updated|vigilant|aware|safe|calm|up[- ]to[- ]date|cautious|careful|prepared|ready|abreast|in touch|connected|watchful|on (?:the )?(?:alert|lookout)|listening|monitoring|an eye|advised|mindful|weather aware)\b/i,
  /\b(?:follow|obey|heed|observe|comply with|refer to|see|visit|read|listen|monitor|check(?! on)|contact|call|dial|consult|report)\b/i,
  /\b(?:have|get|keep) (?:a |multiple |more than one |several )?(?:way|ways|access|the latest|more|further|information|updates?)\b/i,
  /\b(?:should|must|to|and|or) (?:take|exercise|use|adopt) (?:\w+\s+){0,3}(?:precautions?|actions?|measures?|steps?|care|caution)\b/i,
  /\bconsider the\b|\bgo to (?:the )?(?:https?:|www\.|\w+\.(?:gov|org|com|int|net|in)\b|(?:[\w-]+ ){0,3}(?:website|web ?site|site|app|page|portal|homepage)\b)/i,
];

const COMMON = new Set(
  'the of and to in is for are at be on or with this that will from by as it if not do you your an a has have may can should until over'.split(
    ' ',
  ),
);
/** Feeds label Dutch or Papiamento as English. Judging such text with English rules would accuse it falsely, so the tool must notice first. */
export function looksEnglish(text: string): boolean {
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  if (words.length < 30) return true;
  return words.filter((w) => COMMON.has(w)).length / words.length >= 0.05;
}

interface Piece {
  text: string;
  at: number;
}

/** Clauses with their position, split at sentence marks, bullets and line breaks that start a new item. */
function clauses(text: string): Piece[] {
  const flat = text.replace(/\n(?=[a-z(])/g, ' ');
  const out: Piece[] = [];
  for (const m of flat.matchAll(/[^.!?;:\n।|•*●▪–—]+(?:\.(?=\d)[^.!?;:\n।|•*●▪–—]+)*/g)) {
    const lead = m[0].match(/^[\s\d)(\-"'“”‘’,>#]+/)?.[0].length ?? 0;
    const clause = m[0].slice(lead).trimEnd();
    if (clause.length > 2) out.push({ text: clause, at: m.index + lead });
  }
  return out;
}

/** "Stay indoors, and do not drive" holds two actions. The look-behind only keeps long runs of spaces fast. */
const EN_SPLIT =
  /,\s+(?:and\s+|or\s+|then\s+|but\s+)?|(?<!\s)\s+(?:and|or|but|then)\s+(?=(?:do not|don't|never|avoid|stay|move|keep|seek|leave|turn|close|secure|take|go|bring|use|wear|drink|remain|slow|drive|unplug|evacuate|follow|listen|monitor|call|contact|check|see|report|visit|watch|tune)\b)/i;

function splitClause(clause: Piece): Piece[] {
  const pieces: Piece[] = [];
  let rest = clause.text;
  let at = clause.at;
  for (let m = EN_SPLIT.exec(rest); m; m = EN_SPLIT.exec(rest)) {
    pieces.push({ text: rest.slice(0, m.index), at });
    at += m.index + m[0].length;
    rest = rest.slice(m.index + m[0].length);
  }
  pieces.push({ text: rest, at });
  return pieces;
}

const isVague = (text: string): boolean => VAGUE.some((pattern) => pattern.test(text));
/** "Have", "get" and "go" say little by themselves, so what follows them counts too. */
const WEAK_START = new RegExp(
  `^(?:${LEAD}[\\s,]+)*(?:have|get|keep|use|plan|consider|allow|stay|remain|go|turn|open|hold|be)\\b`,
  'i',
);
/** An order is vague by what it starts with. "Do not go near the river to see the flood" is not about seeing. */
const isVagueOrder = (text: string): boolean =>
  WEAK_START.test(text) ? isVague(text) : (VAGUE[0] as RegExp).test(text);
const SOUNDS_LIKE_ADVICE =
  /^(?:please|kindly|be|take|stay|keep|follow|listen|monitor|check|visit|call|contact|exercise|use)\b/i;
const TELLS_SOMEONE = /\b(?:should|must|advised|urged|requested|asked)\b/i;

/** The same length as before, so that positions stay true: curly quotes made plain, and signs that end a clause. */
const plainSigns = (text: string): string =>
  text
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/(?<![\p{L}\p{N}])['"](?=\p{L})|…/gu, ';')
    .replace(/\p{Extended_Pictographic}/gu, (sign) => ';'.repeat(sign.length));

/** The order inside "residents are advised to ...", up to the next order. */
function toldIn(clause: string): string | undefined {
  if (REPORTED.test(clause)) return undefined;
  const told = TOLD.exec(clause) ?? TOLD_BRIEFLY.exec(clause);
  const verb = told?.groups?.verb ?? told?.groups?.that;
  if (told && verb) {
    const from = told.index + told[0].length - verb.length;
    return splitClause({ text: clause.slice(from), at: 0 })[0]?.text;
  }
  return TRAVEL.exec(clause)?.[0];
}

export function actionsEnglish(text: string): Found[] {
  const out: Found[] = [];
  for (const clause of clauses(plainSigns(text))) {
    const mark = (kind: Found['kind'], piece: Piece) => {
      const to = piece.at + piece.text.length;
      out.push({ kind, from: piece.at, to, text: text.slice(piece.at, to) });
    };
    const pieces = splitClause(clause);
    const orders = pieces.filter(
      (p) =>
        IMPERATIVE.test(p.text) && !NOUN.test(p.text) && !NOT_NEEDED.test(p.text) && !isVagueOrder(p.text),
    );
    for (const piece of orders) mark('action', piece);
    if (orders.length) continue;
    if (NOT_NEEDED.test(clause.text)) {
      mark('unneeded', clause);
      continue;
    }
    const told = toldIn(clause.text);
    if (told && !isVagueOrder(told)) mark('action', clause);
    else if (
      isVague(clause.text) &&
      (IMPERATIVE.test(clause.text) ||
        SOUNDS_LIKE_ADVICE.test(clause.text) ||
        TELLS_SOMEONE.test(clause.text))
    )
      mark('general', clause);
  }
  return out;
}
