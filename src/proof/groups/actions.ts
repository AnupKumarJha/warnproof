/** "Does it say what to do", against labels, the official templates and the standard's own example. */
import first from '../../../data/labels/first-200.json';
import sealed from '../../../data/labels/sealed-71.json';
import sentences from '../../../data/labels/sentences.json';
import { findActions, proofread } from '../../core/index.ts';
import type { Check, Group } from '../harness.ts';
import { alertIn, australia, CAP, FCC, file, GOOGLE, LABELS, TEMPLATES, template } from '../material.ts';

type Answer = 'yes' | 'no';
interface Labelled {
  split: string;
  /** Given for the US alerts, whose words are here too. */
  language?: string;
  a: string[];
  b: string[];
  rule: string;
  ruleFirstRun?: string | null;
  headline?: string;
  description?: string;
  instruction?: string;
}

const hasAction = (text: string, language: string): boolean =>
  (findActions(text, language) ?? []).some((f) => f.kind === 'action');

/** Only alerts on which the two labellers agreed count. */
const settled = (items: Labelled[]): Labelled[] => items.filter((i) => i.a[0] === i.b[0]);
const live = (i: Labelled): Answer =>
  hasAction([i.headline, i.description, i.instruction].filter(Boolean).join('\n'), i.language ?? '')
    ? 'yes'
    : 'no';

function tally(items: Labelled[], says: (i: Labelled) => string | null | undefined) {
  const judged = settled(items);
  const found = judged.filter((i) => says(i) === 'yes');
  return {
    found: found.length,
    right: found.filter((i) => i.a[0] === 'yes').length,
    there: judged.filter((i) => i.a[0] === 'yes').length,
  };
}
const unseen = () =>
  tally(
    (first as Labelled[]).filter((i) => i.split === 'held-out'),
    (i) => i.ruleFirstRun,
  );
const locked = () => tally(sealed as Labelled[], (i) => i.rule);

/** Alerts whose words may be published here. The rest are kept as answers only. */
const published = () => ([...first, ...sealed] as Labelled[]).filter((i) => i.headline ?? i.description);
/** The answer for a short text, as the check on a warning gives it: is there a mark that says nothing to do? */
const short = (s: (typeof sentences)[number]): Answer => (hasAction(s.text, s.language) ? 'yes' : 'no');

/** Cohen's kappa for the first question over the first 200 alerts. */
function kappa(): number {
  const items = first as Labelled[];
  const share = (match: (i: Labelled) => boolean) => items.filter(match).length / items.length;
  const same = share((i) => i.a[0] === i.b[0]);
  const values = new Set(items.flatMap((i) => [i.a[0], i.b[0]]));
  const chance = [...values].reduce(
    (sum, v) => sum + share((i) => i.a[0] === v) * share((i) => i.b[0] === v),
    0,
  );
  return (same - chance) / (1 - chance);
}

const withoutAction = (): string =>
  TEMPLATES.filter((name) => !hasAction(template('en', name), 'en')).join(', ');

const fromLabels = (
  id: string,
  claim: string,
  where: string,
  expected: number,
  unit: string,
  run: () => number,
  knownDifference?: string,
): Check => ({ id, claim, source: LABELS(where), expected, unit, run, knownDifference });
/** These answers were written down when the run was made. The page shows the record, it does not run the rule again. */
const kept = (check: Check): Check => ({ ...check, stored: true });

