/** The requests that the page and the library hand out are the ones that were tried: compared with the files that the models got. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { askForShort, askForSpanish, levelWords } from '../src/core/index.ts';

const study = join(import.meta.dirname, '../study');
const files = (folder: string) =>
  readdirSync(join(study, folder)).map((name) => readFileSync(join(study, folder, name), 'utf8'));
const alertIn = (prompt: string) => prompt.slice(prompt.indexOf('\n\n') + 2);

it('asks for a short English version in the words of study/english-line', () => {
  const prompts = files('english-line/prompts');
  expect(prompts).toHaveLength(40);
  for (const prompt of prompts) expect(askForShort(alertIn(prompt))).toBe(prompt);
});

it('asks for a Spanish translation in the words of study/word-list', () => {
  for (const [folder, list] of [
    ['service', 'aviso,vigilancia,advertencia'],
    ['swapped', 'advertencia,vigilancia,aviso'],
  ] as const) {
    const prompts = files(`word-list/prompts/${folder}`);
    expect(prompts.length).toBeGreaterThan(30);
    for (const prompt of prompts) expect(askForSpanish(alertIn(prompt), levelWords(list) ?? {})).toBe(prompt);
  }
});
