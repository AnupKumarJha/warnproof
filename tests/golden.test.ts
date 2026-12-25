import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import flood from '../data/golden/flash-flood.json';
import landslide from '../data/golden/landslide.json';
import first200 from '../data/labels/first-200.json';
import sealed71 from '../data/labels/sealed-71.json';
import { findActions, type Mark, proofread } from '../src/core/index.ts';
import { bytesOf } from './helpers.ts';

/** The flood warning: the marks of an earlier, separately written program. The invented alert: marks written by hand. */
describe('the two examples get the marks written down for them', () => {
  const pick = ({ check, weight, info, field, from, to, quote }: Omit<Mark, 'reason' | 'values'>) =>
    JSON.stringify([check, weight, info, field, from, to, quote]);
  for (const [name, golden] of [
    ['landslide.cap', landslide],
    ['flash-flood.cap', flood],
  ] as const)
    it(name, () => {
      const proof = proofread(bytesOf(name));
      // The note about a headline over 160 characters did not exist in that program.
      const marks = proof.marks.filter((m) => m.reason !== 'length.headline');
      expect(marks.map(pick).sort()).toEqual((golden.marks as unknown as Mark[]).map(pick).sort());
      for (const { check, info, result } of golden.outcomes) {
        // That program compared hours such as "next 3 hours" only, so "until 7 PM" was nothing to it.
        if (check === 'WHEN-2' && result === 'does not apply') continue;
        expect
          .soft(
            proof.outcomes.find((o) => o.check === check && o.info === info)?.outcome,
            `${check} in ${info}`,
          )
          .toBe(result);
      }
    });
});

type Words = { headline: string; description: string; instruction: string };
const saysAction = (words: Words, language: string) =>
  (
    findActions(
      [words.headline, words.description, words.instruction].filter(Boolean).join('\n'),
      language,
    ) ?? []
  ).some((f) => f.kind === 'action')
    ? 'yes'
    : 'no';

/** The lists were widened after the sealed run. Not one answer on the 271 labelled alerts moved, and this keeps it so. */
describe('"does it say what to do" gives the stored answer for every labelled alert', () => {
  const items = [...first200, ...sealed71] as (Partial<Words> & {
    id: string;
    language?: string;
    rule: string;
  })[];
  it('all US texts, which are in this repository', () => {
    const known = items.filter((i) => i.description !== undefined);
    expect(known).toHaveLength(151);
    expect(known.filter((i) => saysAction(i as Words, i.language ?? '') !== i.rule).map((i) => i.id)).toEqual(
      [],
    );
  });
  const file = 'data/private/labelled-set.json';
  it.skipIf(!existsSync(file))('the other texts, which are not (skipped without them)', () => {
    const texts: Map<string, Words & { lang: string }> = new Map(
      JSON.parse(readFileSync(file, 'utf8')).map((u: Words & { id: string }) => [u.id, u]),
    );
    const others = items.filter((i) => i.description === undefined);
    expect(others).toHaveLength(120);
    const wrong = others.filter((i) => {
      const text = texts.get(i.id);
      return !text || saysAction(text, text.lang) !== i.rule;
    });
    expect(wrong.map((i) => i.id)).toEqual([]);
  });
});

it('a labelled alert from outside the US tells neither its source nor its language', () => {
  const named = new Set(
    (first200 as { source: string; language?: string }[])
      .filter((row) => row.source !== 'us-nws')
      .map((row) => `${row.source} ${row.language}`),
  );
  expect([...named]).toEqual(['elsewhere undefined']);
});
