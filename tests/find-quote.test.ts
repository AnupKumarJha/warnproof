/** Finding the words that somebody quotes, in a text with other line breaks, capitals and quotation marks. */
import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import { findQuote, hasWords } from '../src/core/index.ts';

const text = '* WHEN...From 7 AM to\n10 PM PST Thursday.\n\nSay “stay  home” – now. Öffnen Sie nichts.';

it('finds words across line breaks, capitals, quotation marks and dashes, and gives them as they stand', () => {
  expect(findQuote(text, 'from 7 am to 10 pm pst')?.text).toBe('From 7 AM to\n10 PM PST');
  expect(findQuote(text, 'Say "stay home" - now')?.text).toBe('Say “stay  home” – now');
  expect(findQuote(text, 'öffnen')?.text).toBe('Öffnen');
  expect(findQuote(text, 'WHEN...From')?.text).toBe('WHEN...From');
});

it('gives nothing for words that are not there, and nothing for no words', () => {
  expect(findQuote(text, 'until Friday')).toBeUndefined();
  expect(findQuote(text, '')).toBeUndefined();
  expect(findQuote(text, ' … ')).toBeUndefined();
  expect(findQuote(text, '-')).toBeUndefined();
  expect(findQuote(text, '—')).toBeUndefined();
  expect(findQuote('', 'a')).toBeUndefined();
});

it('looks for the longest piece of a quotation with a gap or with words of the AI around it', () => {
  expect(findQuote(text, '7 AM … 10 PM PST Thursday')?.text).toBe('10 PM PST Thursday');
  expect(findQuote(text, 'Text: "stay home"')?.text).toBe('stay  home');
  expect(findQuote(text, '7 am" and "10 pm pst')?.text).toBe('10 PM PST');
  expect(findQuote(text, 'Say [...] nowhere to be found')).toBeUndefined();
});

it('does not stumble over bold type, a word that is split at the end of a line, or a remark of the AI', () => {
  const alert =
    '**DANGER:** Gusts of 95 mph.\nThe average of the highest one-\nthird. From 5 PM this\nafternoon.';
  expect(findQuote(alert, 'DANGER: Gusts of 95 mph')?.text).toBe('DANGER:** Gusts of 95 mph');
  expect(findQuote(alert, 'the highest one-third')?.text).toBe('the highest one-\nthird');
  expect(findQuote(alert, 'From 5 PM this afternoon (issued December 23, a Wednesday)')?.text).toBe(
    'From 5 PM this\nafternoon',
  );
  expect(findQuote(alert, 'Gusts of 95 mph; highest one-third')?.text).toBe('highest one-\nthird');
  expect(findQuote(alert, 'Gusts of 59 mph (danger)')).toBeUndefined();
});

it('finds every piece of every text, and the place is exact', () => {
  fc.assert(
    fc.property(fc.string({ unit: 'grapheme' }), fc.nat(), fc.nat(), (whole, a, b) => {
      const [from, to] = [a % (whole.length + 1), b % (whole.length + 1)].sort((x, y) => x - y) as [
        number,
        number,
      ];
      const piece = whole.slice(from, to);
      const found = findQuote(whole, piece);
      if (!hasWords(piece)) return;
      expect(found).toBeDefined();
      expect(whole.slice(found?.from, found?.to)).toBe(found?.text);
    }),
  );
});
