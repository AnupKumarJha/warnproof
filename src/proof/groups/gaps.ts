/** Blanks: the official templates have slots, and the check must find each one without inventing any. */
import sealed from '../../../data/labels/sealed-71.json';
import { findGaps, type GapKind } from '../../core/index.ts';
import type { Check, Group } from '../harness.ts';
import { FCC, LABELS, LANGUAGES, TEMPLATES, template } from '../material.ts';

const kindsIn = (text: string, tag: string): string =>
  [...new Set(findGaps(text, tag).map((g) => g.kind))].sort().join(' ');

/** How the blanks of one translated text differ from those of the English one. */
const against = (tag: string, name: string): string => {
  const ours = kindsIn(template(tag, name), tag).split(' ');
  const english = kindsIn(template('en', name), 'en').split(' ');
  const say = (word: string, kinds: string[]) => (kinds.length ? [`${word} ${kinds.join(' and ')}`] : []);
  return [
    ...say(
      'extra',
      ours.filter((k) => !english.includes(k)),
    ),
    ...say(
      'missing',
      english.filter((k) => !ours.includes(k)),
    ),
  ].join(', ');
};

/** Ways in which templates write a blank, each put in place of the four slots of one official text. */
const SHAPES = ['{#var#}', '{{place}}', '<place>', '%PLACE%', '#place#', 'TBC', '........', '____', 'XXXX'];
const inShape = (shape: string): number =>
  findGaps(template('en', 'Flash Flood Warning').replace(/\[[A-Z ]+\]/g, shape), 'en').length;

const slot = (
  id: string,
  claim: string,
  tag: string,
  language: string,
  name: string,
  differs: string,
): Check => ({
  id,
  claim,
  source: FCC(`${name}, ${language} against English`),
  expected: differs,
  run: () => against(tag, name),
});

/** Every text whose kinds of blank differ from those of the English text of the same template. */
export const unlikeEnglish = (): string[] =>
  LANGUAGES.filter((l) => l.tag !== 'en').flatMap((l) =>
    TEMPLATES.filter(
      (name) => kindsIn(template(l.tag, name), l.tag) !== kindsIn(template('en', name), 'en'),
    ).map((name) => `${l.tag} ${name}`),
  );

const counted = (): string => {
  const count: Partial<Record<GapKind, number>> = {};
  for (const l of LANGUAGES)
    for (const text of l.texts)
      for (const gap of findGaps(text, l.tag)) count[gap.kind] = (count[gap.kind] ?? 0) + 1;
  return (['place', 'link', 'sender', 'time'] as const).map((k) => `${k} ${count[k] ?? 0}`).join(', ');
};

export const blanks: Group = {
  id: 'blanks',
  title: 'It finds blanks',
  about:
    'A warning sent with an empty slot names no place or no time. The US regulator publishes templates with slots in fifteen languages, which makes a test with a known answer. A few of those texts differ from the English ones.',
  checks: [
    {
      id: 'gap-all',
      claim: 'Every blank in the 270 official texts is found, by kind.',
      source: FCC('All 18 templates in 15 languages, slots counted by a separate Python script'),
      expected: 'place 278, link 270, sender 267, time 226',
      run: counted,
    },
    slot(
      'gap-ar-911',
      'The Arabic 911 text has a blank for the time, which the English lacks.',
      'ar',
      'Arabic',
      '911 Outage Alert',
      'extra time',
    ),
    slot('gap-tl-911', 'So has the Tagalog one.', 'tl', 'Tagalog', '911 Outage Alert', 'extra time'),
    slot(
      'gap-de-haz',
      'The German chemical warning has no blank for the time or the place.',
      'de',
      'German',
      'Hazardous Materials Warning',
      'missing place and time',
    ),
    slot(
      'gap-ru-haz',
      'The Russian one has no blank for the time.',
      'ru',
      'Russian',
      'Hazardous Materials Warning',
      'missing time',
    ),
    slot(
      'gap-ko-fire',
      'The Korean fire warning has no blank for the sender.',
      'ko',
      'Korean',
      'Fire Warning',
      'missing sender',
    ),
    slot(
      'gap-ko-storm',
      'Nor has the Korean severe thunderstorm warning.',
      'ko',
      'Korean',
      'Severe Thunderstorm Warning',
      'missing sender',
    ),
    slot('gap-it-test', 'Nor has the Italian test alert.', 'it', 'Italian', 'Test Alert', 'missing sender'),
    {
      id: 'gap-only',
      claim: 'Of 252 translated texts, exactly seven differ from the English in their blanks.',
      source: FCC('18 templates in 14 languages against the English'),
      expected: 7,
      unit: 'texts',
      run: () => unlikeEnglish().length,
    },
    {
      id: 'gap-shapes',
      claim: `The four blanks of the official flash flood text are found in nine other shapes: ${SHAPES.join(' ')}`,
      source: FCC(
        'Flash Flood Warning, English: "[SENDING AGENCY]", "[LOCATION]", "[TIME]" and "[URL]", rewritten by us',
      ),
      expected: SHAPES.map(() => 4).join(' '),
      unit: 'blanks',
      run: () => SHAPES.map(inShape).join(' '),
    },
    {
      id: 'gap-quiet',
      claim: 'No blank is reported in 71 real US weather warnings that have none.',
      source: LABELS('data/labels/sealed-71.json, texts of the US National Weather Service'),
      expected: 0,
      unit: 'blanks reported',
      run: () =>
        sealed
          .flatMap((a) => [a.headline, a.description, a.instruction])
          .reduce((n, text) => n + findGaps(text ?? '', 'en').length, 0),
    },
  ],
};
