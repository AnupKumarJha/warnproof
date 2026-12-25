import { describe, expect, it } from 'vitest';
import { hazardIn, proofread, proofreadAlert, readAlert } from '../src/core/index.ts';
import { withTwins } from '../src/web/repair/edits.ts';
import { bytesOf, cap } from './helpers.ts';

const marks = (input: string, check: string) =>
  proofread(input)
    .marks.filter((m) => m.check === check)
    .map((m) => `${m.info} ${m.weight} ${m.reason}`);
const HINDI = 'जिला कार्यालय अररिया: अररिया में आज 4 बजे तक बाढ़।';
const second = (
  headline: string,
  more: { expires?: string; code?: string; area?: string; event?: string } = {},
) =>
  `<info><language>hi</language><category>Met</category><event>${more.event ?? 'बाढ़'}</event><urgency>Expected</urgency><severity>Severe</severity><certainty>Likely</certainty><expires>${more.expires ?? '2026-12-24T18:00:00+05:30'}</expires><headline>${headline}</headline><area><areaDesc>${more.area ?? 'अररिया ज़िला'}</areaDesc>${more.code ? `<geocode><valueName>code</valueName><value>${more.code}</value></geocode>` : ''}</area></info>`;

describe('two languages of one file', () => {
  it('with different ends are marked, and the other comparisons still run', () => {
    expect(marks(cap({}, second(HINDI)), 'LANG-2')).toEqual(['1 mend ends.differ', '1 mend do.one-language']);
    expect(marks(cap({}, second(HINDI, { code: '1' })), 'LANG-2')).toContain('1 mend ends.differ');
  });
  it('about another place are not compared, and that is said', () => {
    const proof = proofread(cap({}, second(HINDI, { code: '2' })));
    expect(proof.outcomes.filter((o) => o.check === 'LANG-2').map((o) => o.outcome)).toEqual([
      'not judged',
      'not judged',
    ]);
  });
  it('a number that only the second language has is found', () => {
    const proof = proofread(cap({}, second(`${HINDI} 7 गाँव।`)));
    expect(proof.marks.find((m) => m.reason === 'numbers.differ')?.values).toMatchObject({
      onlyA: '',
      onlyB: '7',
    });
  });
});

describe('two languages pasted together', () => {
  const english = 'Flash flood warning for Tilwara until 6 am. Move to higher ground now. SDMA';
  const hindi = 'तिलवाड़ा में सुबह 8 बजे तक अचानक बाढ़। सतर्क रहें। एसडीएमए';
  it('become two blocks that are checked one by one and against each other', () => {
    const proof = proofread(`${english}\n\n${hindi}`);
    expect(proof.reading.alert?.infos.map((i) => [i.language, i.headline])).toEqual([
      ['en', english],
      ['hi', hindi],
    ]);
    expect(proof.phones[0]?.sms.encoding).toBe('GSM-7');
    expect(proof.marks.filter((m) => m.weight !== 'note').map((m) => `${m.info} ${m.reason}`)).toEqual([
      '1 do.general',
      '1 do.one-language',
      '1 numbers.differ',
    ]);
  });
  it('stay one when the second is only a name, or when the person names the language', () => {
    const count = (text: string, language?: string) =>
      readAlert(text, language ? { language } : {}).alert?.infos.length;
    expect(count(`${hindi}\nIMD, SDMA 112`)).toBe(1);
    expect(count(`SDMA: ${hindi}`)).toBe(1);
    expect(count(`${english}\n\n${hindi}`, 'hi')).toBe(1);
  });
});

describe('who is speaking, in Hindi', () => {
  const flood = 'तिलवाड़ा में शाम 6 बजे तक बाढ़। तुरंत ऊंचे स्थान पर जाएं।';
  for (const name of ['उत्तराखंड एसडीएमए', 'आईएमडी', 'डीडीएमए', 'जिलाधिकारी', 'ज़िलाधिकारी', 'कलेक्टर'])
    it(name, () => expect(marks(`${name}: ${flood}`, 'WHO-1')).toEqual([]));
  it('the police somebody should listen to are not the sender', () => {
    expect(marks(`${flood} पुलिस के निर्देशों का पालन करें।`, 'WHO-1')).toEqual(['0 ask sender.none']);
    expect(marks('Flood in Purnia until 6 pm. Leave now and follow police instructions.', 'WHO-1')).toEqual([
      '0 ask sender.none',
    ]);
    expect(marks('District Magistrate Purnia: Flood until 6 pm. Leave now.', 'WHO-1')).toEqual([]);
  });
  it.each([
    'ज़िला आपदा प्रबंधन, सुपौल: ',
    'जिला आपदा प्रबन्धन, सुपौल: ',
    'सुपौल आपदा प्रबंधन की ओर से: ',
    'आपदा प्रबंधन विभाग की चेतावनी: ',
  ])('%s', (name) => expect(marks(`${name}${flood}`, 'WHO-1')).toEqual([]));
  it.each(['आपदा प्रबंधन के निर्देश मानें।', 'आपदा प्रबंधन विभाग से संपर्क करें।', 'आपदा प्रबंधन प्राधिकरण की सलाह मानें।'])(
    '"%s" names somebody else',
    (order) => expect(marks(`${flood} ${order}`, 'WHO-1')).toEqual(['0 ask sender.none']),
  );
  it('whatever a person typed as their office counts', () => {
    const { alert } = readAlert(`राहत दल: ${flood}`);
    if (!alert) throw new Error('not read');
    const reasons = (sender?: string) =>
      proofreadAlert(alert, { kind: 'text', ...(sender ? { sender } : {}) }).marks.map((m) => m.reason);
    expect(reasons()).toContain('sender.none');
    expect(reasons('राहत दल')).not.toContain('sender.none');
  });
});

it('one end time for both languages: changing it in one changes its twin', () => {
  const { alert } = readAlert(bytesOf('landslide.cap'));
  if (!alert) throw new Error('not read');
  const value = '2026-12-15T09:30:00-00:00';
  expect(withTwins(alert, { info: 0, field: 'expires', value })).toEqual([
    { info: 0, field: 'expires', value },
    { info: 1, field: 'expires', value },
  ]);
  expect(withTwins(alert, { info: 0, field: 'headline', value: 'x' })).toHaveLength(1);
});

it('names the danger for a heading', () => {
  expect(hazardIn('SDMA: Flash flood warning for Tilwara')).toBe('Flash flood');
  expect(hazardIn('Very heavy snow is likely')).toBe('Very heavy snow');
  expect(hazardIn('तिलवाड़ा में अचानक बाढ़ की चेतावनी')).toBe('अचानक बाढ़');
  expect(hazardIn('Take care')).toBeUndefined();
});

it('ordinary phone writing does not hide the place or the action', () => {
  const text =
    '🌊 *FLASH FLOOD ALERT* Tilwara – Agastyamuni… ‘move to higher ground’ now! Until 6 am 26 Dec. SDMA';
  expect(proofread(text).marks.filter((m) => m.weight !== 'note' && m.check !== 'PHONE-1')).toEqual([]);
  expect(marks('Flood Warning Issued Until 6 pm. Move Away Now. SDMA', 'WHERE-2')).toEqual([
    '0 ask text.no-place',
  ]);
});