export const actions: Group = {
  id: 'actions',
  title: 'Does it say what to do',
  about:
    'This is the one judgement in the tool, made by word lists in English and Hindi. The labels it is measured against were made by two language models, not by people, so read these numbers as agreement with those labels.',
  checks: [
    kept(
      fromLabels(
        'do-sealed-p',
        'Of 71 alerts kept sealed until the lists were frozen, it saw an action in 45, and all 45 have one.',
        'data/labels/sealed-71.json, stored answers of the sealed run',
        45,
        'right out of 45 found',
        () => locked().right,
      ),
    ),
    kept(
      fromLabels(
        'do-sealed-r',
        'It finds the action in all 46 sealed alerts that have one.',
        'data/labels/sealed-71.json, stored answers of the sealed run',
        46,
        'alerts',
        () => locked().right,
        'It misses one: "highly recommended that mariners without the proper experience seek safe harbor". The answers are stored as they were. The lists were widened on 25 December 2026, after this run, so these two scores are about the lists before that.',
      ),
    ),
    kept(
      fromLabels(
        'do-held-p',
        'On its first run over unseen alerts, all 37 actions it reported were real.',
        'data/labels/first-200.json, stored first-run answers',
        37,
        'right out of 37 found',
        () => unseen().right,
        'Two of the 37 were alerts in which the labellers saw no action. The first-run answers are stored as they were; the lists were changed afterwards.',
      ),
    ),
    kept(
      fromLabels(
        'do-held-r',
        'On that first run it found all 36 alerts that have an action.',
        'data/labels/first-200.json, stored first-run answers',
        36,
        'alerts',
        () => unseen().right,
        'It missed one of the 36. The first-run answers are stored as they were.',
      ),
    ),
    fromLabels(
      'do-same',
      'The wider lists of today give the stored answer on every labelled alert whose words are published here.',
      'data/labels, 80 of the first 200 and all 71 sealed alerts, run in your browser',
      151,
      'alerts',
      () => published().filter((i) => live(i) === i.rule).length,
    ),
    {
      id: 'do-short',
      claim:
        'It answers right on 75 short sentences that mix an order with other words, take advice back, or only report.',
      source: {
        title: 'Our own sentences, written before the lists were widened to read them',
        where: 'data/labels/sentences.json. The lists before that had 42 of the 75 right.',
        url: 'https://github.com/AnupKumarJha/warnproof/tree/main/data/labels',
        own: 'sentences',
      },
      expected: 75,
      unit: 'sentences',
      run: () => sentences.filter((s) => short(s) === s.action).length,
    },
    {
      id: 'do-kappa',
      claim: 'The two labellers agreed far more often than chance would give.',
      source: LABELS('data/labels/first-200.json, computed apart by research/label_scores.py'),
      expected: 0.909,
      tolerance: 0.0005,
      toleranceReason: 'The published figure has three decimals.',
      unit: 'Cohen’s kappa',
      run: kappa,
    },
    {
      id: 'do-fcc',
      claim: 'For each of 18 official warnings, the English and the Hindi text get the same answer.',
      source: FCC('18 templates, English and Hindi'),
      expected: 18,
      unit: 'pairs',
      run: () =>
        TEMPLATES.filter(
          (name) => hasAction(template('en', name), 'en') === hasAction(template('hi', name), 'hi'),
        ).length,
    },
    {
      id: 'do-fcc-none',
      claim: 'Three official texts hold no specific action.',
      source: { ...FCC('Read by us: these three ask the reader for nothing definite'), own: 'reading' },
      expected: 'Storm Surge Warning, Test Alert, 911 Outage Alert',
      run: withoutAction,
    },
    {
      id: 'do-a2',
      claim: '"Take cover in a substantial shelter" counts as an action.',
      source: CAP('Appendix A.2, instruction: "TAKE COVER IN A SUBSTANTIAL SHELTER"'),
      expected: true,
      run: () =>
        hasAction(alertIn(file('oasis/a2-severe-thunderstorm.cap')).infos[0]?.instruction ?? '', 'en'),
    },
    {
      id: 'do-goo',
      claim: 'Like another checker, we accept "Not Applicable" as the instruction of its test alert.',
      source: GOOGLE('GoogleProfileTest.java, testValidate_recommendations, which loads australia.cap'),
      expected: 0,
      unit: 'marks about what to do',
      knownDifference:
        'We do not. "Not Applicable" tells a reader nothing, so both language blocks are marked. That checker tests only that the field is filled.',
      run: () => proofread(australia()).marks.filter((m) => m.check === 'DO-1').length,
    },
  ],
};
