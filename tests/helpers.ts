import examples from '../data/examples.json';
import fixtures from '../data/fixtures.json';

type Packed = Record<string, string | { base64: string }>;

/** The exact bytes of a file under data/fixtures or data/examples. */
export function bytesOf(name: string): Uint8Array {
  const all: Packed = { ...(fixtures as Packed), ...(examples as Packed) };
  const file = all[name];
  if (file === undefined) throw new Error(`no fixture ${name}`);
  return typeof file === 'string'
    ? new TextEncoder().encode(file)
    : new Uint8Array(Buffer.from(file.base64, 'base64'));
}

export const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);

/** A small valid CAP 1.2 file. Fields can be replaced or added inside <info>. */
export function cap(fields: Partial<Record<string, string>> = {}, info = ''): string {
  const f = {
    identifier: 'T-1',
    sender: 'office@example.org',
    sent: '2026-12-24T10:00:00+05:30',
    status: 'Test',
    msgType: 'Alert',
    scope: 'Public',
    language: 'en',
    event: 'Flood',
    expires: '2026-12-24T16:00:00+05:30',
    senderName: 'District Office Araria',
    headline: 'District Office Araria: Flood in Araria until 4 pm today. Move to higher ground now.',
    description: '',
    instruction: 'Move to higher ground now.',
    areaDesc: 'Araria district',
    ...fields,
  };
  const tag = (name: keyof typeof f) => (f[name] ? `<${name}>${f[name]}</${name}>` : '');
  return `<?xml version="1.0" encoding="UTF-8"?>
<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
${(['identifier', 'sender', 'sent', 'status', 'msgType', 'scope'] as const).map(tag).join('\n')}
<info>
${tag('language')}
<category>Met</category>
${tag('event')}
<urgency>Expected</urgency><severity>Severe</severity><certainty>Likely</certainty>
${(['expires', 'senderName', 'headline', 'description', 'instruction'] as const).map(tag).join('\n')}
<area>${tag('areaDesc')}<geocode><valueName>code</valueName><value>1</value></geocode></area>
</info>
${info}</alert>`;
}
