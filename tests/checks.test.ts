import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  type Alert,
  addHours,
  applyEdits,
  type CheckId,
  clockIn,
  explain,
  findActions,
  findGaps,
  guessLanguage,
  markOnPhone,
  type Proof,
  proofread,
  readAlert,
  statedHours,
} from '../src/core/index.ts';
import { bytesOf, cap } from './helpers.ts';

const reasons = (proof: Proof, check?: CheckId) =>
  proof.marks.filter((m) => !check || m.check === check).map((m) => `${m.weight} ${m.reason}`);
const outcome = (proof: Proof, check: CheckId, info = 0) =>
  proof.outcomes.find((o) => o.check === check && o.info === info)?.outcome;

it('a complete alert has nothing to mend and nothing to ask', () => {
  const proof = proofread(cap());
  expect(proof.reading.validCap).toBe(true);
  expect(reasons(proof)).toEqual(['note language.single']);
});

describe('who', () => {
  const nobody = { headline: 'Flood in Purnia until 4 pm today. Move to higher ground now.' };
  it('is asked when nobody signs', () => {
    expect(reasons(proofread(cap(nobody)), 'WHO-1')).toEqual(['note sender.unsigned']);
    expect(reasons(proofread(cap({ ...nobody, senderName: '' })), 'WHO-1')).toEqual(['ask sender.none']);
  });
  it('accepts initials and an agency word', () => {
    expect(reasons(proofread(cap({ ...nobody, headline: `${nobody.headline} DOA` })), 'WHO-1')).toEqual([]);
    expect(reasons(proofread(`${nobody.headline} Police`), 'WHO-1')).toEqual([]);
  });
  it.each([
    'Butte County Sheriff',
    "Butte County Sheriff's Office",
    'Butte County Fire',
    'CAL FIRE',
    'LAFD',
    'Chico Fire Department',
    'Mumbai Fire Brigade',
    'Kent Fire and Rescue',
    'District Disaster Management, Easton',
    'Butte County Emergency Management',
  ])('knows %s as a sender', (name) =>
    expect(reasons(proofread(`${name}: Danger near Paradise until 6 pm. Leave now.`), 'WHO-1')).toEqual([]),
  );
  it.each([
    'Forest Fire: near Paradise until 6 pm. Leave now.',
    'Fire in Butte County until 6 pm. Leave now.',
    'Fire near Paradise until 6 pm. Leave now and follow instructions from the sheriff.',
    'Fire near Paradise until 6 pm. Leave now. Call the fire brigade if you are trapped.',
  ])('does not take the danger or a helper for the sender: %s', (text) =>
    expect(reasons(proofread(text), 'WHO-1')).toEqual(['ask sender.none']),
  );
});

