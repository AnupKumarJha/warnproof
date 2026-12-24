import { describe, expect, it } from 'vitest';
import { proofread } from '../src/core/index.ts';
import { hasTime } from '../src/core/time.ts';
import { agrees, endAsTime, impossibleTimes, pastDate, statedEnds } from '../src/core/until.ts';
import { cap } from './helpers.ts';

const reasons = (input: string, check: string, now?: string) =>
  proofread(input, now ? { now } : {})
    .marks.filter((m) => m.check === check)
    .map((m) => `${m.weight} ${m.reason}`);
const first = (text: string) => {
  const [end] = statedEnds(text);
  if (!end) throw new Error(`no end in ${text}`);
  return end;
};

describe('"until" in words', () => {
  // The file ends at 08:00 on 24 December.
  const file = '2026-12-24T08:00:00+05:30';
  const yes = [
    'until 8 am',
    'until 08:00',
    'until 8:00',
    'until 0800 hrs',
    'until 8 AM IST on 24 December',
    'until Thursday, 24 December at 8:00 a.m.',
    'until December 24 at 8:00AM',
    'until 02:30 UTC',
    'until 24 December',
    'until 24/7 further notice until 8 am',
    'सुबह 8 बजे तक',
    '24 दिसंबर सुबह ८ बजे तक',
    '8 बजे तक',
  ];
  const no = [
    'until 23:00',
    'until 8 pm',
    'until 20:00 hrs',
    'until 8 am on 25 December',
    'until noon',
    'until midnight',
    'until 26 December',
    'until 04:30 UTC',
    'शाम 6 बजे तक',
    'रात 8 बजे तक',
    '25 दिसंबर सुबह 8 बजे तक',
  ];
  for (const words of yes) it(`agrees: ${words}`, () => expect(agrees(first(words), file)).toBe(true));
  for (const words of no) it(`differs: ${words}`, () => expect(agrees(first(words), file)).toBe(false));
  it('is not compared when the file writes UTC and the words name no zone', () => {
    expect(agrees(first('until 6 pm'), '2026-12-24T08:00:00-00:00')).toBeUndefined();
    expect(agrees(first('until 6 pm EST'), '2026-12-24T18:00:00-06:00')).toBeUndefined();
  });
  it('is no end when no time follows', () => {
    for (const words of ['until further notice', 'until 3.50 m waves pass', 'up to 60 may fall', 'until 5'])
      expect(statedEnds(words), words).toEqual([]);
  });
  it('gives the end the file would need', () => {
    expect(endAsTime(first('until 23:00'), '2026-12-23T20:00:00+05:30')).toBe('2026-12-23T23:00:00+05:30');
    expect(endAsTime(first('until 6 am'), '2026-12-23T20:00:00+05:30')).toBe('2026-12-24T06:00:00+05:30');
  });
  it('is asked about when the file ends at another time', () => {
    const says = (words: string, expires: string) =>
      reasons(
        cap({ headline: `District Office Araria: Flood in Araria ${words}. Move away now.`, expires }),
        'WHEN-2',
      );
    expect(says('until 23:00', file)).toEqual(['ask clock.differ']);
    expect(says('until 8 pm', file)).toEqual(['ask clock.differ']);
    expect(says('until 8 am', file)).toEqual([]);
    expect(says('until 6 pm, then until 8 am', file)).toEqual([]);
  });
});

describe('times that cannot be', () => {
  it('are found, and real ones are not', () => {
    const odd = (text: string) => impossibleTimes(text).map((o) => o.text);
    expect(odd('Flood until 26 am 31 February.')).toEqual(['until 26 am 31 February']);
    expect(odd('From 13:75 on; ends 30 February')).toEqual(['30 February']);
    expect(odd('Rain at 26 am')).toEqual(['26 am']);
    expect(odd('शाम 6 बजे, 31 फ़रवरी तक')).toHaveLength(1);
    expect(odd('7-30 am, 29 February, 18:00 pm, winds up to 60 may cause damage, 24:00 hrs')).toEqual([]);
  });
  it('are marked in pasted text and in a file', () => {
    expect(reasons('SDMA: Flood in Araria until 26 am 31 February. Move away now.', 'WHEN-1')).toEqual([
      'mend time.impossible',
    ]);
    expect(reasons(cap({ headline: 'Office: Flood in Araria until 26 am. Move away.' }), 'WHEN-1')).toEqual([
      'mend time.impossible',
    ]);
  });
});

describe('a day that has passed', () => {
  const now = '2026-12-25T14:00:00+05:30';
  const past = (text: string) => pastDate(text, now)?.text;
  it('is noticed with and without a year', () => {
    expect(past('until 6 am 26 December 2024')).toBe('26 December 2024');
    expect(past('until 6 am 24 December')).toBe('24 December');
    expect(past('until 6 am 25 December')).toBe('25 December');
    expect(past('24 दिसंबर सुबह 6 बजे तक')).toBe('24 दिसंबर');
  });
  it('is left alone when it is today, later, or only the start', () => {
    for (const text of [
      'until 6 pm 25 December',
      'on 25 December',
      'from 23 December until 6 am 26 December',
      'until 6 am 3 January',
      'until 6 am tomorrow',
    ])
      expect(past(text), text).toBeUndefined();
  });
  it('is asked about in pasted text, and only when the caller gives the time', () => {
    const text = 'SDMA: Flood in Araria until 6 am 26 December 2024. Move away now.';
    expect(reasons(text, 'WHEN-1', now)).toEqual(['ask date.past']);
    expect(reasons(text, 'WHEN-1')).toEqual([]);
  });
});

it('a height, a sum or a pair of coordinates is not a time', () => {
  for (const text of [
    'High waves 3.50 m near Puri',
    '12.45 kg',
    '25.61,85.14',
    '42.75 people',
    'up to 10.25%',
  ])
    expect(hasTime(text), text).toBe(false);
  for (const text of ['at 18.30', 'at 6:30', '3.50 pm']) expect(hasTime(text), text).toBe(true);
  expect(reasons('SDMA: High waves 3.50 m near Puri. Stay off the beach.', 'WHEN-1')).toEqual([
    'ask time.none',
  ]);
});
