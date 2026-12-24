/** Repairs, and the draft that comes out of them. A draft can never carry a status other than Draft. */
import { PHONE_PARAMETERS, phoneText } from './message.ts';
import { accepts, CAP12, CODES, type SimpleKind, validDate } from './structure.ts';
import type { Alert, Area, FieldName, Info } from './types.ts';
import { escapeXml, normaliseLines } from './xml.ts';

/**
 * One change to one language block. "phone" changes the words wherever the phone takes them from: the US phone text if
 * the alert has one, otherwise the headline. An empty `value` removes `expires`, `altitude` and `ceiling`.
 */
export interface Edit {
  /** Which language block, from 0. */
  info: number;
  field: FieldName | 'altitude' | 'ceiling';
  value: string;
  /** Which area, from 0, for "area", "altitude" and "ceiling". The first when absent. */
  area?: number;
}

const EMPTY_AREA: Area = { desc: '', polygons: [], circles: [], geocodes: [] };

function editArea(info: Info, edit: Edit, change: Partial<Area>): Info {
  const at = edit.area ?? 0;
  if (at !== 0 && !info.areas[at]) throw new RangeError(`Block ${edit.info} has no area ${at}.`);
  const areas = info.areas.length ? info.areas : [EMPTY_AREA];
  return { ...info, areas: areas.map((a, k) => (k === at ? { ...a, ...change } : a)) };
}

function editPhone(info: Info, value: string): Info {
  const { source } = phoneText(info);
  if (!PHONE_PARAMETERS.some((name) => name === source)) return { ...info, headline: value };
  let done = false;
  const parameters = info.parameters.map(([name, old]): [string, string] => {
    if (done || name !== source || !old) return [name, old];
    done = true;
    return [name, value];
  });
  return { ...info, parameters };
}

function editInfo(info: Info, edit: Edit): Info {
  const value = normaliseLines(edit.value);
  switch (edit.field) {
    case 'phone':
      return editPhone(info, value);
    case 'area':
      return editArea(info, edit, { desc: value });
    case 'altitude':
    case 'ceiling':
      return editArea(info, edit, { [edit.field]: value.trim() || undefined });
    case 'expires':
      return { ...info, expires: value.trim() || undefined };
    case 'language':
      return { ...info, language: value.trim() || 'en-US', languageDeclared: value.trim() !== '' };
    default:
      return { ...info, [edit.field]: value };
  }
}

/** A changed copy. The alert given in is never touched. Throws a RangeError for a block or area that is not there. */
export function applyEdits(alert: Alert, edits: readonly Edit[]): Alert {
  const infos = [...alert.infos];
  for (const edit of edits) {
    const info = infos[edit.info];
    if (!info) throw new RangeError(`This alert has no block ${edit.info}.`);
    infos[edit.info] = editInfo(info, edit);
  }
  return { ...alert, infos };
}

export const DRAFT_NOTE =
  'Draft prepared with Warnproof. Not sent. Check it and issue it from your own system.';
export const DRAFT_LINE = 'DRAFT, NOT SENT';

/** The same text as it would be read back. */
const tidy = (text: string): string => normaliseLines(text).trim();

const asDraft = (words: string): string => (/^\s*DRAFT\b/.test(words) ? words : `DRAFT ${tidy(words)}`);

/** CAP 1.2 section 3.2.1: no spaces, commas, "<" or "&" in an identifier or a sender. */
const plainName = (name: string, instead: string): string => name.replace(/[\s,<&]+/g, '-') || instead;

/** Section 3.3.2 of CAP writes UTC as -00:00. It is the same moment. */
const asUtc = (time: string | undefined): string | undefined => time?.replace(/\+00:00\s*$/, '-00:00');

class Writer {
  private readonly lines: string[] = [];
  private depth = 0;

  private line(text: string): void {
    this.lines.push('  '.repeat(this.depth) + text);
  }

  /** Writes a field that must be there, even when it is empty. Blank space at the ends is lost, as it is in reading. */
  must(name: string, value: string): void {
    this.line(`<${name}>${escapeXml(tidy(value))}</${name}>`);
  }

  /** Writes a field only when it has a value that CAP accepts. */
  maybe(name: string, value: string | undefined, kind: SimpleKind = 'string'): void {
    if (value && tidy(value) && accepts(kind, value)) this.must(name, value);
  }

  code<T extends string>(name: string, value: string, allowed: readonly T[], otherwise: T): void {
    this.must(name, allowed.find((a) => a === value) ?? otherwise);
  }

  pairs(name: string, pairs: readonly (readonly [string, string])[] = []): void {
    for (const [valueName, value] of pairs)
      this.block(name, () => {
        this.must('valueName', valueName);
        this.must('value', value);
      });
  }

