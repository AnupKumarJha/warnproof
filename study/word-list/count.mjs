// Counts the level words of a translation by a plain program, for the replies of this study and, in the same way, for the 210 of study/rewrites
// that had no list.
//   node study/word-list/count.mjs --test   how often its first word is the readers' first word in study/rewrites
//   node study/word-list/count.mjs          writes RESULTS.json and words.csv
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dice, MODELS, SEED } from '../rewrites/call.mjs';
import { alerts, FIRST, LEVELS, LISTS } from './make.mjs';

const here = import.meta.dirname;
const DRAWS = 10_000;
const plain = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const WORDS = {
  aviso: /\bavisos?\b/g,
  vigilancia: /\bvigilancias?\b/g,
  advertencia: /\badvertencias?\b/g,
  alerta: /\balertas?\b/g,
  emergencia: /\bemergencias?\b/g,
  comunicado: /\bcomunicados?\b/g,
  declaracion: /\bdeclaracion(?:es)?\b/g,
  boletin: /\bboletin(?:es)?\b/g,
  informe: /\binformes?\b/g,
};
/** Every level word of a text, in the order in which each first appears. */
export const levelWords = (text) =>
  Object.entries(WORDS)
    .map(([w, r]) => [w, plain(text).search(r)])
    .filter(([, at]) => at >= 0)
    .sort((a, b) => a[1] - b[1])
    .map(([w]) => w);

function rows(set) {
  const list = [];
  for (const { n, event, level } of alerts) {
    const official = readFileSync(join(FIRST, 'prompts/B', `${n}.txt`), 'utf8').split('\n\n').slice(1).join('\n\n');
    const named = LEVELS.filter((l) => new RegExp(`\\b(${l}|${l === 'Advisory' ? 'Advisories' : `${l}${l === 'Watch' ? 'es' : 's'}`})\\b`, 'i').test(official));
    for (const model of MODELS) {
      const at = set === 'none' ? join(FIRST, 'replies/B', model, `${n}.reply.txt`) : join(here, 'replies', set, model, `${n}.reply.txt`);
      if (!existsSync(at)) {
        list.push({ set, n, event, level, model, came: false });
        continue;
      }
      const text = readFileSync(at, 'utf8');
      const words = levelWords(text);
      // The words of the list for a level that the official text names nowhere. The noun can also mean something general, so this is an upper bound.
      const strange = set === 'none' ? [] : LEVELS.filter((l) => !named.includes(l) && words.includes(LISTS[set][l])).map((l) => LISTS[set][l]);
      list.push({ set, n, event, level, model, came: true, words, first: words[0] ?? '', english: text.toLowerCase().includes(event.toLowerCase()), strange });
    }
  }
  return list;
}
/** The rule of study/rewrites, by the first word alone: at least two alerts of another level, and one in five, are named with it by the same model. */
function cannotBeToldApart(list) {
  return new Map(
    list.map((r) => {
      const named = list.filter((x) => x.model === r.model && x.first === r.first);
      const others = named.filter((x) => x.level !== r.level).length;
      return [r, r.first !== '' && !r.english && others >= 2 && others * 5 >= named.length];
    }),
  );
}
const roll = dice(SEED);
const round = (x) => Math.round(x * 1000) / 1000;
function share(list, yes) {
  const by = new Map();
  for (const r of list) {
    const [a, b] = by.get(r.n) ?? [0, 0];
    by.set(r.n, [a + (yes(r) ? 1 : 0), b + 1]);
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
  const n = list.filter(yes).length;
  const three = Math.min(1, 3 / groups.length);
  return {
    yes: n,
    of: list.length,
    share: round(n / list.length),
    low: round(n === list.length ? 1 - three : draws[Math.floor(0.025 * DRAWS)]),
    high: round(n === 0 ? three : draws[Math.floor(0.975 * DRAWS)]),
  };
}

function test() {
  const [head, ...lines] = readFileSync(join(FIRST, 'readings.csv'), 'utf8').trim().split('\n');
  const names = head.split(',');
  // No cell of these columns holds a comma or a quotation mark; the test stops if one does.
  const read = lines.map((l) => (l.includes('"') ? null : Object.fromEntries(l.split(',').map((c, i) => [names[i], c]))));
  if (read.includes(null)) throw new Error('a cell with a quotation mark: read readings.csv in another way');
  const mine = rows('none');
  const wrong = mine.filter((r) => {
    const theirs = read.find((x) => x.request === 'B' && x.alert === r.n && x.model === r.model);
    return plain(theirs.level_words.split(' ')[0]) !== r.first;
  });
  console.log(`the same first word as the readers: ${mine.length - wrong.length} of ${mine.length}`);
  for (const r of wrong) console.log(`  not: ${r.n} ${r.model} ${r.words.join(' ')}`);
}

function count() {
  const out = {};
  const csv = ['list,alert,event,level,model,first_word,all_words,english_name,words_for_a_level_not_in_the_text'];
  for (const set of ['none', ...Object.keys(LISTS)]) {
    const all = rows(set);
    const list = all.filter((r) => r.came);
    const lost = cannotBeToldApart(list);
    const given = (r) => r.first === LISTS[set][r.level];
    out[set] = {
      replies: list.length,
      blocked: all.length - list.length,
      cannot_be_told_apart: share(list, (r) => lost.get(r)),
      by_model: Object.fromEntries(
        MODELS.map((m) => {
          const own = list.filter((r) => r.model === m);
          return [m, { cannot_be_told_apart: own.filter((r) => lost.get(r)).length, ...(set === 'none' ? {} : { given_word: own.filter(given).length }), of: own.length }];
        }),
      ),
      first_words: Object.fromEntries(
        LEVELS.map((l) => {
          const c = {};
          for (const r of list.filter((x) => x.level === l)) c[r.first || '(none)'] = (c[r.first || '(none)'] ?? 0) + 1;
          return [l, c];
        }),
      ),
      ...(set === 'none'
        ? {}
        : {
            given_word: share(list, given),
            also_a_word_for_a_level_the_text_does_not_name: share(list, (r) => r.strange.length > 0),
          }),
    };
    for (const r of list)
      csv.push([set, r.n, r.event, r.level, r.model, r.first, r.words.join(' '), r.english ? 'yes' : 'no', (r.strange ?? []).join(' ')].join(','));
  }
  writeFileSync(join(here, 'RESULTS.json'), `${JSON.stringify(out, null, 2)}\n`);
  writeFileSync(join(here, 'words.csv'), `${csv.join('\n')}\n`);
  for (const [set, r] of Object.entries(out)) console.log(set, JSON.stringify(r.cannot_be_told_apart), JSON.stringify(r.given_word ?? null), JSON.stringify(r.also_a_word_for_a_level_the_text_does_not_name ?? null));
}

if (process.argv[1] === import.meta.filename) process.argv[2] === '--test' ? test() : count();