describe('where', () => {
  it('a gap in the sentence, in English and in Hindi', () => {
    expect(findGaps('Heavy rain over  in next 3 hours', 'en').map((g) => g.kind)).toEqual(['place']);
    expect(findGaps('Heavy rain over Araria in next 3 hours', 'en')).toEqual([]);
    expect(findGaps('Rain in Araria, , Purnia', 'en')).toHaveLength(1);
  });
  it('filling the gap removes the mark, filling it with blank space does not', () => {
    const { alert } = readAlert(bytesOf('landslide.cap'));
    const mark = proofread(bytesOf('landslide.cap')).marks.find((m) => m.check === 'WHERE-1');
    const text = alert?.infos[0]?.headline as string;
    const withWords = (words: string) => {
      const value = `${text.slice(0, mark?.from)}${words}${text.slice(mark?.to)}`;
      const next = applyEdits(alert as Alert, [{ info: 0, field: 'headline', value }]);
      return findGaps(next.infos[0]?.headline ?? '', 'en').length;
    };
    expect(withWords(' Araria ')).toBe(0);
    for (const blank of [' ', '   ', '\t', '\u00a0 '])
      expect(withWords(blank), JSON.stringify(blank)).toBe(1);
  });
  it('an area that names no place', () => {
    const vague = { headline: 'District Office Araria: Flood. Move to higher ground now.' };
    expect(reasons(proofread(cap({ ...vague, areaDesc: '4 districts in the north' })), 'WHERE-2')).toEqual([
      'mend area.count',
    ]);
    expect(reasons(proofread(cap({ areaDesc: 'Affected areas' })), 'WHERE-2')).toEqual([
      'note area.only-in-text',
    ]);
  });
  const shape = (inside: string) => cap().replace('<geocode>', `${inside}<geocode>`);
  it('a shape that a map cannot draw', () => {
    const polygon = (p: string) => reasons(proofread(shape(`<polygon>${p}</polygon>`)), 'WHERE-3');
    expect(polygon('1,2 3,4 5,6 1,2')).toEqual([]);
    expect(polygon('1,2 3,4 5,6 7,8')).toEqual(['mend shape.open']);
    expect(polygon('1,2 3,4 1,2')).toEqual(['mend shape.points']);
    expect(polygon('25.6,95.1 125.7,85.2 25.8,85.3 25.6,95.1')).toEqual(['mend shape.earth']);
    expect(polygon('25.6 85.1')).toEqual(['mend shape.pair']);
    expect(polygon('')).toEqual(['mend shape.points']);
  });
  it('a height in metres written where CAP means feet', () => {
    const high = cap({ description: 'Snow above 2600 m.' }).replace(
      '</area>',
      '<altitude>2600</altitude></area>',
    );
    const [mark] = proofread(high).marks.filter((m) => m.check === 'WHERE-3');
    expect(mark).toMatchObject({ reason: 'height.feet', values: { n: 2600, m: 792, feet: 8530 } });
    expect(explain(mark as NonNullable<typeof mark>).note).toBe(
      '2600 in this field means 2600 feet, which is 792 metres.',
    );
    expect(reasons(proofread(high.replace('2600 m.', '26000 m.')), 'WHERE-3')).toEqual([]);
  });
});

describe('when', () => {
  it('a missing, early or unreadable end', () => {
    expect(reasons(proofread(cap({ expires: '' })), 'WHEN-1')).toEqual(['note end.missing']);
    expect(
      reasons(proofread(cap({ expires: '', headline: 'Office: Flood in Araria. Move away.' })), 'WHEN-1'),
    ).toEqual(['ask end.missing']);
    expect(reasons(proofread(cap({ expires: '2026-12-24T04:30:00-00:00' })), 'WHEN-1')).toEqual([
      'mend end.before-sent',
    ]);
    const unreadable = proofread(cap({ expires: 'tonight' }));
    expect(outcome(unreadable, 'WHEN-1')).toBe('does not apply');
    expect(unreadable.reading.faults).toHaveLength(1);
  });
  it('hours in the words against the end in the file', () => {
    const say = (words: string) =>
      reasons(
        proofread(cap({ headline: `Office: Flood in Araria for the ${words}. Move away now.` })),
        'WHEN-2',
      );
    expect(say('next 3 hours')).toEqual(['ask hours.differ']);
    expect(say('next 6 hours')).toEqual([]);
    expect(say('next 4 to 6 hours')).toEqual([]);
    expect(say('next six hours')).toEqual([]);
  });
  it('reads hours in digits of any script', () => {
    expect(statedHours('अगले ३ घंटे में')?.hours).toBe(3);
    expect(statedHours('अगले तीन घंटे में')?.hours).toBe(3);
    expect(statedHours('next 2 days')?.hours).toBe(48);
    expect(statedHours('next 90 minutes')?.hours).toBe(1.5);
  });
  it('moves a time by hours in the same time zone, over midnight and month ends', () => {
    expect(addHours('2026-12-31T22:30:00+05:30', 3)).toBe('2027-01-01T01:30:00+05:30');
    expect(addHours('2026-12-24T10:00:00-00:00', -12)).toBe('2026-12-23T22:00:00-00:00');
    expect(addHours('soon', 3)).toBeUndefined();
    expect(clockIn('2026-07-04T03:05:00+05:30')).toEqual({ hour: 3, minute: 5, day: 4, month: 7 });
  });
});

