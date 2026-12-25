// Counts ties.csv by newsroom: node study/newsroom-words/count.mjs   writes RESULTS.json
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
const [head, ...lines] = readFileSync(join(here, 'ties.csv'), 'utf8').trim().split('\n').map((l) => l.split(','));
const rows = lines.map((l) => Object.fromEntries(l.map((v, i) => [head[i], v])));
const LEVELS = ['warning', 'watch', 'advisory'];
const SERVICE = { warning: 'aviso', watch: 'vigilancia', advisory: 'advertencia' };
const uniq = (list) => [...new Set(list)].sort();
const tally = (list) => Object.fromEntries(Object.entries(Object.groupBy(list, (x) => x)).map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)));

function count(some) {
  const rooms = Object.entries(Object.groupBy(some, (r) => r.newsroom)).map(([name, own]) => {
    const words = Object.fromEntries(LEVELS.map((level) => [level, uniq(own.filter((r) => r.level === level).map((r) => r.word))]));
    const all = uniq(own.map((r) => r.word));
    return { name, words, twice: all.filter((w) => LEVELS.filter((l) => words[l].includes(w)).length > 1), service: LEVELS.every((l) => words[l].every((w) => w === SERVICE[l])) };
  });
  const by = (level) => rooms.filter((r) => r.words[level].length);
  return {
    newsrooms: rooms.length,
    levels: Object.fromEntries(
      LEVELS.map((level) => [level, { newsrooms: by(level).length, words: tally(by(level).flatMap((r) => r.words[level])), more_than_one_word: by(level).filter((r) => r.words[level].length > 1).length }]),
    ),
    only_the_words_of_the_service: rooms.filter((r) => r.service).length,
    one_word_for_two_levels: rooms.filter((r) => r.twice.length).length,
    one_word_for_all_three: rooms.filter((r) => r.twice.some((w) => LEVELS.every((l) => r.words[l].includes(w)))).length,
  };
}
const pages = Object.entries(Object.groupBy(rows, (r) => `${r.newsroom} ${r.page}`));
const size = tally(pages.map(([k]) => k.split(' ')[0]));
const [first, second] = Object.keys(size);
const since = (year) => count(rows.filter((r) => r.year && r.year >= year));
const out = {
  pages: pages.length,
  ties: rows.length,
  tied_by: tally(rows.map((r) => r['tied by'])),
  years: [rows.map((r) => r.year).filter(Boolean).sort()[0], rows.map((r) => r.year).filter(Boolean).sort().at(-1)],
  pages_by_newsroom: size,
  ...count(rows),
  pages_that_tie_a_warning: tally(rows.filter((r) => r.level === 'warning').map((r) => r.word)),
  one_word_for_two_levels_on_one_page: pages.filter(([, rs]) => uniq(rs.map((r) => r.word)).some((w) => uniq(rs.filter((r) => r.word === w).map((r) => r.level)).length > 1)).length,
  without_the_two_with_most_pages: count(rows.filter((r) => ![first, second].includes(r.newsroom))),
  only_pages_since_2024: since('2024'),
};
writeFileSync(join(here, 'RESULTS.json'), `${JSON.stringify(out, undefined, 1)}\n`);
console.log(JSON.stringify(out, undefined, 1));
