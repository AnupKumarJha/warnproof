import { describe, expect, it } from 'vitest';
import sentences from '../data/labels/sentences.json';
import { type CheckId, findActions, proofread } from '../src/core/index.ts';
import { cap } from './helpers.ts';

/** Short sentences written to trip the word lists, before the lists were changed to read them. */
describe('sentences written to trip the word lists', () => {
  for (const { text, language, action } of sentences)
    it(`${action}: ${text}`, () => {
      const found = (findActions(text, language) ?? []).filter((f) => f.kind === 'action');
      expect(found.length > 0 ? 'yes' : 'no').toBe(action);
      // Emoji and curly quotes must not move the marks.
      for (const f of found) expect(text.slice(f.from, f.to)).toBe(f.text);
    });
});

describe('advice that is taken back', () => {
  const marks = (words: string, check: CheckId) =>
    proofread(words)
      .marks.filter((m) => m.check === check)
      .map((m) => `${m.weight} ${m.reason}`);
  it('is asked about, not counted as an instruction', () => {
    const flood = 'Flash flood warning for Rudraprayag until 6 am 26 December.';
    expect(marks(`${flood} There is no need to move to higher ground. SDMA`, 'DO-1')).toEqual([
      'ask do.not-needed',
    ]);
    expect(marks(`${flood} There is no need to panic. Move to higher ground. SDMA`, 'DO-1')).toEqual([]);
    expect(marks('रुद्रप्रयाग में शाम 6 बजे तक बाढ़। ऊंचे स्थान पर जाने की आवश्यकता नहीं है।', 'DO-1')).toEqual([
      'ask do.not-needed',
    ]);
  });
  it('a specific order wins over the general words after it, in a file too', () => {
    const proof = proofread(cap({ instruction: 'Evacuate immediately and follow police instructions.' }));
    expect(proof.marks.filter((m) => m.check === 'DO-1')).toEqual([]);
  });
});
