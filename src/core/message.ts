/** From a CAP tree, or from plain text, to the words a person receives. */
import { WEB_CODE } from './gaps.ts';
import { clusterCut } from './phone.ts';
import type { Alert, Area, FileFault, Info, Mark, PhoneSource, PhoneView, Resource } from './types.ts';
import { normaliseLines, type XmlNode } from './xml.ts';

/** Longest field that is read. The longest real one we have met has 3,159 characters. */
export const FIELD_LIMIT = 20_000;

const childrenNamed = (node: XmlNode, name: string): XmlNode[] =>
  node.children.filter((c) => c.name === name);
const textOf = (node: XmlNode, name: string): string => (childrenNamed(node, name)[0]?.text ?? '').trim();
const optional = (node: XmlNode, name: string): string | undefined => textOf(node, name) || undefined;
const textsOf = (node: XmlNode, name: string): string[] =>
  childrenNamed(node, name).map((c) => c.text.trim());
const pairsOf = (node: XmlNode, name: string): [string, string][] =>
  childrenNamed(node, name).map((p) => [textOf(p, 'valueName'), textOf(p, 'value')]);

/** The words of a field as they will be judged: at most `FIELD_LIMIT` characters. */
const words = (node: XmlNode, name: string): string => {
  const text = normaliseLines(textOf(node, name));
  return text.length > FIELD_LIMIT ? text.slice(0, clusterCut(text, FIELD_LIMIT)) : text;
};

const toArea = (node: XmlNode): Area => ({
  desc: words(node, 'areaDesc'),
  polygons: textsOf(node, 'polygon'),
  circles: textsOf(node, 'circle'),
  geocodes: pairsOf(node, 'geocode'),
  altitude: optional(node, 'altitude'),
  ceiling: optional(node, 'ceiling'),
});

const toResource = (node: XmlNode): Resource => ({
  description: textOf(node, 'resourceDesc'),
  mimeType: textOf(node, 'mimeType'),
  size: optional(node, 'size'),
  uri: optional(node, 'uri'),
  derefUri: optional(node, 'derefUri'),
  digest: optional(node, 'digest'),
});

const toInfo = (node: XmlNode, index: number): Info => ({
  index,
  language: textOf(node, 'language') || 'en-US',
  languageDeclared: textOf(node, 'language') !== '',
  event: words(node, 'event'),
  responseTypes: textsOf(node, 'responseType'),
  urgency: textOf(node, 'urgency'),
  severity: textOf(node, 'severity'),
  certainty: textOf(node, 'certainty'),
  effective: optional(node, 'effective'),
  onset: optional(node, 'onset'),
  expires: optional(node, 'expires'),
  senderName: words(node, 'senderName'),
  headline: words(node, 'headline'),
  description: words(node, 'description'),
  instruction: words(node, 'instruction'),
  web: textOf(node, 'web'),
  contact: textOf(node, 'contact'),
  parameters: pairsOf(node, 'parameter'),
  areas: childrenNamed(node, 'area').map(toArea),
  categories: textsOf(node, 'category'),
  audience: optional(node, 'audience'),
  eventCodes: pairsOf(node, 'eventCode'),
  resources: childrenNamed(node, 'resource').map(toResource),
});

/** Reads whatever is there. Missing fields become empty strings, never errors. */
export function toAlert(root: XmlNode): Alert {
  return {
    identifier: textOf(root, 'identifier'),
    sender: textOf(root, 'sender'),
    sent: textOf(root, 'sent'),
    status: textOf(root, 'status'),
    msgType: textOf(root, 'msgType'),
    scope: textOf(root, 'scope'),
    references: textOf(root, 'references'),
    infos: childrenNamed(root, 'info').map(toInfo),
    source: optional(root, 'source'),
    restriction: optional(root, 'restriction'),
    addresses: optional(root, 'addresses'),
    codes: textsOf(root, 'code'),
    note: optional(root, 'note'),
    incidents: optional(root, 'incidents'),
  };
}

/** Plain text becomes one block per language, whose headline is the text. What the text cannot say stays empty. */
export function textAlert(parts: readonly { text: string; language: string }[]): Alert {
  const infos = parts.map(
    ({ text, language }, index): Info => ({
      index,
      language,
      languageDeclared: false,
      event: '',
      responseTypes: [],
      urgency: '',
      severity: '',
      certainty: '',
      senderName: '',
      headline: text,
      description: '',
      instruction: '',
      web: '',
      contact: '',
      parameters: [],
      areas: [],
    }),
  );
  return {
    identifier: '',
    sender: '',
    sent: '',
    status: '',
    msgType: '',
    scope: '',
    references: '',
    infos,
  };
}

/** Headline, description and instruction together: everything the file says to a reader. */
export const everythingSaid = (info: Info): string =>
  [info.headline, info.description, info.instruction].filter(Boolean).join('\n');

