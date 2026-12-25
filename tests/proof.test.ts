import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { groups } from '../src/proof/checks.ts';
import { citationLines, citations } from '../src/proof/citations.ts';
import { notInPrint } from '../src/proof/groups/tables.ts';
import { basisLine, basisOf, lintChecks, runCheck } from '../src/proof/harness.ts';

describe('proof checks', () => {
  it('the list itself is well formed', () => expect(lintChecks(groups)).toEqual([]));
  for (const g of groups) {
    describe(g.title, () => {
      for (const c of g.checks) {
        it(`${c.id}: ${c.claim}`, async () => {
          const r = await runCheck(c);
          expect(r.error).toBeUndefined();
          expect(['match', 'differs'], `expected ${c.expected}, got ${r.actual}`).toContain(r.verdict);
        });
      }
    });
  }
});

describe('whose values the checks compare with', () => {
  const all = groups.flatMap((g) => g.checks);
  const ids = (keep: (c: (typeof all)[number]) => unknown) => all.filter(keep).map((c) => c.id);
  it('28 are our own, and their rows say so', () => {
    expect(ids((c) => c.source.own)).toEqual([
      'gap-quiet',
      'do-sealed-p',
      'do-sealed-r',
      'do-held-p',
      'do-held-r',
      'do-same',
      'do-short',
      'do-kappa',
      'do-fcc-none',
      'wea-five',
      'rewrite-words',
      'rewrite-line',
      'rewrite-hour',
      'rewrite-half',
      'rewrite-day',
      'rewrite-zone',
      'rewrite-level',
      'rewrite-number',
      'rewrite-place',
      'rewrite-advice',
      'rewrite-phone',
      'rewrite-unchanged',
      'rewrite-hand-slips',
      'rewrite-hand-right',
      'rewrite-hand-slips-es',
      'rewrite-hand-right-es',
      'rewrite-ai-right',
      'rewrite-ai-wrong',
    ]);
    expect(ids((c) => c.stored)).toEqual(['do-sealed-p', 'do-sealed-r', 'do-held-p', 'do-held-r']);
  });
  it('a row that says "Our own" without being counted as ours is refused', () => {
    const [group] = groups;
    const [check] = group?.checks ?? [];
    if (!group || !check) throw new Error('no checks');
    const lying = { ...check, source: { ...check.source, title: 'Our own guess' } };
    expect(lintChecks([{ ...group, checks: [lying] }]).join()).toContain('marked as ours');
  });
  // No page may claim more than the list holds: these sentences are generated from it.
  for (const page of ['README.md', 'docs/VALIDATION.md'])
    it(`${page} gives the same counts`, () =>
      expect(readFileSync(page, 'utf8').replace(/\s+/g, ' ')).toContain(basisLine(basisOf(groups))));
  it('nothing says that every value was published by somebody else', () => {
    for (const page of ['README.md', 'docs/VALIDATION.md', 'src/web/pages/proof.tsx', 'proof.html'])
      expect(readFileSync(page, 'utf8'), page).not.toMatch(
        /every (?:check|line)[^.]*somebody else published|हर पंक्ति[^।]*किसी और का छपा/i,
      );
  });
});

describe('the places cited in other publications', () => {
  it('were all looked up in the cited file, word for word', () => {
    // A line missing here was changed after the last run of scripts/check-citations.mjs. Run it again.
    const found: string[] = JSON.parse(readFileSync('data/oracle/citations.json', 'utf8'));
    expect(citationLines()).toEqual(found);
    expect(readFileSync('docs/VALIDATION.md', 'utf8')).toContain(`${found.length} citations, all found`);
  });
  it('are in the test files of others that are kept here', () => {
    const kept = citations().filter((c) => /^(?:testdata|sc|tg)\//.test(c.where));
    expect(kept.length).toBeGreaterThan(6);
    for (const { where, quotes } of kept) {
      const [path = ''] = where.split(',');
      const here = path.replace('testdata/', 'google/').replace(/^(sc|tg)\//, 'wmo/$1-');
      const text = readFileSync(`data/fixtures/${here}`, 'utf8');
      for (const q of quotes) expect(text, where).toContain(q);
    }
  });
});

describe('what the printed tables lack', () => {
  // The proof counts these; naming them here shows if a different character goes missing.
  it('is exactly these six characters', () =>
    expect(notInPrint()).toEqual([
      'kn locking ಡ',
      'pa single ੭',
      'ta single ௮',
      'te single ౬',
      'te single ౭',
      'te single €',
    ]));
});

describe('words quoted from a warning', () => {
  const fold = (text: string) => text.replace(/\s+/g, ' ');
  const quoted = (text: string) => [...text.matchAll(/"([^"]+)"/g)].map((m) => m[1] ?? '');
  const checks = groups.flatMap((g) => g.checks);
  const row = (id: string) => checks.find((c) => c.id === id);
  type Sealed = { a: string[]; b: string[]; rule: string; instruction?: string };
  const sealed: Sealed[] = JSON.parse(readFileSync('data/labels/sealed-71.json', 'utf8'));
  const missed = sealed.filter((i) => i.a[0] === 'yes' && i.b[0] === 'yes' && i.rule === 'no');

  it('the one alert the sealed run missed is quoted word for word, on the proof page and in the docs', () => {
    expect(missed).toHaveLength(1);
    const source = fold(missed[0]?.instruction ?? '');
    const docs = readFileSync('docs/VALIDATION.md', 'utf8').split('\n');
    const quotes = [row('do-sealed-r')?.knownDifference ?? '', ...docs]
      .flatMap((line) => quoted(line))
      .filter((q) => q.includes('mariners'));
    expect(quotes).toHaveLength(3);
    for (const q of quotes) expect(source).toContain(q);
  });
  it('the order quoted from the standard is in its example', () => {
    const example = fold(
      readFileSync('data/fixtures/oasis/a2-severe-thunderstorm.cap', 'utf8'),
    ).toLowerCase();
    const [words] = quoted(row('do-a2')?.claim ?? '');
    expect(example).toContain(words?.toLowerCase());
  });
});
