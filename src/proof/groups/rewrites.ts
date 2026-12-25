/** Did the rewrite keep it? Official pairs that should agree, and rewrites with one planted change. */
import { compareRewrite } from '../../core/index.ts';
import { aiRun } from '../ai-rewrites.ts';
import { handRun } from '../handwritten.ts';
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

const AI = (where: string): Source => ({
  title: 'Our own study: 480 replies of six AI models to 40 US alerts, read by AI models of three makers',
  where,
  url: `${REPO}/study/rewrites/REPORT.md`,
  own: 'reading',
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
/** How many are marked today, and how many were on the first run, before the rules were mended with other texts. A test compares today's with a run. */
export const BY_HAND = {
  en: { of: 40, slips: 34, right: 2, first: { slips: 34, right: 2 } },
  es: { of: 20, slips: 19, right: 0, first: { slips: 19, right: 1 } },
};
const HAND = (where: string): Source => ({
  title: 'Our own rewrites of US alerts, written by hand by the AI model that wrote the rules',
  where,
  url: `${REPO}/data/rewrite/hand-written.json`,
  own: 'sentences',
});
/** Two rows for one language: the slips that are found, and the right rewrites that are marked all the same. */
const byHand = (language: 'en' | 'es', missed: string, wrongly?: string): Check[] => {
  const { of, first } = BY_HAND[language];
  const name = language === 'en' ? 'English' : 'Spanish';
  const id = language === 'en' ? '' : `-${language}`;
  return [
    {
      id: `rewrite-hand-slips${id}`,
      claim: `Rewrites written by hand in ${name}, each with one slip. How many slips are marked?`,
      source: HAND(
        `${of} alerts drawn by seed, committed before the rules had seen them. The first run marked ${first.slips}; ${range(first.slips, of)}. Rules have been mended since, with other texts`,
      ),
      expected: of,
      unit: `of ${of}`,
      knownDifference: missed,
      run: async () => (await handRun(usAlerts, 4, language)).filter((c) => c.result === 'marked').length,
    },
    {
      id: `rewrite-hand-right${id}`,
      claim: `The same ${name} rewrites without the slip. How many are marked all the same?`,
      source: HAND(
        `The same ${of}, with nothing wrong in them. The first run marked ${first.right}; ${range(first.right, of)}`,
      ),
      expected: 0,
      unit: `of ${of}`,
      ...(wrongly ? { knownDifference: wrongly } : {}),
      run: async () => (await handRun(usAlerts, 4, language)).filter((c) => c.marked.length).length,
    },
  ];
};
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
    'The rewrite page compares an official alert with a shortened or translated one. Five tests. Two texts by the same office about the same alert should agree. Official templates in two languages should agree. And a change that a program plants should be found, while a rewrite without one should stay unmarked. The planted rewrites are plain and all built alike, so four rows use rewrites written by hand, in many styles, before the rules had seen them: two rows for English, two for Spanish. The last two rows use what six AI models really wrote.',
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
    ...byHand(
      'en',
      'Six. One became a question. The other five: a wrong day that stands in the sentence before the hours; "through Thursday night" for Thursday morning, because the alert speaks of rain until Thursday evening; a storm warning that became a gale warning, which is another danger with the same level; a closed alert said to be in effect; and advice turned into its opposite.',
      'Two. Both use true names that the official text does not give: "Iowa", "Martha’s Vineyard" and "Cape Cod".',
    ),
    ...byHand(
      'es',
      'One. A wrong county. Places that the alert does not give are not looked for in Spanish.',
    ),
    {
      id: 'rewrite-ai-right',
      claim:
        'Short versions and Spanish translations by six AI models in which the readers found nothing wrong. How many are marked all the same?',
      source: AI(
        '463 of the 480. The first run, before anybody had seen a reply, marked 113. The rules were mended with one half and then marked 40 of the 229 in the other half. Since then they were mended with those too, so today’s number is no test',
      ),
      expected: 0,
      unit: 'of 463',
      knownDifference:
        'Four. "A warning for small boats" for a Small Craft Advisory; a watch that is said to have expired, which was true on the day of writing; an end that was turned into the local time of Pohnpei; and the hours of a second alert in the same text.',
      run: async () => (await aiRun()).filter((c) => !c.wrong && c.marks.length).length,
    },
    {
      id: 'rewrite-ai-wrong',
      claim: 'The 17 in which they found a wrong time or number. How many are marked?',
      source: AI(
        'The first run marked 8. In the half with which the rules had not been mended it was 5 of 11. Seventeen are few',
      ),
      expected: 17,
      unit: 'of 17',
      knownDifference:
        'Eleven are overlooked. Four say "today" for the day on which the model was asked. Two give the end of another danger in the same text. Two write "below normal" for "below low water datum". "60 mph" for 60 knots became a question, because the text also has 50 knots, and that is about 60 mph. In Spanish, a steady wind was given as gusts, and one heading gave two alerts one end.',
      run: async () => (await aiRun()).filter((c) => c.wrong && c.marks.length).length,
    },
  ],
};
