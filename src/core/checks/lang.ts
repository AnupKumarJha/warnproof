import { findActions, judgedLanguage, looksEnglish } from '../actions/index.ts';
import { numbersIn } from '../digits.ts';
import { findGaps } from '../gaps.ts';
import { checkTag, primary, scriptsOf } from '../language.ts';
import { everythingSaid } from '../message.ts';
import { millis } from '../time.ts';
import type { Alert, Info } from '../types.ts';
import { type Block, clear, doesNotApply, type Finding, found, notJudged, type Verdict } from './block.ts';

/** LANG-1: is the label a real code, and do the letters fit it? */
export function lang1({ info, said, plain }: Block): Verdict {
  if (plain) return doesNotApply;
  const code = info.language;
  const label = {
    field: 'language',
    from: 0,
    to: info.languageDeclared ? code.length : 0,
    quote: code,
  } as const;
  const problem = checkTag(code, said);
  if (problem)
    return found({
      ...label,
      weight: 'mend',
      reason: problem.problem === 'unknown-code' ? 'code.unknown' : 'code.script',
      values: { code, script: problem.found ?? '', suggest: problem.suggest ?? '' },
    });
  if (judgedLanguage(code) === 'en' && !looksEnglish(said))
    return found({ ...label, weight: 'note', reason: 'code.not-english', values: { code } });
  const { instruction } = info;
  const other = instruction.length > 20 ? checkTag(code, instruction) : undefined;
  if (other)
    return found({
      weight: 'ask',
      field: 'instruction',
      from: 0,
      to: instruction.length,
      quote: instruction.slice(0, 40),
      reason: 'instruction.script',
      values: { code, script: other.found ?? '' },
    });
  return clear;
}

const gapKinds = (text: string): string[] =>
  // Only slots such as [TIME] are compared, because holes in a sentence can be seen in English and Hindi only.
  findGaps(text, 'und').map((g) => (g.guessed ? 'other' : g.kind));

const saysWhatToDo = (info: Info): boolean =>
  (findActions(everythingSaid(info), info.language) ?? []).some((f) => f.kind === 'action');

const setsMeet = (a: string[], b: string[]): boolean | undefined =>
  a.length && b.length ? a.some((x) => b.includes(x)) : undefined;
const placesOf = (info: Info): string[] =>
  info.areas.flatMap((a) => [...a.geocodes.map((g) => g.join('=')), ...a.polygons, ...a.circles]);
const codesOf = (info: Info): string[] => (info.eventCodes ?? []).map((c) => c.join('='));
const area = (info: Info): string => info.areas.map((a) => a.desc.trim().toLowerCase()).join(';');
const script = (text: string): string | undefined => scriptsOf(text)[0]?.[0];

/**
 * Do two blocks tell the same story? Place codes, shapes and event codes can say no. A translated area name cannot:
 * it always differs, so names count only when both are in the same letters.
 */
function sameStory(a: Info, b: Info): boolean {
  if (setsMeet(codesOf(a), codesOf(b)) === false) return false;
  const places = setsMeet(placesOf(a), placesOf(b));
  if (places !== undefined) return places;
  const renamed = area(a) !== area(b) && script(area(a)) === script(area(b));
  return !(renamed && a.expires !== b.expires);
}

/** Of several warnings in one file, the one a translation most likely belongs to. */
const likeness = (a: Info, b: Info): number =>
  [
    a.expires === b.expires,
    a.onset === b.onset,
    a.severity === b.severity && a.urgency === b.urgency && a.certainty === b.certainty,
    setsMeet(placesOf(a), placesOf(b)) === true,
  ].filter(Boolean).length;

/** The earlier block in another language that this one should agree with. */
function partnerOf(alert: Alert, info: Info): Info | undefined {
  const before = alert.infos.filter(
    (i) => i.index < info.index && primary(i.language) !== primary(info.language) && sameStory(i, info),
  );
  return before.sort((x, y) => likeness(y, info) - likeness(x, info))[0];
}

/** LANG-2 for one block against its partner: same slots, same numbers, same end, both saying what to do, neither empty. */
export function lang2(alert: Alert, info: Info): Verdict {
  const first = partnerOf(alert, info);
  if (!first) {
    const others = alert.infos.some(
      (i) => i.index < info.index && primary(i.language) !== primary(info.language),
    );
    // Another language is there, and it seems to be about something else. The sheet says so.
    return others ? notJudged : doesNotApply;
  }
  const [a, b] = [everythingSaid(first), everythingSaid(info)];
  const names = { a: first.language, b: info.language };
  const findings: Finding[] = [];
  const add = (weight: Finding['weight'], reason: string, quote: string, values: Finding['values']) =>
    findings.push({ weight, with: first.index, field: 'phone', from: 0, to: 0, quote, reason, values });

  if (!a !== !b) {
    const language = a ? info.language : first.language;
    add('mend', 'block.empty', language, { language });
    return found(...findings);
  }
  const [endA, endB] = [millis(first.expires), millis(info.expires)];
  if (!Number.isNaN(endA) && !Number.isNaN(endB) && endA !== endB)
    findings.push({
      weight: 'mend',
      with: first.index,
      field: 'expires',
      from: 0,
      to: info.expires?.length ?? 0,
      quote: info.expires ?? '',
      reason: 'ends.differ',
      values: { ...names, endA: first.expires ?? '', endB: info.expires ?? '' },
    });
  const [inA, inB] = [numbersIn(a), numbersIn(b)];
  const onlyA = [...inA].filter((n) => !inB.has(n));
  const onlyB = [...inB].filter((n) => !inA.has(n));
  if (onlyA.length || onlyB.length)
    add('ask', 'numbers.differ', `${names.a}: ${onlyA.join(' ')} / ${names.b}: ${onlyB.join(' ')}`, {
      list: [...onlyA, ...onlyB].slice(0, 12).join(', '),
      ...names,
      onlyA: onlyA.slice(0, 12).join(', '),
      onlyB: onlyB.slice(0, 12).join(', '),
    });
  const [kindsA, kindsB] = [new Set(gapKinds(a)), new Set(gapKinds(b))];
  const differing = [...new Set([...kindsA, ...kindsB])]
    .filter((k) => kindsA.has(k) !== kindsB.has(k))
    .sort();
  if (differing.length)
    add('mend', 'slots.differ', differing.join(', '), { kinds: differing.join(', '), ...names });
  if (judgedLanguage(first.language) && judgedLanguage(info.language)) {
    const [does, alsoDoes] = [saysWhatToDo(first), saysWhatToDo(info)];
    if (does !== alsoDoes) {
      const language = does ? first.language : info.language;
      add('mend', 'do.one-language', language, { language });
    }
  }
  return found(...findings);
}

/** LANG-3: a fact, not a fault. Reported once, on the first block. */
export function lang3(alert: Alert): Verdict {
  const languages = new Set(alert.infos.map((i) => primary(i.language)));
  const language = alert.infos[0]?.language ?? '';
  if (languages.size !== 1) return clear;
  return found({
    weight: 'note',
    field: 'language',
    from: 0,
    to: 0,
    quote: language,
    reason: 'language.single',
    values: { language },
  });
}
