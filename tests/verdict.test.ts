/** An alert goes out whole. No sheet of it may look clean while another language of it is marked. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { report } from '../src/cli/report.ts';
import {
  applyEdits,
  footing,
  footingOfAlert,
  type InterfaceLanguage,
  type Mark,
  marksOn,
  proofread,
  proofreadAlert,
  verdictOn,
} from '../src/core/index.ts';
import { wordsIn } from '../src/web/i18n.ts';

const names = { en: ['English', 'Hindi'], hi: ['अंग्रेज़ी', 'हिन्दी'] };
const CLEAN = { en: /No problems found/, hi: /कोई कमी नहीं मिली/ };
type Checked = Pick<ReturnType<typeof proofread>, 'marks' | 'outcomes'>;
const foot = (
  proof: Checked,
  block: number,
  settled?: (m: Mark) => boolean,
  language: InterfaceLanguage = 'en',
) => footing(verdictOn(proof, block, settled), block, names[language], false, wordsIn(language)).join(' ');
const pressing = (proof: Checked, block: number) =>
  marksOn(proof.marks, block).filter((m) => m.weight !== 'note');

describe('a file whose English ends at 6 pm and whose Hindi ends at 5 pm', () => {
  const proof = proofread(readFileSync(new URL('two-ends.cap', import.meta.url), 'utf8'));

  it('is marked on both sheets, the most pressing mark first', () => {
    for (const block of [0, 1])
      expect(marksOn(proof.marks, block).map((m) => `${m.weight} ${m.reason}`)).toEqual(
        expect.arrayContaining(['mend ends.differ', 'ask numbers.differ']),
      );
    expect(marksOn(proof.marks, 0)[0]?.reason).toBe('ends.differ');
    expect(verdictOn(proof, 0)).toMatchObject({ left: 2, clean: false, others: [{ info: 1, left: 2 }] });
  });

  it('is not called clean once every mark was let stand', () => {
    for (const language of ['en', 'hi'] as const)
      for (const block of [0, 1])
        expect(foot(proof, block, () => true, language)).not.toMatch(CLEAN[language]);
    expect(foot(proof, 0, () => true)).toBe('Nothing left to look at. You let 2 marks stand.');
  });

  it('is called clean when one end time and one hour stand in both', () => {
    const alert = applyEdits(proof.reading.alert as NonNullable<typeof proof.reading.alert>, [
      { info: 1, field: 'expires', value: '2026-12-25T18:00:00-00:00' },
      {
        info: 1,
        field: 'headline',
        value: 'नॉर्थफ़ील्ड आपदा कार्यालय: ईस्टन जिले में शाम 6 बजे तक बाढ़। अभी ऊँची जगह पर जाएँ।',
      },
    ]);
    const mended = proofreadAlert(alert);
    expect(pressing(mended, 0)).toEqual([]);
    for (const language of ['en', 'hi'] as const)
      expect(foot(mended, 0, undefined, language)).toMatch(CLEAN[language]);
  });
});

describe('a mark in one language only', () => {
  // The Hindi says what to do in the file, and does not say where: a mark that English has no share in.
  const text =
    'Northfield Disaster Office: Flood in Easton district until 6 pm. Move to higher ground now.\n\n' +
    'नॉर्थफ़ील्ड आपदा कार्यालय: [LOCATION] में शाम 6 बजे तक बाढ़। अभी ऊँची जगह पर जाएँ।';
  const proof = proofread(text);
  const own = proof.marks.filter((m) => m.info === 1 && m.weight !== 'note' && m.with === undefined);
  const alone = { ...proof, marks: own };

  it('is named at the foot of the other sheet', () => {
    expect(own.length).toBeGreaterThan(0);
    expect(pressing(alone, 0)).toEqual([]);
    expect(foot(alone, 0)).toBe(`Nothing in the English. ${own.length} to look at in the Hindi.`);
    expect(foot(alone, 0, undefined, 'hi')).not.toMatch(CLEAN.hi);
  });
  it('and so is a language that could not be judged', () => {
    const blind = {
      marks: [],
      outcomes: proof.outcomes.map((o) =>
        o.info === 1
          ? { ...o, outcome: o.check === 'DO-1' ? ('not judged' as const) : ('clear' as const) }
          : o,
      ),
    };
    expect(foot(blind, 0)).toBe(
      'Nothing in the English. In the Hindi, 1 of the 14 checks could not be made.',
    );
  });
});

describe('two languages pasted together', () => {
  it('that name different hours are marked on both sheets', () => {
    const proof = proofread(
      'Northfield Disaster Office: Flood in Easton district until 6 pm. Move to higher ground now.\n\n' +
        'नॉर्थफ़ील्ड आपदा कार्यालय: ईस्टन जिले में शाम 5 बजे तक बाढ़। अभी ऊँची जगह पर जाएँ।',
    );
    for (const block of [0, 1])
      expect(pressing(proof, block).map((m) => m.reason)).toContain('numbers.differ');
  });
  it('are not said to be checked one by one only', () => {
    expect(wordsIn('en').plainTwo(2)).toContain('also compare');
  });
});

describe('an alert in a language the word lists cannot judge', () => {
  const tamil = 'நார்த்ஃபீல்ட் பேரிடர் அலுவலகம்: ஈஸ்டன் மாவட்டத்தில் மாலை 6 மணி வரை வெள்ள அபாயம். உடனே மேடான இடத்திற்குச் செல்லவும்.';
  const proof = proofread(tamil);
  const blind = proof.outcomes.filter((o) => o.outcome === 'not judged').length;
  it('gets the same sentence on the site and in the command line, which is not that no problem was found', () => {
    const sentence = `No marks, but ${blind} of the 14 checks could not be made here.`;
    expect(blind).toBe(5);
    expect(foot(proof, 0)).toBe(sentence);
    const printed = report('tamil.txt', proof);
    expect(printed).toContain(`${sentence} Not checked:`);
    expect(printed).not.toMatch(CLEAN.en);
    expect(report('tamil.txt', proof, 'hi')).toContain(foot(proof, 0, undefined, 'hi'));
    expect(report('tamil.txt', proof, 'hi')).not.toMatch(CLEAN.hi);
  });
  it('keeps that sentence when the file itself has something to look at', () => {
    const lines = footing(verdictOn(proof, 0), 0, ['Tamil'], true, wordsIn('en'));
    expect(lines.join(' ')).toContain(`${blind} of the 14 checks could not be made here.`);
  });
  it('names each language when an alert has several', () => {
    const english = { check: 'WHO-1', info: 1, outcome: 'clear' } as const;
    const two = { marks: [], outcomes: [...proof.outcomes, english] };
    expect(footingOfAlert(two, ['Tamil', 'English'], false, wordsIn('en'))).toEqual([
      'Nothing in the English.',
      `In the Tamil, ${blind} of the 14 checks could not be made.`,
    ]);
    const urdu = { marks: [], outcomes: [...proof.outcomes, { ...english, outcome: 'not judged' as const }] };
    expect(footingOfAlert(urdu, ['Tamil', 'Urdu'], false, wordsIn('en'))).toEqual([
      `In the Tamil, ${blind} of the 14 checks could not be made.`,
      'In the Urdu, 1 of the 14 checks could not be made.',
    ]);
  });
});
