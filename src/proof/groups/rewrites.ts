/** Did the rewrite keep it? Official pairs that should agree, and rewrites with one planted change. */
import { compareRewrite } from '../../core/index.ts';
import type { Check, Group, Source } from '../harness.ts';
import { FCC, TEMPLATES, template } from '../material.ts';
import { changedIn, usAlerts } from '../pairs.ts';
import { interval, PLANTS, type Plant, plantedRun } from '../planted.ts';

const REPO = 'https://github.com/AnupKumarJha/warnproof/blob/main';
const READ = (where: string): Source => ({
  title: 'US National Weather Service, the 971 alerts in force on 24 December 2026',
  where: `Read by us: ${where}`,
  url: `${REPO}/data/rewrite/read-pairs.json`,
  own: 'reading',
});
const PLANTED = (where: string): Source => ({
  title: 'Our own changes, planted by a program in short rewrites of US alerts',
  where,
  url: `${REPO}/src/proof/planted.ts`,
  own: 'sentences',
});

/** The templates of the FCC with their blanks filled the same way on both sides. */
const fill = (text: string): string =>
  text
    .replaceAll('[SENDING AGENCY]', 'Example County')
    .replaceAll('[LOCATION]', 'Springfield')
    .replaceAll('[TIME]', '7:15 PM')
    .replaceAll('[URL]', 'example.gov/alert');
const templateFacts = (tag: 'es' | 'hi') =>
  TEMPLATES.map((name) =>
    compareRewrite(fill(template('en', name)), fill(template(tag, name)), { language: tag }),
  );
const notKept = (tag: 'es' | 'hi'): number =>
  templateFacts(tag).flatMap((r) => r.facts.filter((f) => f.kind !== 'level' && f.outcome !== 'kept')).length;

/** Why a planted change was not marked. Every one of them is printed by `node scripts/rewrite-check.mjs`. */
const MISSED: Partial<Record<Plant, string>> = {
  hour: 'One became a question. The planted hour is the end of the same alert in another area, so the text does contain it.',
  number:
    'Three. The planted number stands somewhere else in the same alert, with the same unit, and the rules do not know which wind or which wave a number belongs to. For one of them the old number is at least asked about.',
  place:
    'Two. "Northwest Valley" and "Cross Sound" are made of words the rules take for no name. The second left no official place in the text, so it became a question.',
  advice:
    'Two. What was left began with "Surf along" and "Park Nature Trail", and the rules read "surf" and "park" as things to do.',
};
const NAMES: Record<Plant, string> = {
  hour: 'The end was moved to another hour',
  half: 'The end was moved from a.m. to p.m. or back',
  day: 'The end was moved to the next day',
  zone: 'The end kept its hour and got another time zone',
  level: 'Warning, watch and advisory were swapped',
  number: 'One number was changed',
  place: 'One place was replaced by a place from another alert',
  advice: 'The sentence that says what to do was dropped',
  phone: 'One digit of the phone number was changed',
};
/** How many are marked today. A test compares them with a run, because the interval beside each row rests on them. */
export const MARKED: Record<Plant, number> = {
  hour: 59,
  half: 60,
  day: 60,
  zone: 60,
  level: 60,
  number: 57,
  place: 58,
  advice: 58,
  phone: 2,
};
const range = (hits: number, of: number): string =>
  `95% interval ${interval(hits, of)
    .map((share) => Math.round(share * 100))
    .join(' to ')}%`;
const planted = (kind: Plant, expected: number): Check => ({
  id: `rewrite-${kind}`,
  claim: `${NAMES[kind]}. How often is it marked?`,
  source: PLANTED(
    expected < 60
      ? `Only ${expected} of the alerts give a phone number, which is too few to say how well this works; ${range(MARKED[kind], expected)}`
      : `${expected} alerts drawn by seed, ${PLANTS[kind]}; ${range(MARKED[kind], expected)}`,
  ),
  expected,
  unit: `of ${expected}`,
  ...(MISSED[kind] ? { knownDifference: MISSED[kind] } : {}),
  run: async () =>
    (await plantedRun(usAlerts)).trials.filter((t) => t.plant === kind && t.result === 'marked').length,
});

export const rewrites: Group = {
  id: 'rewrites',
  title: 'Did the rewrite keep it?',
  about:
    'The rewrite page compares an official alert with a shortened or translated one. Three tests. Two texts by the same office about the same alert should agree. Official templates in two languages should agree. And a change that a program plants should be found, while a rewrite without one should stay unmarked. The planted rewrites are plain and all built alike. A person or an AI writes in more ways than that.',
  checks: [
    {
      id: 'rewrite-words',
      claim:
        'The headline and the times in the file, against the words of the same alert. What is called changed?',
      source: READ('12 of the 23 differences are the office disagreeing with itself'),
      expected: 12,
      unit: 'in 971 alerts',
      knownDifference:
        'Eleven are faults of ours. In eight the words speak of a second alert at the same place and never give the level of this one. In three "remain low through Thursday evening" is about the water and not about the alert.',
      run: async () => (await changedIn('words')).changed.length,
    },
    {
      id: 'rewrite-line',
      claim: 'The whole alert against the one-line headline the service also sends. What is called changed?',
      source: READ('63 of the 65 differences are real, and 51 of them are in messages that close an alert'),
      expected: 63,
      unit: 'in 938 alerts',
      knownDifference:
        'Two are faults of ours: a height that only the one-line headline gives is shown as a changed height, and it is an added one.',
      run: async () => (await changedIn('line')).changed.length,
    },
    {
      id: 'rewrite-fcc-es',
      claim:
        'Official templates in English and Spanish, filled in alike: apart from the level, nothing is marked.',
      source: FCC('18 templates, English and Spanish'),
      expected: 0,
      unit: 'marks',
      run: () => notKept('es'),
    },
    {
      id: 'rewrite-fcc-levels',
      claim: 'The Spanish words for the level come out as the FCC wrote them.',
      source: FCC('18 templates, the level words counted in the Spanish texts; three have none'),
      expected: 'advertencia 9, emergencia 4, alerta 2',
      run: () => {
        const words = templateFacts('es').flatMap((r) =>
          r.facts.filter((f) => f.kind === 'level' && f.values.word).map((f) => String(f.values.word)),
        );
        return ['advertencia', 'emergencia', 'alerta']
          .map((word) => `${word} ${words.filter((w) => w === word).length}`)
          .join(', ');
      },
    },
    {
      id: 'rewrite-fcc-hi',
      claim:
        'Official templates in English and Hindi, filled in alike: apart from the level, nothing is marked.',
      source: FCC('18 templates, English and Hindi'),
      expected: 0,
      unit: 'marks',
      run: () => notKept('hi'),
    },
    ...(Object.keys(PLANTS) as Plant[]).map((kind) => planted(kind, kind === 'phone' ? 2 : 60)),
    {
      id: 'rewrite-unchanged',
      claim: 'Short rewrites in which nothing was changed. How many are marked all the same?',
      source: PLANTED(`60 alerts drawn by seed, nothing changed; ${range(0, 60)}`),
      expected: 0,
      unit: 'of 60',
      run: async () => (await plantedRun(usAlerts)).unchanged.filter((u) => u.marked.length).length,
    },
  ],
};
