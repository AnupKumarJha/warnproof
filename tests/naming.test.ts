/**
 * What we say about naming must be true. The page once said that it "names nobody" above a table with an agency's name
 * in its heading, and docs/LIMITS.md said the same. A source is either one of the two that stay unnamed, or the page
 * and the document say openly that it is named.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import data from '../data/snapshot.json';
import { EN, HI } from '../src/web/pages/snapshot-words.ts';

const UNNAMED: Record<string, string[]> = {
  'one-national-feed': ['One national feed', 'एक राष्ट्रीय फ़ीड'],
  'world-sample': ['A world sample', 'दुनिया भर का नमूना'],
};
const named = data.samples.map((s) => s.id).filter((id) => !(id in UNNAMED));

const DENIALS = /names? nobody|no names|names no (?:one|agency|country)|किसी का नाम नहीं/i;

/** The page and LIMITS.md, each with the name it uses for a source. */
const limits = readFileSync('docs/LIMITS.md', 'utf8');
const row = limits.split('\n').find((line) => line.startsWith('| An agency is shamed')) ?? '';
const places: [string, string, (id: string) => string][] = [
  ['the page in English', EN.whose, (id) => EN.names[id]?.[0] ?? id],
  ['the page in Hindi', HI.whose, (id) => HI.names[id]?.[0] ?? id],
  ['LIMITS.md', row, (id) => EN.names[id]?.[0] ?? id],
];

describe('what is said about naming the samples', () => {
  it('keeps the two unnamed sources unnamed', () => {
    for (const [id, words] of Object.entries(UNNAMED))
      expect([EN.names[id]?.[0], HI.names[id]?.[0]]).toEqual(words);
  });
  for (const [place, text, nameOf] of places)
    it(`is true in ${place}`, () => {
      expect(text).not.toMatch(DENIALS);
      for (const id of named) expect(text).toContain(nameOf(id));
    });
  it('is not denied anywhere else', () => {
    for (const path of ['README.md', 'docs/VALIDATION.md', 'data/SOURCES.md', 'docs/DPG.md'])
      expect(readFileSync(path, 'utf8'), path).not.toMatch(DENIALS);
    expect(JSON.stringify([EN, HI])).not.toMatch(DENIALS);
  });
});
