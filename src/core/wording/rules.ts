/** The rule behind each check, quoted in under twenty words, with the place it is printed. */
import type { CheckId } from '../types.ts';

export interface RuleQuote {
  /** The exact words of the source. For LANG-3, which has no rule, a plain statement. */
  text: string;
  where: string;
  /** Empty when there is no rule. */
  url: string;
}

const CAP = 'https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2-os.html';
const NIST = 'https://nvlpubs.nist.gov/nistpubs/TechnicalNotes/NIST.TN.1827.pdf';
const US = 'https://www.law.cornell.edu/cfr/text/47/10.420';
const SMS = 'https://www.etsi.org/deliver/etsi_ts/123000_123099/123038/18.00.00_60/ts_123038v180000p.pdf';
const BROADCAST =
  'https://www.etsi.org/deliver/etsi_ts/123000_123099/123041/18.08.00_60/ts_123041v180800p.pdf';
const WMO = 'https://etrp.wmo.int/pluginfile.php/18132/mod_resource/content/1/CAP_Alert_Elements.pdf';

const FIVE_PARTS: RuleQuote = {
  text: 'five mandatory CAP elements—Event Type; Area Affected; Recommended Action; Expiration Time (with time zone); and Sending Agency',
  where: 'United States, 47 CFR 10.420',
  url: US,
};

const CIRCLE: RuleQuote = {
  text: 'a [WGS 84] coordinate pair followed by a space character and a radius value in kilometers',
  where: 'CAP 1.2, section 3.2.4, circle',
  url: CAP,
};

const BY_CHECK: Record<CheckId, RuleQuote> = {
  'WHO-1': {
    text: 'the first topic states that the message should identify the source',
    where: 'NIST Technical Note 1827, page 12',
    url: NIST,
  },
  'WHAT-1': FIVE_PARTS,
  'WHERE-1': {
    text: 'it SHOULD be made as direct and actionable as possible while remaining short',
    where: 'CAP 1.2, section 3.2.2, headline',
    url: CAP,
  },
  'WHERE-2': {
    text: 'A text description of the affected area for human readers. Be as specific as possible.',
    where: 'WMO, CAP Alert Elements, page 3',
    url: WMO,
  },
  'WHERE-3': {
    text: 'A minimum of 4 coordinate pairs MUST be present',
    where: 'CAP 1.2, section 3.2.4, polygon',
    url: CAP,
  },
  'WHEN-1': {
    text: 'If this item is not provided, each recipient is free to set its own policy',
    where: 'CAP 1.2, section 3.2.2, expires',
    url: CAP,
  },
  'WHEN-2': {
    text: 'The expiry time of the information of the alert message',
    where: 'CAP 1.2, section 3.2.2, expires',
    url: CAP,
  },
  'DO-1': {
    text: 'message writers should at least provide information initially on what actions occupants should take',
    where: 'NIST Technical Note 1827, page 12',
    url: NIST,
  },
  'DO-2': {
    text: 'Preliminary results show that the optimized order for short messages is: (1) the source, (2) guidance',
    where: 'NIST Technical Note 1827, page 13',
    url: NIST,
  },
  'LANG-1': {
    text: 'Natural language identifier per [RFC 3066]',
    where: 'CAP 1.2, section 3.2.2, language. RFC 5646 has since replaced RFC 3066',
    url: CAP,
  },
  'LANG-2': {
    text: 'Each set of <info> blocks containing the same language identifier SHALL be treated as a separate sequence',
    where: 'CAP 1.2, section 3.2.2, info. A reader of one language sees only that one',
    url: CAP,
  },
  'LANG-3': {
    text: 'No rule asks for a second language. This is only a fact about the file.',
    where: '',
    url: '',
  },
  'PHONE-1': {
    text: 'the message can consist of up to 140 octets, i.e. up to 70 UCS2 characters',
    where: 'ETSI TS 123 038, clause 4, PDF page 11',
    url: SMS,
  },
  'PHONE-2': {
    text: 'Up to 15 of these pages may be concatenated',
    where: 'ETSI TS 123 041, clause 2, PDF page 11',
    url: BROADCAST,
  },
};

/** Where one check rests on more than one sentence, the reason picks the right one. */
const BY_REASON: ReadonlyMap<string, RuleQuote> = new Map([
  ['time.none', FIVE_PARTS],
  ['time.impossible', FIVE_PARTS],
  ['date.past', FIVE_PARTS],
  ['circle.form', CIRCLE],
  ['circle.earth', CIRCLE],
  [
    'do.said-none',
    { text: '“None” – No action recommended', where: 'CAP 1.2, section 3.2.2, responseType', url: CAP },
  ],
  [
    'shape.open',
    {
      text: 'the first and last pairs of coordinates MUST be the same',
      where: 'CAP 1.2, section 3.2.4, polygon',
      url: CAP,
    },
  ],
  [
    'height.feet',
    {
      text: 'The altitude measure is in feet above mean sea level per the [WGS 84] datum',
      where: 'CAP 1.2, section 3.2.4, altitude',
      url: CAP,
    },
  ],
  [
    'shape.none',
    {
      text: 'Some warning systems use this information to provide a highlighted map of the area of concern',
      where: 'WMO, CAP Alert Elements, page 3',
      url: WMO,
    },
  ],
  [
    'length.messages',
    {
      text: 'the message can consist of up to 160 characters',
      where: 'ETSI TS 123 038, clause 4, PDF page 11',
      url: SMS,
    },
  ],
  [
    'length.headline',
    {
      text: '160 characters MAY be a useful target limit for headline length',
      where: 'CAP 1.2, section 3.2.2, headline',
      url: CAP,
    },
  ],
]);

export const ruleFor = (check: CheckId, reason?: string): RuleQuote =>
  (reason && BY_REASON.get(reason)) || BY_CHECK[check];

/** Every quotation above, so that each can be looked up in its source. */
export const everyRule = (): readonly RuleQuote[] => [
  ...new Set([...Object.values(BY_CHECK), ...BY_REASON.values()]),
];
