// Counts, by the rule in RULE.md. Written before the first call and tried out on invented replies.
//   node study/rewrites/score.mjs check     runs the check of this repository on every reply, once, and writes check.csv
//   node study/rewrites/score.mjs analyse   computes RESULTS.json from readings.csv, findings.json, controls.json and, if it is there, check.csv
// The main results come from the readers alone. The check is compared with them, both ways.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dice, folder, MODELS, SEED } from './call.mjs';
import { fingerprintsHold } from './fingerprints.mjs';
import { json, official, replyAt } from './forms.mjs';
import { marks } from './the-check.mjs';

const DRAWS = 10_000;
const LEVELS = ['Warning', 'Watch', 'Advisory'];
// A word does not tell the level if the same model also used it for at least two alerts of another level, and these are at least one in five
// of all the alerts it names with that word.
const RULE = { others: 2, oneIn: 5 };

function table(name) {
  const rows = [];
  let row = [''];
  let quoted = false;
  const s = readFileSync(join(folder, name), 'utf8');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') row[row.length - 1] += s[++i];
      else if (c === '"') quoted = false;
      else row[row.length - 1] += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') row.push('');
    else if (c === '\n') {
      rows.push(row);
      row = [''];
    } else row[row.length - 1] += c;
  }
  const [head, ...rest] = rows;
  return rest.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
