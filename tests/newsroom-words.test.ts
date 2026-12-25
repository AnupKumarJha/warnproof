/** What the page and the README say about the words of newsrooms is what study/newsroom-words counted. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { WORDS } from '../src/web/pages/rewrite-words.ts';

const { newsrooms, levels, one_word_for_two_levels } = JSON.parse(
  readFileSync(new URL('../study/newsroom-words/RESULTS.json', import.meta.url), 'utf8'),
);
const { advertencia, aviso } = levels.warning.words;

it('gives the numbers of the count on the page, in both languages', () => {
  expect(WORDS.en.spanish).toContain(
    `of ${newsrooms}, ${advertencia} write “advertencia” for a Warning and ${aviso} “aviso”, many of them both, and ${one_word_for_two_levels} use one word for two levels`,
  );
  expect(WORDS.hi.spanish).toContain(
    `${newsrooms} में से ${advertencia} Warning के लिए “advertencia” लिखते हैं और ${aviso} “aviso”`,
  );
  expect(WORDS.hi.spanish).toContain(`और ${one_word_for_two_levels} एक ही शब्द दो स्तरों के लिए`);
});

it('gives them in the README too', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
    .replaceAll('\n', ' ')
    .replace(/ +/g, ' ');
  expect(readme).toContain(
    `Of ${newsrooms} US newsrooms, ${advertencia} write “advertencia” for a Warning and ${aviso} “aviso”`,
  );
  expect(readme).toContain(`${one_word_for_two_levels} use one word for two levels`);
});
