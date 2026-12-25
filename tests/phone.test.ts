import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { countBroadcast, countSms, countWithTables, type Part, plainSwaps } from '../src/core/index.ts';
import { filled, TEMPLATES, template } from '../src/proof/material.ts';
import { OFFICIAL_HINDI } from '../src/web/pages/snapshot-words.ts';

const GSM =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà^{}\\[~]|€';
const SCRIPTS = `${GSM}कखगघि्ा०१२আমিپانی🌊👩‍👩‍👧🇮🇳Á’“—…\u00a0\u0301\u200d\ud800`;
const anyText = fc
  .array(
    fc.oneof(
      fc.constantFrom(...SCRIPTS),
      fc.string({ unit: 'binary', maxLength: 3 }),
      fc.string({ maxLength: 9 }),
    ),
    {
      maxLength: 400,
    },
  )
  .map((a) => a.join(''));

const covers = (text: string, parts: readonly Part[]) => {
  let at = 0;
  for (const p of parts) {
    expect(p.from).toBe(at);
    expect(p.to).toBeGreaterThan(at);
    expect(p.used).toBeLessThanOrEqual(p.room);
    at = p.to;
  }
  expect(at).toBe(text.length);
};

describe('counting messages', () => {
  it('parts cover the text in order, never overlap and never hold more than they can', async () => {
    await fc.assert(
      fc.property(anyText, (raw) => {
        const sms = countSms(raw);
        if (sms.text) covers(sms.text, sms.parts);
        const pages = countBroadcast(raw);
        if (sms.text) covers(sms.text, pages.pages);
        const hindi = countWithTables(raw, 'hi');
        if (hindi && sms.text) covers(sms.text, hindi.parts);
        // Every part but the last is there because the next character did not fit.
        expect(sms.units).toBe(sms.parts.reduce((n, p) => n + p.used, 0));
      }),
      { numRuns: 3000 },
    );
  });
  it('one more character never lowers the count', async () => {
    await fc.assert(
      fc.property(anyText, fc.constantFrom(...SCRIPTS), (text, more) => {
        expect(countSms(text + more).parts.length).toBeGreaterThanOrEqual(countSms(text).parts.length);
      }),
      { numRuns: 2000 },
    );
  });
  it('never cuts a joined emoji, a flag or a letter with its marks', () => {
    for (const cluster of ['👩‍👩‍👧', '🇮🇳', 'नि', 'e\u0301'])
      for (let before = 55; before < 72; before++) {
        const text = `${'क'.repeat(before)}${cluster}${'क'.repeat(80)}`;
        for (const p of countSms(text).parts)
          expect(p.to <= before || p.to >= before + cluster.length, `${cluster} at ${before}`).toBe(true);
      }
  });
  it('a cluster longer than a message is cut, not looped over', () => {
    const text = `a${'\u0301'.repeat(5000)}`;
    expect(countSms(text).parts.length).toBeGreaterThan(70);
    covers(text, countSms(text).parts);
  });
  it('CRLF and CR count as one line end', () => {
    expect(countSms('a\r\nb\rc').characters).toBe(5);
    expect(countSms('a\r\nb').encoding).toBe('GSM-7');
  });
  it('an empty text is no message', () => {
    expect(countSms('')).toMatchObject({ parts: [], units: 0, characters: 0 });
    expect(countBroadcast('').pages).toEqual([]);
  });
  it('names every character that forces the 16-bit alphabet, with its place', () => {
    expect(countSms('Stay “home”').forcing).toEqual([
      { char: '“', at: 5, code: 'U+201C' },
      { char: '”', at: 10, code: 'U+201D' },
    ]);
  });
});

describe('national tables', () => {
  it('uses the header sizes of 3GPP TS 23.038 Annex C', () => {
    const k = 'क';
    expect(countWithTables(k.repeat(155), 'hi')?.parts).toHaveLength(1);
    expect(countWithTables(k.repeat(156), 'hi')?.parts.map((p) => p.room)).toEqual([149, 149]);
    // One digit from the second table costs two, and its header three more octets.
    expect(countWithTables(`${k.repeat(150)}१`, 'hi')?.parts).toHaveLength(1);
    expect(countWithTables(`${k.repeat(151)}१`, 'hi')?.parts.map((p) => p.room)).toEqual([146, 146]);
  });
  it('says nothing for a language without a table or a letter outside it', () => {
    expect(countWithTables('ሀ', 'am')).toBeUndefined();
    expect(countWithTables('कமு', 'hi')).toBeUndefined();
    expect(countWithTables('क', 'constructor')).toBeUndefined();
  });
});

describe('safe swaps', () => {
  it('changes punctuation only, never a letter', async () => {
    const { text, swapped } = plainSwaps('“Stay” – don’t… café\u00a0now');
    expect(text).toBe('"Stay" - don\'t... café now');
    expect(swapped.reduce((n, s) => n + s.count, 0)).toBe(6);
    await fc.assert(
      fc.property(anyText, (t) => {
        const letters = (s: string) => s.replace(/[^\p{L}\p{M}\p{N}]/gu, '');
        expect(letters(plainSwaps(t).text)).toBe(letters(t));
      }),
    );
  });
});

// The figures the site shows beside a Hindi message: the official templates with their blanks filled in.
it('the national table turns 97 messages of the 18 official Hindi warnings into 51', () => {
  const hindi = TEMPLATES.map((name) => filled(template('hi', name)));
  const messages = (count: (text: string) => number) => hindi.reduce((sum, text) => sum + count(text), 0);
  expect(messages((text) => countSms(text).parts.length)).toBe(97);
  expect(messages((text) => (countWithTables(text, 'hi') ?? countSms(text)).parts.length)).toBe(51);
  expect(OFFICIAL_HINDI).toEqual({ warnings: hindi.length, today: 97, withTable: 51 });
});
