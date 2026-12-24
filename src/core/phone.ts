/**
 * How a phone network counts and cuts a message.
 *
 * SMS lengths: ETSI TS 123 038 clauses 6.1.2 and 6.2.1; parts: ETSI TS 123 040 clause 9.2.3.24.1 (153 and 67);
 * cell broadcast pages: ETSI TS 123 041 clause 2 (82 octets, 15 pages).
 */
import tables from '../../data/shift-tables.json';
import type { Broadcast, Encoding, Part, Sms, TableSms } from './types.ts';
import { normaliseLines } from './xml.ts';

const BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
/** Reached through an escape code, so each costs two. */
const EXTENSION = '\f^{}\\[~]|€';
const BASIC_SET: ReadonlySet<string> = new Set(BASIC);
const EXTENSION_SET: ReadonlySet<string> = new Set(EXTENSION);

interface Unit {
  at: number;
  cost: number;
}

/** The smallest pieces that should not be cut: a letter with its marks, a joined emoji, a flag. */
const CLUSTER = /(?:\p{RI}\p{RI})|(?:\P{M}(?:[\p{M}\u200c]|\p{EMod}|\u200d\p{ExtPict})*\u200d?)|\p{M}+/gsu;

/** The last position at or before `limit` that does not cut a character in two. */
export function clusterCut(text: string, limit: number): number {
  const code = text.charCodeAt(limit);
  const before = text.charCodeAt(limit - 1);
  return code >= 0xdc00 && code <= 0xdfff && before >= 0xd800 && before <= 0xdbff ? limit - 1 : limit;
}

function sixteenBitUnits(text: string): Unit[] {
  const out: Unit[] = [];
  for (const m of text.matchAll(CLUSTER)) out.push({ at: m.index, cost: m[0].length });
  return out;
}

/** Undefined when a character is in neither table. */
function sevenBitUnits(
  text: string,
  basic = BASIC_SET,
  extension: ReadonlySet<string> = EXTENSION_SET,
): Unit[] | undefined {
  const out: Unit[] = [];
  let at = 0;
  for (const c of text) {
    const cost = basic.has(c) ? 1 : extension.has(c) ? 2 : 0;
    if (!cost) return undefined;
    out.push({ at, cost });
    at += c.length;
  }
  return out;
}

const total = (units: readonly Unit[]): number => units.reduce((sum, u) => sum + u.cost, 0);

/** Fills parts in order. One part has room for `single`; when more are needed each holds `multi`. */
function pack(units: readonly Unit[], text: string, single: number, multi: number): Part[] {
  const all = total(units);
  if (!all) return [];
  if (all <= single) return [{ from: 0, to: text.length, used: all, room: single }];
  const parts: Part[] = [];
  let from = 0;
  let used = 0;
  const close = (to: number, filled: number) => {
    parts.push({ from, to, used: filled, room: multi });
    from = to;
  };
  for (const unit of units) {
    if (used > 0 && used + unit.cost > multi) {
      close(unit.at, used);
      used = 0;
    }
    used += unit.cost;
    // Only a cluster longer than a whole part gets here. It has to be cut, but never through one character.
    while (used > multi) {
      const cut = clusterCut(text, from + multi);
      used -= cut - from;
      close(cut, cut - from);
    }
  }
  close(text.length, used);
  return parts;
}

const codeOf = (char: string): string =>
  `U+${(char.codePointAt(0) as number).toString(16).toUpperCase().padStart(4, '0')}`;

function measure(input: string) {
  const text = normaliseLines(input);
  const sevenBit = sevenBitUnits(text);
  const encoding: Encoding = sevenBit ? 'GSM-7' : 'UCS-2';
  return { text, encoding, units: sevenBit ?? sixteenBitUnits(text) };
}

/** Counts a text message exactly: alphabet, characters, parts, and what forces the expensive alphabet. */
export function countSms(input: string): Sms {
  const { text, encoding, units } = measure(input);
  const forcing: Sms['forcing'] = [];
  let characters = 0;
  let at = 0;
  for (const char of text) {
    if (!BASIC_SET.has(char) && !EXTENSION_SET.has(char)) forcing.push({ char, at, code: codeOf(char) });
    characters++;
    at += char.length;
  }
  const [single, multi] = encoding === 'GSM-7' ? [160, 153] : [70, 67];
  return {
    text,
    encoding,
    characters,
    units: total(units),
    parts: pack(units, text, single, multi),
    forcing,
  };
}

interface NationalTable {
  id: number;
  locking: ReadonlySet<string>;
  single: ReadonlySet<string>;
}
const NATIONAL: ReadonlyMap<string, NationalTable> = new Map(
  Object.entries(tables).map(([language, t]) => [
    language,
    { id: t.id, locking: new Set(t.locking), single: new Set(t.single) },
  ]),
);

/** Characters that fit beside a header of this many octets. */
const roomBeside = (octets: number): number => 160 - Math.ceil((octets * 8) / 7);

/**
 * The same message through the national language tables of TS 23.038 Annex A, in the cheapest of the three ways the
 * standard allows. Undefined when the language has no table or a character is in none of them.
 */
export function countWithTables(input: string, language: string): TableSms | undefined {
  const table = NATIONAL.get(language.toLowerCase().split('-')[0] as string);
  if (!table) return undefined;
  const text = normaliseLines(input);
  let best: TableSms | undefined;
  for (const [locking, single] of [
    [true, false],
    [false, true],
    [true, true],
  ] as const) {
    const units = sevenBitUnits(
      text,
      locking ? table.locking : BASIC_SET,
      single ? table.single : EXTENSION_SET,
    );
    if (!units) continue;
    // One octet of header length, three per table named, five more when the message is in several parts.
    const header = 1 + (locking ? 3 : 0) + (single ? 3 : 0);
    const parts = pack(units, text, roomBeside(header), roomBeside(header + 5));
    if (!best || parts.length < best.parts.length)
      best = { language, locking, single, units: total(units), parts };
  }
  return best;
}

export function countBroadcast(input: string): Broadcast {
  const { text, encoding, units } = measure(input);
  const room = encoding === 'GSM-7' ? 93 : 41;
  const pages = pack(units, text, room, room);
  return { encoding, pages, fits: pages.length <= 15, maxPages: 15 };
}

/** Only changes that leave every word as it is. Accents are never stripped: that would change words. */
const SWAPS: ReadonlyMap<string, string> = new Map([
  ['\u2018', "'"],
  ['\u2019', "'"],
  ['\u201c', '"'],
  ['\u201d', '"'],
  ['\u2013', '-'],
  ['\u2014', '-'],
  ['\u2026', '...'],
  ['\u00a0', ' '],
  ['\u202f', ' '],
]);

export function plainSwaps(text: string): {
  text: string;
  swapped: { from: string; to: string; count: number }[];
} {
  const count = new Map<string, number>();
  const swapped = text.replace(/[\u2018\u2019\u201c\u201d\u2013\u2014\u2026\u00a0\u202f]/g, (c) => {
    count.set(c, (count.get(c) ?? 0) + 1);
    return SWAPS.get(c) as string;
  });
  return {
    text: swapped,
    swapped: [...count].map(([from, n]) => ({ from, to: SWAPS.get(from) as string, count: n })),
  };
}