describe('what to do', () => {
  it('an action, general advice, or nothing', () => {
    const base = { instruction: '', headline: 'Office: Flood in Araria until 4 pm.' };
    expect(reasons(proofread(cap(base)), 'DO-1')).toEqual(['mend do.none']);
    expect(reasons(proofread(cap({ ...base, instruction: 'Stay alert and take care.' })), 'DO-1')).toEqual([
      'mend do.general',
    ]);
    const hidden = proofread(cap({ ...base, instruction: 'Move to higher ground.' }));
    expect(reasons(hidden, 'DO-1')).toEqual([]);
    expect(reasons(hidden, 'DO-2')).toEqual(['ask do.absent']);
  });
  it('is not asked of a cancellation, and not judged in a language without a list', () => {
    const cancel = proofread(
      cap({ msgType: 'Cancel', instruction: '', headline: 'Office: flood in Araria is over.' }),
    );
    expect(outcome(cancel, 'DO-1')).toBe('does not apply');
    const french = cap({
      language: 'fr',
      headline: 'Alerte aux crues dans la région de Lyon jusqu’à 16 heures',
    });
    expect(outcome(proofread(french), 'DO-1')).toBe('not judged');
    expect(reasons(proofread(cap({ language: 'fr', instruction: '' })), 'DO-1')).toEqual(['ask do.unread']);
    expect(findActions('Allez en hauteur', 'fr')).toBeUndefined();
  });
});

describe('languages', () => {
  const second = (language: string, headline: string, instruction = '') =>
    `<info><language>${language}</language><category>Met</category><event>Flood</event><urgency>Expected</urgency><severity>Severe</severity><certainty>Likely</certainty><headline>${headline}</headline><instruction>${instruction}</instruction><area><areaDesc>Araria district</areaDesc></area></info>`;
  it('two versions with other numbers, other blanks or one without an action', () => {
    const start = 'जिला कार्यालय अररिया: अररिया में आज 4 बजे तक बाढ़।';
    const go = 'ऊँचे स्थान पर जाएँ।';
    expect(reasons(proofread(cap({}, second('hi', start, go))), 'LANG-2')).toEqual([]);
    expect(reasons(proofread(cap({}, second('hi', start.replace('4', '5'), go))), 'LANG-2')).toEqual([
      'ask numbers.differ',
    ]);
    expect(reasons(proofread(cap({}, second('hi', start))), 'LANG-2')).toEqual(['mend do.one-language']);
    expect(reasons(proofread(cap({}, second('hi', `${start} [LOCATION]`, go))), 'LANG-2')).toEqual([
      'mend slots.differ',
    ]);
    expect(reasons(proofread(cap({}, second('hi', ''))), 'LANG-2')).toEqual(['mend block.empty']);
  });
  it('digits of ten scripts are the same numbers', async () => {
    const zeros = [0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0x660];
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 99 }), fc.constantFrom(...zeros), (n, zero) => {
        const written = [...String(n)].map((d) => String.fromCodePoint(zero + Number(d))).join('');
        const text = (digits: string) =>
          `Office: Flood in Araria for the next ${digits} hours, 5 feet of water. Move away now.`;
        const strip = (p: Proof) =>
          p.marks
            .filter((m) => !m.check.startsWith('PHONE'))
            .map((m) => [m.check, m.reason, m.values.stated]);
        expect(strip(proofread(cap({ headline: text(written) })))).toEqual(
          strip(proofread(cap({ headline: text(String(n)) }))),
        );
        expect(statedHours(text(written))?.hours).toBe(n);
      }),
    );
  });
  it('a label that is no code, or names other letters', () => {
    const [pn] = proofread(cap({ language: 'PN', headline: 'ਈਸਟਨ ਵਿੱਚ ਸ਼ਾਮ 6 ਵਜੇ ਤੱਕ ਹੜ੍ਹ।' })).marks.filter(
      (m) => m.check === 'LANG-1',
    );
    expect(explain(pn as NonNullable<typeof pn>).note).toBe('"PN" is not a language code.');
    expect(explain(pn as NonNullable<typeof pn>).repair).toContain('"pa"');
    expect(reasons(proofread(cap({ language: 'hi' })), 'LANG-1')).toEqual(['mend code.script']);
  });
  it('a language without a label counts as American English, as CAP says', () => {
    const { alert } = readAlert(cap({ language: '' }));
    expect(alert?.infos[0]).toMatchObject({ language: 'en-US', languageDeclared: false });
  });
});

