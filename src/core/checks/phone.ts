import { scriptsOf } from '../language.ts';
import { type Block, type Finding, found, type Verdict } from './block.ts';

/** PHONE-1: which characters turn a message in Latin letters into the expensive alphabet? */
export function phone1({ phone }: Block): Verdict {
  const { forcing } = phone.sms;
  const first = forcing[0];
  if (!first || scriptsOf(phone.text)[0]?.[0] !== 'Latin') return found();
  const chars = [...new Set(forcing.map((f) => f.char))];
  return found({
    weight: 'ask',
    field: 'phone',
    from: first.at,
    to: first.at + first.char.length,
    quote: chars.join(' '),
    reason: 'chars.forcing',
    values: {
      chars: chars.slice(0, 8).join(' '),
      codes: [...new Set(forcing.map((f) => f.code))].slice(0, 8).join(' '),
      count: forcing.length,
    },
  });
}

/** CAP 1.2 section 3.2.2: "160 characters MAY be a useful target limit for headline length." */
const HEADLINE_TARGET = 160;

/** PHONE-2: how many messages, does it fit a broadcast, and is the headline within CAP's target? */
export function phone2({ info, phone, plain }: Block): Verdict {
  const findings: Finding[] = [];
  const at = { field: 'phone', from: 0, to: 0, quote: '' } as const;
  const messages = phone.sms.parts.length;
  if (!phone.broadcast.fits)
    findings.push({
      ...at,
      weight: 'mend',
      reason: 'length.broadcast',
      values: { pages: phone.broadcast.pages.length, n: messages },
    });
  else if (messages > 1)
    findings.push({
      ...at,
      weight: messages > 2 ? 'ask' : 'note',
      reason: 'length.messages',
      values: { n: messages },
    });
  const headline = [...info.headline];
  if (!plain && headline.length > HEADLINE_TARGET)
    findings.push({
      weight: 'note',
      field: 'headline',
      from: headline.slice(0, HEADLINE_TARGET).join('').length,
      to: info.headline.length,
      quote: headline.slice(HEADLINE_TARGET, HEADLINE_TARGET + 40).join(''),
      reason: 'length.headline',
      values: { n: headline.length, target: HEADLINE_TARGET },
    });
  return found(...findings);
}
