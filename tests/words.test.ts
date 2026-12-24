import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHECKS, checkName, explain, type Mark, notChecked } from '../src/core/index.ts';
import { WORDS } from '../src/core/wording/index.ts';
import { groups } from '../src/proof/checks.ts';
import { wordsIn } from '../src/web/i18n.ts';

const files = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
const placeholders = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort();
const PARTS = ['note', 'detail', 'why', 'repair'] as const;

describe('wording', () => {
  const reasons = Object.keys(WORDS.en) as (keyof typeof WORDS.en)[];
  it('has every reason in both languages, complete and without shouting', () => {
    expect(Object.keys(WORDS.hi).sort()).toEqual([...reasons].sort());
    for (const language of ['en', 'hi'] as const)
      for (const reason of reasons)
        for (const part of PARTS) {
          const s = WORDS[language][reason][part];
          expect(s.trim(), `${language} ${reason} ${part}`).not.toBe('');
          expect(s, `${language} ${reason} ${part}`).not.toMatch(/[!—]/);
        }
  });
  it('uses the same values in both languages', () => {
    for (const reason of reasons) {
      const all = (language: 'en' | 'hi') =>
        placeholders(PARTS.map((p) => WORDS[language][reason][p]).join(' '));
      expect(all('hi'), reason).toEqual(all('en'));
      expect(placeholders(WORDS.hi[reason].note), `${reason} note`).toEqual(
        placeholders(WORDS.en[reason].note),
      );
    }
  });
  it('writes Hindi in Devanagari', () => {
    for (const reason of reasons)
      for (const part of PARTS) expect(WORDS.hi[reason][part]).toMatch(/[\u0900-\u097f]/);
    for (const c of CHECKS) expect(checkName(c, 'hi')).toMatch(/[\u0900-\u097f]/);
  });
  it('knows every reason the checks can give, and gives none that no check uses', () => {
    const source = files('src/core/checks')
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    const place = readFileSync('src/core/place.ts', 'utf8');
    for (const m of source.matchAll(/reason: '([a-z.-]+)'|late\('([a-z.-]+)'|add\('\w+', '([a-z.-]+)'/g))
      expect(reasons).toContain(m[1] ?? m[2] ?? m[3]);
    const built =
      /^(?:gap|slot)\.(?:place|time|sender|link|other|list)$|^area\.(?:empty|count|generic|missing)$/;
    for (const r of reasons)
      expect(source.includes(`'${r}'`) || place.includes(`'${r}'`) || built.test(r), r).toBe(true);
  });
  it('says the same seven things are not checked, in both languages', () => {
    expect(notChecked('en')).toHaveLength(7);
    expect(notChecked('hi')).toHaveLength(7);
  });
  it('leaves out a suggestion it does not have', () => {
    const mark: Mark = {
      check: 'LANG-1',
      weight: 'mend',
      info: 0,
      field: 'language',
      from: 0,
      to: 2,
      quote: 'zz',
      reason: 'code.unknown',
      values: { code: 'zz', script: 'Latin', suggest: '' },
    };
    for (const language of ['en', 'hi'] as const) {
      const e = explain(mark, language);
      expect(`${e.note}${e.detail}${e.repair}`).not.toMatch(/""|\{|none|कोई नहीं/);
      expect(e.repair).not.toBe('');
    }
  });
});

/** Words that would make a clean result sound like permission to send. */
const FORBIDDEN = /approved|\bpassed\b|safe to send|ready to send|OK to\b/i;
/** The one line that says what this is not, and the United States' own label on its texts. */
const ALLOWED = /not an approval|own agency['’]s approved advice/gi;

it('never says an alert may be sent', () => {
  const folders = ['src', 'dist', 'lib', 'bin'].filter((f) => {
    try {
      return statSync(f).isDirectory();
    } catch {
      return false;
    }
  });
  const pages = ['README.md', 'index.html', 'proof.html'].filter((f) => readdirSync('.').includes(f));
  const code = [...folders.flatMap(files), ...pages].filter((f) => /\.(?:tsx?|js|mjs|css|html|md)$/.test(f));
  const guilty = code.filter((f) => {
    const text = readFileSync(f, 'utf8').replace(ALLOWED, '');
    // Bundles also hold the library that draws the pages, whose own words we do not choose.
    return f.startsWith('src') || !/\.(?:js)$/.test(f)
      ? FORBIDDEN.test(text)
      : /safe to send|ready to send/i.test(text);
  });
  expect(guilty).toEqual([]);
});

it('never calls a warning good', () => {
  const said = [
    ...(['en', 'hi'] as const).flatMap((l) =>
      Object.values(wordsIn(l)).map((w) => (typeof w === 'string' ? w : Array.isArray(w) ? w.join(' ') : '')),
    ),
    ...groups.flatMap((g) => [g.title, g.about]),
    readFileSync('README.md', 'utf8'),
    readFileSync('docs/VALIDATION.md', 'utf8'),
  ];
  for (const text of said) expect(text).not.toMatch(/\bgood\b|अच्छ/i);
});

it('the packed fixtures are up to date', () => {
  expect(() => execFileSync('node', ['scripts/fixtures.mjs', '--check'], { stdio: 'pipe' })).not.toThrow();
});
