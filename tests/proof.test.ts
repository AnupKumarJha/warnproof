import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { groups } from '../src/proof/checks.ts';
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
  it('ten are our own, and their rows say so', () => {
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
