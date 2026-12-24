import { latinDigits } from '../digits.ts';
import { findGaps, type Gap } from '../gaps.ts';
import {
  areaIsVague,
  circleFault,
  countIn,
  feetToMetres,
  metresToFeet,
  namesPlace,
  polygonFault,
  YOUR_AREA,
} from '../place.ts';
import type { FieldName } from '../types.ts';
import {
  type Block,
  clear,
  doesNotApply,
  type Finding,
  found,
  notJudged,
  type Verdict,
  wordsOf,
} from './block.ts';

function gapFinding(text: string, field: FieldName, gap: Gap, quote: string): Finding {
  const shown = gap.shown.trim();
  const list = /^[,،]/.test(shown);
  const slot = !list && gap.to > gap.from && text.slice(gap.from, gap.to) === gap.shown;
  const before = /([\p{L}\p{M}\p{N}'-]{1,40})[^\p{L}\p{N}]*$/u.exec(
    text.slice(Math.max(0, gap.from - 60), gap.from),
  );
  const kind = list ? 'list' : gap.kind;
  return {
    weight: 'mend',
    field,
    from: gap.from,
    to: gap.to,
    quote,
    reason: `${slot ? 'slot' : 'gap'}.${kind}`,
    values: { word: before?.[1] ?? '', shown },
  };
}

/** WHERE-1: a hole in a sentence, or a slot nobody filled in. */
export function where1({ info, phone }: Block): Verdict {
  const findings: Finding[] = [];
  for (const field of ['headline', 'description', 'instruction'] as const) {
    const text = info[field];
    for (const gap of findGaps(text, info.language))
      findings.push(gapFinding(text, field, gap, text.slice(Math.max(0, gap.from - 20), gap.to + 12)));
  }
  // The words on the phone can come from somewhere else than these three fields.
  if (!phone.pieces.length)
    for (const gap of findGaps(phone.text, info.language))
      findings.push(gapFinding(phone.text, 'phone', gap, gap.shown));
  return found(...findings);
}

/** Words that appear in most area names and prove nothing when the text has them too. */
const COMMON_IN_AREAS =
  /^(?:district|districts|state|county|region|province|municipality|north|south|east|west|northern|southern|eastern|western|central|area|areas|parts|the|and)$/;

/** WHERE-2: can a person tell which place is meant, from the words and from the area field? */
export function where2(block: Block): Verdict {
  const { info, phone, plain, receipt } = block;
  if (receipt) return doesNotApply;
  const inWords = namesPlace(phone.text, info.language);
  if (plain) {
    if (inWords === undefined) return notJudged;
    if (inWords) return clear;
    return found({ weight: 'ask', field: 'phone', from: 0, to: 0, quote: '', reason: 'text.no-place' });
  }
  const vague = info.areas.map((a) => areaIsVague(a.desc, info.event));
  const areaIsBad = !info.areas.length || vague.every(Boolean);
  const lower = phone.text.toLowerCase();
  const areaWords = info.areas
    .flatMap((a) => wordsOf(a.desc))
    .filter((w) => w.length > 3 && !COMMON_IN_AREAS.test(w));
  const placed = inWords === true || (!areaIsBad && areaWords.some((w) => lower.includes(w)));

  if (areaIsBad) {
    const desc = info.areas[0]?.desc ?? '';
    return found({
      weight: placed ? 'note' : 'mend',
      field: 'area',
      area: 0,
      from: 0,
      to: desc.length,
      quote: desc,
      reason: placed ? 'area.only-in-text' : `area.${vague[0] ?? 'missing'}`,
      values: { area: desc.slice(0, 80), n: countIn(desc) },
    });
  }
  if (!placed && (inWords === false || YOUR_AREA.test(phone.text))) {
    const area = (info.areas[0]?.desc ?? '').slice(0, 60);
    return found({
      weight: 'note',
      field: 'phone',
      from: 0,
      to: 0,
      quote: area,
      reason: 'text.only-in-area',
      values: { area },
    });
  }
  return placed || inWords !== undefined ? clear : notJudged;
}

/** WHERE-3: can software put the area on a map, and is a height written in the unit CAP uses? */
export function where3({ info, said, plain }: Block): Verdict {
  if (plain) return doesNotApply;
  const findings: Finding[] = [];
  const text = latinDigits(said).replace(/(\d),(?=\d{3})/g, '$1');
  info.areas.forEach((area, k) => {
    const at = { field: 'area', area: k, from: 0, to: 0 } as const;
    const shapes = [
      ...area.polygons.map((shape) => ({ shape, fault: polygonFault(shape) })),
      ...area.circles.map((shape) => ({ shape, fault: circleFault(shape) })),
    ];
    for (const { shape, fault } of shapes) {
      if (fault)
        findings.push({
          ...at,
          weight: 'mend',
          quote: shape.slice(0, 40),
          reason: fault.reason,
          values: { value: fault.value },
        });
    }
    const height = Number(area.altitude);
    if (!height || !Number.isFinite(height)) return;
    const digits = String(height).replace(/[.+]/g, '\\$&');
    if (new RegExp(`(?<!\\d)${digits}\\s*(?:m|met(?:er|re)s?|मीटर)(?![a-z])`, 'i').test(text))
      findings.push({
        ...at,
        weight: 'mend',
        quote: String(height),
        reason: 'height.feet',
        values: { n: height, m: Math.round(feetToMetres(height)), feet: Math.round(metresToFeet(height)) },
      });
  });
  const unmapped = info.areas.every((a) => !a.polygons.length && !a.circles.length && !a.geocodes.length);
  if (info.areas.length && unmapped)
    findings.push({
      weight: 'note',
      field: 'area',
      area: 0,
      from: 0,
      to: 0,
      quote: '',
      reason: 'shape.none',
    });
  return found(...findings);
}