  block(name: string, inside: () => void, attributes = ''): void {
    this.line(`<${name}${attributes}>`);
    this.depth++;
    inside();
    this.depth--;
    this.line(`</${name}>`);
  }

  toString(): string {
    return `${this.lines.join('\n')}\n`;
  }
}

function writeArea(w: Writer, area: Area): void {
  w.must('areaDesc', area.desc);
  // An empty shape says nothing. A wrong one stays, so that a person sees it and mends it.
  for (const polygon of area.polygons) if (polygon.trim()) w.must('polygon', polygon);
  for (const circle of area.circles) if (circle.trim()) w.must('circle', circle);
  w.pairs('geocode', area.geocodes);
  w.maybe('altitude', area.altitude, 'decimal');
  w.maybe('ceiling', area.ceiling, 'decimal');
}

function writeInfo(w: Writer, info: Info): void {
  // No language means en-US in CAP, so a tag that CAP refuses becomes "und", undetermined, and not nothing.
  const language = info.language || 'en-US';
  w.must('language', accepts('language', language) ? language : 'und');
  const categories = CODES.category.filter((c) => info.categories?.includes(c));
  for (const category of categories.length ? categories : ['Other']) w.must('category', category);
  w.must('event', info.event);
  for (const type of info.responseTypes)
    if (CODES.responseType.some((r) => r === type)) w.must('responseType', type);
  w.code('urgency', info.urgency, CODES.urgency, 'Unknown');
  w.code('severity', info.severity, CODES.severity, 'Unknown');
  w.code('certainty', info.certainty, CODES.certainty, 'Unknown');
  w.maybe('audience', info.audience);
  w.pairs('eventCode', info.eventCodes);
  for (const name of ['effective', 'onset', 'expires'] as const) w.maybe(name, asUtc(info[name]), 'date');
  w.maybe('senderName', info.senderName);
  // A headline is always written, so that a system which shows only the headline shows the word DRAFT.
  w.must('headline', asDraft(info.headline || info.event));
  w.maybe('description', info.description);
  w.maybe('instruction', info.instruction);
  w.maybe('web', info.web, 'uri');
  w.maybe('contact', info.contact);
  const onPhones = (name: string) => PHONE_PARAMETERS.some((p) => p === name);
  w.pairs(
    'parameter',
    info.parameters.map(([name, value]) => [name, onPhones(name) ? asDraft(value) : value] as const),
  );
  for (const r of info.resources ?? [])
    w.block('resource', () => {
      w.must('resourceDesc', r.description);
      w.must('mimeType', r.mimeType);
      w.maybe('size', r.size, 'integer');
      w.maybe('uri', r.uri, 'uri');
      w.maybe('derefUri', r.derefUri);
      w.maybe('digest', r.digest);
    });
  for (const area of info.areas) w.block('area', () => writeArea(w, area));
}

/**
 * A fresh CAP 1.2 file with status Draft, the word DRAFT in front of every headline and phone text, a note that it was
 * never sent, and no signature. `sent` is the time the draft was made, in CAP form, because this library reads no
 * clock; anything else is a RangeError. Values that CAP does not accept, such as an unreadable end time, are left out
 * or become "Unknown", so check the draft again before relying on it.
 */
export function draftCap(alert: Alert, at: { sent: string }): string {
  if (!validDate(at.sent)) throw new RangeError('`sent` must look like 2026-12-24T18:00:00+05:30.');
  const w = new Writer();
  const old = plainName(alert.identifier, at.sent.replace(/\D/g, ''));
  w.block(
    'alert',
    () => {
      w.must('identifier', old.startsWith('DRAFT-') ? old : `DRAFT-${old}`);
      w.must('sender', plainName(alert.sender, 'not-given'));
      w.must('sent', asUtc(at.sent) ?? at.sent);
      w.must('status', 'Draft');
      w.code('msgType', alert.msgType, CODES.msgType, 'Alert');
      w.maybe('source', alert.source);
      w.code('scope', alert.scope, CODES.scope, 'Public');
      w.maybe('restriction', alert.restriction);
      w.maybe('addresses', alert.addresses);
      for (const code of alert.codes ?? []) w.must('code', code);
      const note = alert.note ?? '';
      w.must('note', note.startsWith(DRAFT_NOTE) ? note : `${DRAFT_NOTE} ${note}`.trim());
      w.maybe('references', alert.references);
      w.maybe('incidents', alert.incidents);
      for (const info of alert.infos) w.block('info', () => writeInfo(w, info));
    },
    ` xmlns="${CAP12}"`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n${w}`;
}

/** The words for one phone, under a line that says DRAFT. Give `words` when the phone shows something else. */
export function draftText(alert: Alert, info: number, words?: string): string {
  const block = alert.infos[info];
  if (!block) throw new RangeError(`This alert has no block ${info}.`);
  return `${DRAFT_LINE}\n\n${words ?? phoneText(block).text}\n`;
}
