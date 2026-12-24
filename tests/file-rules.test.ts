import { describe, expect, it } from 'vitest';
import { checksThatApply, findGaps, proofread, readAlert } from '../src/core/index.ts';
import { circleFault, polygonFault } from '../src/core/place.ts';
import { cap } from './helpers.ts';

const rules = (xml: string) =>
  readAlert(xml)
    .faults.filter((f) => f.code === 'rule')
    .map((f) => /<\w+>/.exec(f.message)?.[0]);
const marks = (xml: string, check: string) =>
  proofread(xml)
    .marks.filter((m) => m.check === check)
    .map((m) => `${m.weight} ${m.reason}`);
const withArea = (inside: string) => cap().replace('<geocode>', `${inside}<geocode>`);

describe('rules of CAP that its schema does not hold', () => {
  it('names each one, and never calls such a file valid', () => {
    const cases: [string, string][] = [
      [cap({ identifier: 'X 1, a' }), '<identifier>'],
      [cap({ sender: 'state desk, x' }), '<sender>'],
      [cap({ sent: '2026-12-24T04:30:00+00:00' }), '<sent>'],
      [cap({ scope: 'Private' }), '<addresses>'],
      [withArea('<circle>banana</circle>'), '<circle>'],
      [withArea('<polygon>1,2 3,4 5,6 7,8</polygon>'), '<polygon>'],
    ];
    for (const [xml, field] of cases) {
      expect(rules(xml)).toEqual([field]);
      expect(readAlert(xml)).toMatchObject({ validCap: false, schemaValid: true });
    }
    expect(readAlert(cap())).toMatchObject({ validCap: true, schemaValid: true });
  });
  it('says when an update names no alert, and a restricted one no restriction', () => {
    const notices = (fields: Record<string, string>) => readAlert(cap(fields)).notices.map((n) => n.code);
    expect(notices({ msgType: 'Update' })).toEqual(['no-references']);
    expect(notices({ msgType: 'Cancel' })).toEqual(['no-references']);
    expect(notices({ scope: 'Restricted' })).toEqual(['no-restriction']);
    expect(notices({})).toEqual([]);
  });
});

describe('circles and shapes', () => {
  it('a circle is a centre and a radius', () => {
    for (const good of ['26.1,86.2 0', '26,86 12.5', '-90,180 3'])
      expect(circleFault(good), good).toBeUndefined();
    for (const bad of ['banana', '26,86', '26,86 -5', '26 86 5', '26,86 5 km', ''])
      expect(circleFault(bad)?.reason, bad).toBe('circle.form');
    for (const bad of ['95,186 5', '26,185 5']) expect(circleFault(bad)?.reason, bad).toBe('circle.earth');
    expect(marks(withArea('<circle>banana</circle>'), 'WHERE-3')).toEqual(['mend circle.form']);
  });
  it('a polygon needs three places, and longitude ends at 180', () => {
    expect(polygonFault('1,1 1,1 1,1 1,1')?.reason).toBe('shape.same');
    expect(polygonFault('1,1 2,2 1.0,1.0 1,1')?.reason).toBe('shape.same');
    expect(polygonFault('1,1 2,185 3,3 1,1')?.reason).toBe('shape.earth');
    expect(polygonFault('1,1 2,180 3,3 1,1')).toBeUndefined();
  });
});

describe('a file that says no action is needed', () => {
  const none = (xml: string) => xml.replace('</event>', '</event><responseType>None</responseType>');
  it('is still asked when it ends and what to do', () => {
    const xml = none(
      cap({
        instruction: '',
        headline: 'District Office Araria: Flood in Araria.',
        expires: '2026-12-23T08:00:00+05:30',
      }),
    );
    expect(marks(xml, 'WHEN-1')).toEqual(['mend end.before-sent']);
    expect(marks(xml, 'DO-1')).toEqual(['ask do.said-none']);
  });
  it('is not asked when the words do say what to do, or when it is over', () => {
    expect(marks(none(cap()), 'DO-1')).toEqual([]);
    const over = cap({ instruction: '', headline: 'District Office Araria: Flood in Araria is over.' });
    expect(marks(none(over).replace('>None<', '>AllClear<'), 'DO-1')).toEqual([]);
  });
});

it('counts only the checks that had something to look at', () => {
  expect(checksThatApply(proofread(cap()).outcomes)).toBe(13);
  expect(checksThatApply(proofread('Heavy rain in Araria until 6 pm. Stay indoors.').outcomes)).toBe(9);
});

it('one vague and one named area is enough to know the place', () => {
  const two = cap({ headline: 'District Office Araria: Flood until 4 pm today. Move away now.' }).replace(
    '</info>',
    '<area><areaDesc>4 districts of the State</areaDesc></area></info>',
  );
  expect(marks(two, 'WHERE-2')).toEqual([]);
});

it('an action that starts in the second message is noted', () => {
  const long = `SDMA: ${'Heavy rain and flood in Araria until 6 pm. '.repeat(4)}Move to higher ground now.`;
  const proof = proofread(long);
  expect(proof.phones[0]?.sms.parts).toHaveLength(2);
  expect(proof.marks.find((m) => m.check === 'DO-2')).toMatchObject({
    reason: 'do.late',
    values: { k: 2, n: 2 },
  });
});

describe('blanks nobody filled in, however they are written', () => {
  const shapes = [
    '{#var#}',
    '<time>',
    '<date>',
    '%TIME%',
    '#time#',
    'TBC',
    'TBA',
    '........',
    '……',
    '[time]',
    '[ ]',
    '____',
    '(name of time)',
    'XXXX',
  ];
  for (const blank of shapes)
    it(blank, () => {
      const text = `Flash flood warning for Tilwara until ${blank}. Move to higher ground now. SDMA`;
      const gaps = findGaps(text, 'en');
      expect(gaps.map((g) => g.kind)).toEqual(['time']);
      expect(gaps[0]?.shown.startsWith(blank)).toBe(true);
      expect(
        proofread(text)
          .marks.filter((m) => m.weight === 'mend')
          .map((m) => m.check),
      ).toEqual(['WHERE-1']);
    });
  it('the place and the sender too', () => {
    expect(findGaps('<agency>: flood in {#var#} until 6 pm', 'en').map((g) => g.kind)).toEqual([
      'sender',
      'place',
    ]);
    expect(findGaps('{#var#}: बाढ़ {#var#} में, {#var#} बजे तक', 'hi').map((g) => g.kind)).toEqual([
      'sender',
      'place',
      'time',
    ]);
  });
  it('does not take ordinary writing for a blank', () => {
    for (const text of [
      'Stay safe #flood #rain #sdma',
      'Winds 40-50% higher, 60 % humidity',
      'Rain in Araria... stay indoors',
      '<b>Flood</b> in Araria<br>now',
      '[Level III] warning',
      ['Write to <office', 'example.org>'].join('@'),
    ])
      expect(findGaps(text, 'en'), text).toEqual([]);
  });
  it('and a blank is not called web code', () => {
    const codes = (text: string) => readAlert(text).notices.map((n) => n.code);
    expect(codes('Flood until <time> in <area>')).toEqual([]);
    expect(codes('<b>Flood</b> until 6 pm'.replace('<b>', 'A <b>'))).toEqual(['web-code']);
    expect(codes('Flood &amp; rain')).toEqual(['web-code']);
  });
});