describe('plain text', () => {
  it('asks nothing of a file that does not exist', () => {
    const proof = proofread('Heavy rain in Araria.');
    expect(proof.reading).toMatchObject({ kind: 'text', validCap: false, faults: [] });
    for (const check of ['WHERE-3', 'WHEN-2', 'LANG-1', 'LANG-2', 'LANG-3'] as const)
      expect(outcome(proof, check)).toBe('does not apply');
    expect(reasons(proof).filter((r) => r.startsWith('mend'))).toEqual(['mend do.none']);
  });
  it('guesses the language, or admits that it cannot', () => {
    expect(guessLanguage('Flood warning')).toBe('en');
    expect(guessLanguage('अररिया में बाढ़')).toBe('hi');
    expect(guessLanguage('ਅਗਲੇ 3 ਘੰਟਿਆਂ')).toBe('pa');
    expect(guessLanguage('Alerte aux crues pour la région')).toBe('und');
    expect(guessLanguage('🌊🌊🌊')).toBe('und');
    expect(guessLanguage('123')).toBe('und');
  });
  it('odd texts do no harm', () => {
    for (const text of [
      '🌊🌊🌊',
      'تحذير من الفيضانات 12:30',
      '\u0301\u0301',
      'a'.repeat(20_000),
      '१२',
      '-',
      '(((((((',
    ])
      expect(proofread(text).phones).toHaveLength(1);
    expect(proofread('a '.repeat(10_001)).reading.faults[0]?.code).toBe('too-long');
  });
});

describe('what the phone shows', () => {
  it('the US phone text first, then the headline, then the rest', () => {
    expect(proofread(bytesOf('flash-flood.cap')).phones[0]?.source).toBe('CMAMlongtext');
    expect(proofread(cap({ headline: '', description: 'Words' })).phones[0]).toMatchObject({
      text: 'Words',
      source: 'description',
    });
    expect(
      proofread(cap({ headline: '' }).replace(/<instruction>.*<\/instruction>/, '')).phones[0]?.source,
    ).toBe('event');
    expect(proofread(cap(), { phone: 'headline+instruction' }).phones[0]?.text).toMatch(/now\.\nMove/);
    expect(proofread(cap(), { phone: { text: 'Mine' } }).phones[0]).toMatchObject({
      text: 'Mine',
      source: 'given',
    });
  });
  it('a mark on a field can be found again on the phone', () => {
    const proof = proofread(bytesOf('landslide.cap'));
    const gap = proof.marks.find((m) => m.check === 'WHERE-1') as NonNullable<Proof['marks'][number]>;
    const phone = proof.phones[0] as NonNullable<Proof['phones'][number]>;
    expect(markOnPhone(phone, gap)).toEqual({ from: gap.from, to: gap.to });
    const area = proof.marks.find((m) => m.field === 'area') as typeof gap;
    expect(markOnPhone(phone, area)).toBeUndefined();
  });
});
