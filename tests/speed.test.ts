import { describe, expect, it } from 'vitest';
import templates from '../data/fcc-templates.json';
import { countBroadcast, countSms, countWithTables, proofread, readAlert } from '../src/core/index.ts';
import { escapeXml } from '../src/core/xml.ts';
import { bytesOf, cap } from './helpers.ts';

/** The best of a few runs, because a busy machine only ever makes a run slower. */
function ms(run: () => unknown, times = 5): number {
  let best = Number.POSITIVE_INFINITY;
  for (let k = 0; k < times; k++) {
    const start = performance.now();
    run();
    best = Math.min(best, performance.now() - start);
  }
  return best;
}

describe('speed', () => {
  it('an ordinary alert takes under 5 ms', () => {
    const bytes = bytesOf('landslide.cap');
    expect(ms(() => proofread(bytes), 40)).toBeLessThan(5);
  });
  it('the longest official text is counted three ways in under 5 ms', () => {
    const longest = templates.languages
      .flatMap((l) => l.texts)
      .reduce((a, b) => (b.length > a.length ? b : a));
    const run = () => [countSms(longest), countBroadcast(longest), countWithTables(longest, 'hi')];
    expect(ms(run, 40)).toBeLessThan(5);
  });
  // One second is the promise in docs/VALIDATION.md. A shared build machine can be busy for a moment, so this one is
  // tried again before it counts as slow; a real slowdown fails every time.
  it('a file of 4.8 MB is read in under a second', { retry: 2 }, () => {
    const point = '25.6123,85.1412 ';
    const large = cap().replace('<geocode>', `<polygon>${point.repeat(300_000)}</polygon><geocode>`);
    expect(large.length).toBeGreaterThan(4_700_000);
    expect(ms(() => readAlert(large), 5)).toBeLessThan(1000);
  });

  /** Text built to make a careless pattern run for minutes. */
  const N = 20_000;
  const hostile: [string, string][] = [
    ['one long word', 'a'.repeat(N)],
    ['one long Hindi word', 'क'.repeat(N)],
    ['one long number', '9'.repeat(N)],
    ['spaces', `a${' '.repeat(N - 2)}b`],
    ['line breaks', `a${'\n'.repeat(N - 2)}b`],
    ['commas', ', '.repeat(N / 2)],
    ['commas and digits', '1,'.repeat(N / 2)],
    ['brackets', '['.repeat(N)],
    ['open tags', '<'.repeat(N)],
    ['open words in tags', '<a '.repeat(N / 3)],
    ['braces', '{{a '.repeat(N / 4)],
    ['underscores', '_'.repeat(N)],
    ['prepositions', 'over in '.repeat(N / 8)],
    ['districts of', '4 districts of A '.repeat(N / 17)],
    ['capitals', 'in A and A '.repeat(N / 11)],
    ['next', 'next 3 '.repeat(N / 7)],
    ['next with spaces', `next ${' '.repeat(N - 10)}3`],
    ['be told', 'you should be advised to '.repeat(N / 25)],
    ['do not', 'do not '.repeat(N / 7)],
    ['full stops', '.'.repeat(N)],
    ['Hindi list', 'अररिया, '.repeat(N / 8)],
    ['Hindi words', 'अगले तीन '.repeat(N / 9)],
    ['marks alone', '\u0301'.repeat(N)],
    ['joiners', '\u200d'.repeat(N)],
    ['joined emoji', '👩‍'.repeat(N / 3)],
    ['flags', '🇮'.repeat(N / 2)],
    ['ampersands', '&'.repeat(N)],
    ['letter and space', 'a '.repeat(N / 2)],
    ['hyphens', 'a-'.repeat(N / 2)],
  ];
  for (const [name, text] of hostile)
    it(`20,000 characters of ${name} take under a quarter of a second in any language`, () => {
      expect(text.length).toBeLessThanOrEqual(N);
      for (const language of ['en', 'hi', 'pa'])
        expect(
          ms(() => proofread(text, { as: 'text', language }), 2),
          language,
        ).toBeLessThan(250);
      // The same in all three fields of a file, which the checks read together.
      const field = escapeXml(text);
      const file = cap({
        headline: field,
        description: field,
        instruction: field,
        areaDesc: field,
        senderName: field,
      });
      expect(
        ms(() => proofread(file), 2),
        'as a file',
      ).toBeLessThan(1500);
    });
});
