/** One badly written and one mended example for each of the fourteen checks. Written for this site, no real place. */
import { type Alert, type CheckId, type Info, type Mark, proofreadAlert } from '../../core/index.ts';

type Shown = 'phone' | 'area' | 'expires' | 'language' | 'instruction' | 'altitude';

interface Example {
  check: CheckId;
  shown: Shown;
  bad: Partial<Info>;
  good: Partial<Info>;
  /** A second language, where the check needs one. */
  second?: Partial<Info>;
}

const GOOD: Info = {
  index: 0,
  language: 'en-US',
  languageDeclared: true,
  event: 'Flood',
  responseTypes: [],
  urgency: 'Expected',
  severity: 'Severe',
  certainty: 'Likely',
  effective: '2026-07-04T15:00:00+05:30',
  expires: '2026-07-04T18:00:00+05:30',
  senderName: 'Northfield Disaster Office',
  headline: 'Northfield Disaster Office: Flood in Easton until 6 pm on 4 July. Move to higher ground now.',
  description: '',
  instruction: 'Move to higher ground now.',
  web: '',
  contact: '',
  parameters: [],
  areas: [{ desc: 'Easton, Weston', polygons: [], circles: [], geocodes: [['P', '1']] }],
};

const area = (desc: string, altitude?: string): Partial<Info> => ({
  areas: [{ desc, polygons: [], circles: [], geocodes: [['P', '1']], altitude }],
});
const says = (headline: string, more: Partial<Info> = {}): Partial<Info> => ({ headline, ...more });
const HINDI = 'नॉर्थफ़ील्ड आपदा कार्यालय: ईस्टन में 4 जुलाई शाम 6 बजे तक बाढ़। अभी ऊँची जगह पर जाएँ।';

export const EXAMPLES: Example[] = [
  {
    check: 'WHO-1',
    shown: 'phone',
    bad: says('Flood in Easton until 6 pm. Move to higher ground now.', { senderName: '' }),
    good: says('Northfield Disaster Office: Flood in Easton until 6 pm. Move to higher ground now.'),
  },
  {
    check: 'WHAT-1',
    shown: 'phone',
    bad: says('Northfield Disaster Office: Orange alert for Easton until 6 pm. Stay indoors.'),
    good: says('Northfield Disaster Office: Flood in Easton until 6 pm. Stay indoors.'),
  },
  {
    check: 'WHERE-1',
    shown: 'phone',
    bad: says('Northfield Disaster Office: Flood in [LOCATION] until 6 pm. Move to higher ground now.'),
    good: says('Northfield Disaster Office: Flood in Easton until 6 pm. Move to higher ground now.'),
  },
  {
    check: 'WHERE-2',
    shown: 'area',
    bad: {
      ...area('4 districts in the north'),
      headline: 'Northfield Disaster Office: Flood until 6 pm. Stay indoors.',
    },
    good: area('Easton, Weston, Northfield, Southfield'),
  },
  {
    check: 'WHERE-3',
    shown: 'altitude',
    bad: { ...area('Easton', '2600'), description: 'Avalanche danger above 2600 metres.' },
    good: { ...area('Easton', '8530'), description: 'Avalanche danger above 2600 metres.' },
  },
  {
    check: 'WHEN-1',
    shown: 'expires',
    bad: { expires: '2026-07-04T14:00:00+05:30' },
    good: {},
  },
  {
    check: 'WHEN-2',
    shown: 'phone',
    bad: says('Northfield Disaster Office: Flood in Easton in the next 6 hours. Move to higher ground now.'),
    good: says('Northfield Disaster Office: Flood in Easton in the next 3 hours. Move to higher ground now.'),
  },
  {
    check: 'DO-1',
    shown: 'instruction',
    bad: {
      headline: 'Northfield Disaster Office: Flood in Easton until 6 pm.',
      instruction: 'Take care and stay alert.',
    },
    good: {},
  },
  {
    check: 'DO-2',
    shown: 'phone',
    bad: says('Northfield Disaster Office: Flood in Easton until 6 pm on 4 July.'),
    good: {},
  },
  { check: 'LANG-1', shown: 'language', bad: { language: 'PN' }, good: { language: 'pa' } },
  {
    check: 'LANG-2',
    shown: 'phone',
    bad: {},
    good: {},
    second: says(HINDI.replace('शाम 6', 'शाम 8'), { language: 'hi', instruction: '' }),
  },
  { check: 'LANG-3', shown: 'language', bad: {}, good: {} },
  {
    check: 'PHONE-1',
    shown: 'phone',
    bad: says(
      'Northfield Disaster Office: Don’t walk in flood water. Easton, until 6 pm. Move to higher ground now.',
    ),
    good: says(
      "Northfield Disaster Office: Don't walk in flood water. Easton, until 6 pm. Move to higher ground now.",
    ),
  },
  {
    check: 'PHONE-2',
    shown: 'phone',
    bad: says(
      'Northfield Disaster Office: In view of the prevailing conditions and the heavy rain recorded since yesterday, a flood is now considered likely in Easton until 6 pm on 4 July, and the public is requested to move to higher ground now.',
    ),
    good: {},
  },
];

const PUNJABI = 'ਈਸਟਨ ਵਿੱਚ ਸ਼ਾਮ 6 ਵਜੇ ਤੱਕ ਹੜ੍ਹ। ਉੱਚੀ ਥਾਂ ਤੇ ਜਾਓ।';

function alertWith(change: Partial<Info>, second?: Partial<Info>): Alert {
  const first = { ...GOOD, ...change };
  // The wrong code is shown on words that are really Punjabi.
  if (/^(?:PN|pa)$/.test(first.language)) Object.assign(first, { headline: PUNJABI, instruction: PUNJABI });
  return {
    identifier: 'example',
    sender: 'example',
    sent: '2026-07-04T15:00:00+05:30',
    status: 'Exercise',
    msgType: 'Alert',
    scope: 'Public',
    references: '',
    infos: second ? [first, { ...GOOD, ...second, index: 1 }] : [first],
  };
}

function wordsOf(alert: Alert, shown: Shown, which: number): string {
  const info = alert.infos[which] as Info;
  if (shown === 'phone') return info.headline;
  if (shown === 'area') return info.areas[0]?.desc ?? '';
  if (shown === 'altitude') return `altitude ${info.areas[0]?.altitude ?? ''}`;
  return info[shown] ?? '';
}

export interface Shot {
  check: CheckId;
  shown: Shown;
  mark: Mark | undefined;
  bad: string;
  good: string;
  /** The first language, when the example is about two. */
  beside?: string;
  goodMarked: boolean;
}

/** Runs every example through the real checks, so that this page cannot say something the tool does not do. */
export function runExamples(): Shot[] {
  return EXAMPLES.map(({ check, shown, bad, good, second }) => {
    const written = alertWith(bad, second);
    const fixed = alertWith(good, second && { ...second, headline: HINDI });
    const which = second ? 1 : 0;
    const find = (a: Alert) => proofreadAlert(a).marks.find((m) => m.check === check);
    return {
      check,
      shown,
      mark: find(written),
      bad: wordsOf(written, shown, which),
      good: wordsOf(fixed, shown, which),
      ...(second ? { beside: wordsOf(written, shown, 0) } : {}),
      goodMarked: find(fixed) !== undefined,
    };
  });
}
