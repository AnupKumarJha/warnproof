/**
 * Pairs of texts by one office about one alert, so that a difference is theirs and not a rewriter's. Every "changed" the
 * comparison finds in them was read by us and is either a true disagreement or a fault of the rules.
 */
import { compareRewrite, type Fact } from '../core/index.ts';

export interface UsAlert {
  id: string;
  event: string;
  sent: string;
  onset?: string;
  ends?: string;
  expires?: string;
  senderName: string;
  headline: string;
  description?: string;
  instruction?: string;
  areaDesc: string;
  nwsHeadline?: string;
}

export const usAlerts = async (): Promise<UsAlert[]> =>
  (await import('../../data/rewrite/us-alerts.json')).default as UsAlert[];

const plain = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const tag = (name: string, text?: string): string => (text ? `<${name}>${plain(text)}</${name}>` : '');

/** The alert as CAP 1.2, with the end of the event in the parameter the service uses for it. */
export function toCap(a: UsAlert): string {
  const ends = a.ends
    ? `<parameter><valueName>eventEndingTime</valueName><value>${a.ends}</value></parameter>`
    : '';
  return (
    '<?xml version="1.0" encoding="UTF-8"?><alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">' +
    `<identifier>${plain(a.id)}</identifier><sender>nws</sender><sent>${a.sent}</sent><status>Actual</status>` +
    '<msgType>Alert</msgType><scope>Public</scope><info><language>en-US</language><category>Met</category>' +
    `${tag('event', a.event)}<urgency>Unknown</urgency><severity>Unknown</severity><certainty>Unknown</certainty>` +
    tag('onset', a.onset) +
    tag('expires', a.expires) +
    tag('senderName', a.senderName) +
    tag('headline', a.headline) +
    tag('description', a.description) +
    tag('instruction', a.instruction) +
    `${ends}<area>${tag('areaDesc', a.areaDesc)}</area></info></alert>`
  );
}

/**
 * words: the headline and the times in the file against the description and the instruction.
 * line: the whole alert against the capital headline the service also sends, which the comparison is not shown.
 */
export type PairKind = 'words' | 'line';

export function pairOf(a: UsAlert, kind: PairKind): [official: string, rewrite: string] | undefined {
  if (kind === 'line') return a.nwsHeadline ? [toCap(a), a.nwsHeadline] : undefined;
  const { description = '', instruction = '', ...rest } = a;
  const words = `${description}\n\n${instruction}`.trim();
  return words ? [toCap(rest), words] : undefined;
}

export interface Changed {
  alert: UsAlert;
  fact: Fact;
}

/** Every fact the comparison calls changed, over all the pairs of one kind. */
export async function changedIn(kind: PairKind): Promise<{ pairs: number; changed: Changed[] }> {
  let pairs = 0;
  const changed: Changed[] = [];
  for (const alert of await usAlerts()) {
    const pair = pairOf(alert, kind);
    if (!pair) continue;
    pairs++;
    for (const fact of compareRewrite(...pair, { language: 'en' }).facts)
      if (fact.outcome === 'changed') changed.push({ alert, fact });
  }
  return { pairs, changed };
}