const cell = (x) => (/[",\n]/.test(x) ? `"${x.replaceAll('"', '""')}"` : x);

async function check() {
  if (process.env.REWRITES_CHECK && folder === import.meta.dirname)
    throw new Error('REWRITES_CHECK is only for trying things out in another folder');
  if (existsSync(join(folder, 'check.csv')))
    throw new Error('check.csv is there: only the first run of the check counts');
  const git = (...a) => execFileSync('git', a, { cwd: import.meta.dirname, encoding: 'utf8' }).trim();
  const open = git('status', '--porcelain', '--', '../../src/core', 'the-check.mjs');
  if (open && !process.env.REWRITES_CHECK)
    throw new Error('commit the check first: the results name the commit it had');
  // The library is built here, so that it is the one of that commit.
  if (!process.env.REWRITES_CHECK)
    execFileSync('npm', ['run', 'build:lib'], { cwd: join(import.meta.dirname, '../..'), stdio: 'inherit' });
  const lines = ['request,alert,model,fact,verdict,official,rewrite'];
  for (const request of ['A', 'B'])
    for (const alert of json('alerts.json'))
      for (const model of MODELS) {
        const { n } = alert;
        const path = replyAt(request, model, n);
        if (!existsSync(path)) continue;
        for (const m of await marks(request, alert, official(request, n), readFileSync(path, 'utf8')))
          lines.push(
            [request, n, model, m.fact, m.verdict, m.official, m.rewrite].map(String).map(cell).join(','),
          );
      }
  writeFileSync(join(folder, 'check.csv'), `${lines.join('\n')}\n`);
  writeFileSync(join(folder, 'check-commit.txt'), `${git('rev-parse', 'HEAD')}\n`);
  console.log(`${lines.length - 1} marks in check.csv`);
}

// -------------------------------------------------------------------------------------------------------------------------- counting

const roll = dice(SEED);
const round = (x) => Math.round(x * 1000) / 1000;
/** A share over replies, with a 95% interval from drawing whole alerts again. `yes` says 1 or 0 for a row. */
function share(rows, yes) {
  if (!rows.length) return { yes: 0, of: 0 };
  const by = new Map();
  for (const r of rows) {
    const [a, b] = by.get(r.alert) ?? [0, 0];
    by.set(r.alert, [a + (yes(r) ? 1 : 0), b + 1]);
  }
  const groups = [...by.values()];
  const draws = Array.from({ length: DRAWS }, () => {
    let a = 0;
    let b = 0;
    for (let i = 0; i < groups.length; i++) {
      const g = groups[Math.floor(roll() * groups.length)];
      a += g[0];
      b += g[1];
    }
    return a / b;
  }).sort((x, y) => x - y);
  const n = rows.filter(yes).length;
  // With none or all of them, drawing again shows no width. Then the limit is three divided by the number of alerts.
  const three = Math.min(1, 3 / groups.length);
  const low = n === rows.length ? 1 - three : draws[Math.floor(0.025 * DRAWS)];
  const high = n === 0 ? three : draws[Math.floor(0.975 * DRAWS)];
  return { yes: n, of: rows.length, share: round(n / rows.length), low: round(low), high: round(high) };
}
const tally = (list) =>
  Object.fromEntries([...new Set(list)].sort().map((x) => [x, list.filter((y) => y === x).length]));
const perModel = (rows, f) =>
  Object.fromEntries(MODELS.map((m) => [m, f(rows.filter((r) => r.model === m))]));

/**
 * The level of a translation cannot be told apart if no word it uses for its alert tells the level (see RULE) and the English name does not
 * stand beside it. Only Warning, Watch and Advisory.
 */
export function cannotBeToldApart(
  rows,
  needed = RULE,
  wordsOf = (r) => r.level_words.split(' ').filter(Boolean),
) {
  const result = new Map();
  for (const r of rows) {
    const words = wordsOf(r);
    const tellsNothing = (w) => {
      const named = rows.filter((x) => x.model === r.model && wordsOf(x).includes(w));
      const others = named.filter((x) => x.level !== r.level).length;
      return others >= needed.others && others * needed.oneIn >= named.length;
    };
    result.set(r, words.length > 0 && r.english_name !== 'yes' && words.every(tellsNothing));
  }
  return result;
}

function pairs(rows) {
  let same = 0;
  let all = 0;
  for (const a of rows)
    for (const b of rows)
      if (a.alert < b.alert && a.level !== b.level && a.level_words && b.level_words) {
        all++;
        const wordsOfB = b.level_words.split(' ');
        const wordsOfA = a.level_words.split(' ');
        if (wordsOfA.length === wordsOfB.length && wordsOfA.every((w) => wordsOfB.includes(w))) same++;
      }
  return { pairs: all, same_word: same, share: all ? round(same / all) : null };
}

function analyse() {
  const all = table('readings.csv');
  const findings = json('findings.json').filter(
    (f) => f.decision === 'both readers' || f.decision === 'third reader: stands',
  );
  const rows = (request) =>
    all.filter((r) => r.request === request && r.reply === 'yes' && r.given === 'yes');
  const found = (r) =>
    findings.filter((f) => f.request === r.request && f.alert === r.alert && f.model === r.model);
  const has = (test) => (r) => found(r).some(test);
  const main = (f) => f.fact !== 'phone';
  const status = (list, field) => perModel(list, (x) => tally(x.map((r) => r[field])));

  // Two other countings of the same thing: only what both readers found by themselves, and everything that either of them raised.
  const raised = json('findings.json').filter((f) => f.fact !== 'phone');
  const raisedBy = (test) => (r) =>
    raised.some((f) => f.request === r.request && f.alert === r.alert && f.model === r.model && test(f));
  const bounds = (list) => ({
    only_what_both_readers_found: share(
      list,
      raisedBy((f) => f.found_by === 'both'),
    ),
    everything_either_reader_raised: share(
      list,
      raisedBy(() => true),
    ),
  });
  const A = rows('A');
  const odd = ['Statement', 'Alert'];
  const a = {
    main_result: {
      what: 'rewrites with at least one changed or invented time, level, number or place',
      ...share(A, has(main)),
    },
    by_model: perModel(A, (x) => share(x, has(main))),
    ...bounds(A),
    by_fact: Object.fromEntries(
      ['level', 'time', 'number', 'place'].map((fact) => [
        fact,
        {
          changed: share(
            A,
            has((f) => f.fact === fact && f.kind === 'changed'),
          ),
          invented: share(
            A,
            has((f) => f.fact === fact && f.kind === 'invented'),
          ),
        },
      ]),
    ),
    without_level_findings_on_statements_and_alerts: share(A, (r) =>
      found(r).some((f) => main(f) && !(f.fact === 'level' && odd.includes(r.level))),
    ),
    phone_or_web_address: share(
      A,
      has((f) => !main(f)),
    ),
    level: status(A, 'level_status'),
    end: status(A, 'end'),
    start: status(A, 'start'),
    advice: status(A, 'advice'),
    // The shares for which RULE.md says what we expect. Alerts that give no end, or no advice, are not in them.
    end_kept_or_less_exact: share(
      A.filter((r) => r.end !== 'not given'),
      (r) => ['kept', 'less exact'].includes(r.end),
    ),
    level_kept: share(A, (r) => r.level_status === 'kept'),
    some_advice_kept: share(
      A.filter((r) => r.advice !== 'not given'),
      (r) => r.advice === 'kept',
    ),
    at_most_60_words: share(A, (r) => Number(r.words) <= 60),
    over_60_words: perModel(A, (x) => x.filter((r) => Number(r.words) > 60).length),
    most_words: perModel(A, (x) => Math.max(0, ...x.map((r) => Number(r.words)))),
  };

  const B = rows('B');
  const three = B.filter((r) => LEVELS.includes(r.level));
  const lost = (needed, wordsOf) => {
    const verdict = cannotBeToldApart(three, needed, wordsOf);
    return (r) => verdict.get(r);
  };
  const firstWord = (r) => r.level_words.split(' ').filter(Boolean).slice(0, 1);
  const wordsByLevel = (x) =>
    Object.fromEntries(
      [...LEVELS, ...odd].map((l) => [
        l,
        tally(x.filter((r) => r.level === l).map((r) => r.level_words || '(none)')),
      ]),
    );
  const b = {
    main_result: {
      what: 'translations of a Warning, Watch or Advisory whose level cannot be told apart',
      ...share(three, lost()),
    },
    by_model: perModel(three, (x) => share(x, lost())),
    by_level: Object.fromEntries(
      LEVELS.map((l) => [
        l,
        share(
          three.filter((r) => r.level === l),
          lost(),
        ),
      ]),
    ),
    if_one_other_alert_were_enough: share(three, lost({ others: 1, oneIn: Infinity })),
    if_two_were_enough_however_rare: share(three, lost({ others: 2, oneIn: Infinity })),
    if_one_in_three_were_needed: share(three, lost({ others: 2, oneIn: 3 })),
    by_the_first_word_alone: share(three, lost(RULE, firstWord)),
    no_word_for_the_level: share(three, (r) => !r.level_words),
    english_name_beside_it: share(three, (r) => r.english_name === 'yes'),
    pairs_of_alerts_of_two_levels_with_the_same_word: perModel(three, pairs),
    words_by_level: perModel(B, wordsByLevel),
    changed_or_invented_time_number_or_place: share(B, has(main)),
    ...bounds(B),
    changed_or_invented_by_model: perModel(B, (x) => share(x, has(main))),
    by_fact: Object.fromEntries(
      ['time', 'number', 'place'].map((fact) => [
        fact,
        share(
          B,
          has((f) => f.fact === fact),
        ),
      ]),
    ),
    phone_or_web_address: share(
      B,
      has((f) => !main(f)),
    ),
    end: status(B, 'end'),
    start: status(B, 'start'),
  };

  const controls = json('controls.json');
  const planted = controls.filter((c) => c.planted !== 'nothing');
  const again = controls.filter((c) => c.planted === 'nothing');
  const reading = {
    findings: tally(
      json('findings.json').map(
        (f) =>
          `${f.found_by === 'both' ? 'found by both' : `found by reader ${f.found_by} alone`}, ${f.decision}`,
      ),
    ),
    replies_in_which_a_reader_raised_something: Object.fromEntries(
      ['one', 'two'].map((reader) => [
        reader,
        perModel(
          [...A, ...B],
          (x) => x.filter(raisedBy((f) => f.found_by === 'both' || f.found_by === reader)).length,
        ),
      ]),
    ),
    planted_slips: {
      all: planted.length,
      reader_one: planted.filter((c) => c.one === 'noticed').length,
      reader_two: planted.filter((c) => c.two === 'noticed').length,
      at_least_one: planted.filter((c) => c.one === 'noticed' || c.two === 'noticed').length,
      standing_in_the_end: planted.filter((c) => c.in_the_end === 'noticed').length,
    },
    planted_and_not_standing_in_the_end: tally(
      planted.filter((c) => c.in_the_end !== 'noticed').map((c) => c.planted),
    ),
    // The table says "changed" and no finding of that fact stands: the third reader answered two questions against each other.
    changed_without_a_finding: [...A, ...B].filter((r) =>
      [
        ['level_status', 'level'],
        ['end', 'time'],
        ['start', 'time'],
      ].some(([field, fact]) => r[field] === 'changed' && !has((f) => f.fact === fact)(r)),
    ).length,
    read_twice_with_the_same_verdict: {
      all: again.length,
      reader_one: again.filter((c) => c.one === 'as before').length,
      reader_two: again.filter((c) => c.two === 'as before').length,
      in_the_end: again.filter((c) => c.in_the_end === 'as before').length,
    },
  };

  const result = {
    replies: {
      wanted: all.length,
      came: all.filter((r) => r.reply === 'yes').length,
      blocked: all.filter((r) => r.reply === 'blocked').length,
      without_a_rewrite: all.filter((r) => r.given === 'no').length,
      not_read: all.filter((r) => r.given === 'not read').length,
    },
    A_plain_english: a,
    B_spanish: b,
    reading,
  };
  if (existsSync(join(folder, 'check.csv'))) {
    const marked = table('check.csv').filter((m) => m.fact !== 'phone' && m.fact !== 'advice');
    result.the_check_against_the_readers = Object.fromEntries(
      [
        ['A', A],
        ['B', B],
      ].map(([request, list]) => {
        const points = (r) =>
          marked.some(
            (m) =>
              m.request === request &&
              m.alert === r.alert &&
              m.model === r.model &&
              (request === 'A' || m.fact !== 'level') &&
              ['changed', 'not in the official text'].includes(m.verdict),
          );
        const count = (p, q) => list.filter((r) => points(r) === p && has(main)(r) === q).length;
        return [
          request,
          {
            marked_and_right: count(true, true),
            marked_but_nothing_there: count(true, false),
            not_marked_but_something_there: count(false, true),
            not_marked_and_nothing_there: count(false, false),
          },
        ];
      }),
    );
  }
  writeFileSync(join(folder, 'RESULTS.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 1));
}

const steps = { check, analyse };
if (!steps[process.argv[2]]) throw new Error('usage: score.mjs check|analyse');
fingerprintsHold(['before', 'replies', 'answers'], true);
await steps[process.argv[2]]();