export type PhoneText = Pick<PhoneView, 'text' | 'source' | 'pieces'>;

/** US alerts carry the exact phone text as a parameter, the long one for newer phones first. */
export const PHONE_PARAMETERS = ['CMAMlongtext', 'CMAMtext'] as const;

/**
 * The words a phone is likely to show. CAP 1.2 section 3.2.2 says some displays, "for example, short messaging
 * service devices", may present only the headline. Nobody outside a country's own system knows what it really sends,
 * so the source is always named and the caller can choose another.
 */
export function phoneText(info: Info, source: PhoneSource = 'auto'): PhoneText {
  if (typeof source === 'object' && (source.info === undefined || source.info === info.index))
    return { text: normaliseLines(source.text), source: 'given', pieces: [] };
  if (source === 'auto' || typeof source === 'object')
    for (const name of PHONE_PARAMETERS) {
      const text = info.parameters.find((p) => p[0] === name && p[1])?.[1];
      if (text) return { text: normaliseLines(text), source: name, pieces: [] };
    }
  if (source === 'headline+instruction' && info.headline && info.instruction) {
    const headline = normaliseLines(info.headline);
    const text = `${headline}\n${normaliseLines(info.instruction)}`;
    return {
      text,
      source,
      pieces: [
        { field: 'headline', from: 0, to: headline.length },
        { field: 'instruction', from: headline.length + 1, to: text.length },
      ],
    };
  }
  for (const field of ['headline', 'description'] as const)
    if (info[field]) {
      const text = normaliseLines(info[field]);
      return { text, source: field, pieces: [{ field, from: 0, to: text.length }] };
    }
  return { text: normaliseLines(info.event), source: 'event', pieces: [] };
}

/** The text a mark's positions refer to. */
export function fieldText(alert: Alert, phones: readonly PhoneView[], mark: Mark): string {
  const info = alert.infos[mark.info];
  switch (mark.field) {
    case 'phone':
      return phones.find((p) => p.info === mark.info)?.text ?? '';
    case 'area':
      return info?.areas[mark.area ?? 0]?.desc ?? '';
    case 'language':
      return info?.languageDeclared ? info.language : '';
    default:
      return info?.[mark.field] ?? '';
  }
}

/** Where a mark falls in the phone text, or undefined when the phone does not show those words. */
export function markOnPhone(phone: PhoneView, mark: Mark): { from: number; to: number } | undefined {
  if (mark.info !== phone.info) return undefined;
  if (mark.field === 'phone') return { from: mark.from, to: mark.to };
  const piece = phone.pieces.find((p) => p.field === mark.field);
  if (!piece || piece.from + mark.to > piece.to) return undefined;
  return { from: piece.from + mark.from, to: piece.from + mark.to };
}

/** Things the format allows but a person should know. */
export function noticesIn(alert: Alert, root?: XmlNode): FileFault[] {
  const out: FileFault[] = [];
  const add = (code: string, path: string, line: number, message: string) =>
    out.push({ code, path, line, message });
  if (!alert.infos.length)
    add('no-message', '/alert[1]', 0, 'This alert has no message inside. Phones would show nothing.');
  // CAP 1.2 section 3.2.1 says what these fields are for, not that a file without them is refused.
  if (root && /^(?:Update|Cancel)$/.test(alert.msgType) && !alert.references)
    add(
      'no-references',
      '/alert[1]',
      0,
      `This is ${alert.msgType === 'Update' ? 'an Update' : 'a Cancel'}, and <references> does not say of which alert. Systems cannot tell what it changes.`,
    );
  if (root && alert.scope === 'Restricted' && !alert.restriction)
    add(
      'no-restriction',
      '/alert[1]',
      0,
      'The scope is Restricted, and <restriction> does not say who may see it.',
    );
  const nodes = root ? childrenNamed(root, 'info') : [];
  alert.infos.forEach((info, k) => {
    for (const field of ['headline', 'description', 'instruction'] as const) {
      const node = nodes[k] && childrenNamed(nodes[k], field)[0];
      const path = root ? `/alert[1]/info[${k + 1}]/${field}[1]` : '';
      const line = node?.line ?? 0;
      const name = root ? `The words in <${field}>` : 'The words';
      if (WEB_CODE.test(info[field]))
        add('web-code', path, line, `${name} contain web code. Phones will show it as it is.`);
      // biome-ignore lint/suspicious/noControlCharactersInRegex: finding them is the point.
      if (/[\u0000-\u0008\u000b-\u001f\u007f\ufffd]|\p{Surrogate}/u.test(info[field]))
        add('odd-characters', path, line, `${name} contain characters that no phone can show.`);
      if ((node?.text.length ?? 0) > FIELD_LIMIT)
        add(
          'too-long',
          path,
          line,
          `<${field}> is longer than ${FIELD_LIMIT.toLocaleString('en')} characters. Only the start was read.`,
        );
    }
  });
  return out;
}
