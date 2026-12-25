import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  type Alert,
  applyEdits,
  DRAFT_NOTE,
  draftCap,
  draftText,
  type Edit,
  proofread,
  proofreadAlert,
  readAlert,
} from '../src/core/index.ts';
import { bytesOf, cap } from './helpers.ts';

const at = { sent: '2026-12-24T18:00:00+05:30' };
const nasty = fc.oneof(
  fc.string({ unit: 'binary', maxLength: 40 }),
  fc.constantFrom(
    '<status>Actual</status>',
    '</note><status>Actual</status>',
    ']]>',
    'Actual',
    '&lt;status&gt;Actual&lt;/status&gt;',
    '\r\n a',
    'DRAFT x',
    '<!--',
  ),
);
const date = fc.option(fc.oneof(nasty, fc.constant('2026-12-24T20:00:00+05:30')), { nil: undefined });
const pair = fc.tuple(nasty, nasty);
const area = fc.record({
  desc: nasty,
  polygons: fc.array(nasty, { maxLength: 2 }),
  circles: fc.array(nasty, { maxLength: 1 }),
  geocodes: fc.array(pair, { maxLength: 2 }),
  altitude: fc.option(nasty, { nil: undefined }),
  ceiling: fc.option(nasty, { nil: undefined }),
});
const info = fc.record({
  index: fc.constant(0),
  language: fc.oneof(nasty, fc.constantFrom('en', 'hi', 'PN')),
  languageDeclared: fc.boolean(),
  event: nasty,
  responseTypes: fc.array(fc.oneof(nasty, fc.constant('Avoid')), { maxLength: 2 }),
  urgency: nasty,
  severity: nasty,
  certainty: nasty,
  effective: date,
  onset: date,
  expires: date,
  senderName: nasty,
  headline: nasty,
  description: nasty,
  instruction: nasty,
  web: nasty,
  contact: nasty,
  parameters: fc.array(fc.tuple(fc.oneof(nasty, fc.constant('CMAMtext')), nasty), { maxLength: 3 }),
  areas: fc.array(area, { maxLength: 2 }),
  categories: fc.option(fc.array(fc.oneof(nasty, fc.constant('Met')), { maxLength: 2 }), { nil: undefined }),
  resources: fc.option(
    fc.array(fc.record({ description: nasty, mimeType: nasty, size: nasty, uri: nasty }), { maxLength: 1 }),
    { nil: undefined },
  ),
});
const anyAlert: fc.Arbitrary<Alert> = fc
  .record({
    identifier: nasty,
    sender: nasty,
    sent: nasty,
    status: fc.oneof(nasty, fc.constant('Actual')),
    msgType: fc.oneof(nasty, fc.constant('Update')),
    scope: nasty,
    references: nasty,
    note: fc.option(nasty, { nil: undefined }),
    codes: fc.option(fc.array(nasty, { maxLength: 2 }), { nil: undefined }),
    infos: fc.array(info, { maxLength: 3 }),
  })
  .map((a) => ({ ...a, infos: a.infos.map((i, index) => ({ ...i, index })) }));
const field = fc.constantFrom<Edit['field']>(
  ...([
    'phone',
    'headline',
    'description',
    'instruction',
    'area',
    'expires',
    'language',
    'altitude',
    'ceiling',
  ] as const),
);

describe('a draft', () => {
  it('is always valid CAP 1.2, always has status Draft, and never another one, whatever goes in', async () => {
    await fc.assert(
      fc.property(
        anyAlert,
        fc.array(fc.record({ field, value: nasty }), { maxLength: 4 }),
        (alert, changes) => {
          const edits = alert.infos.flatMap((_, k) => changes.map((c) => ({ ...c, info: k })));
          const xml = draftCap(applyEdits(alert, edits), at);
          expect(xml.match(/<status>[^<]*<\/status>/g)).toEqual(['<status>Draft</status>']);
          const again = readAlert(xml);
          // A shape nobody can draw stays in the draft and is reported, so that a person sees it.
          expect(again.faults.filter((f) => !/<(?:polygon|circle|addresses)>/.test(f.message))).toEqual([]);
          expect(again.schemaValid).toBe(true);
          expect(again.alert?.status).toBe('Draft');
          expect(again.alert?.note).toContain(DRAFT_NOTE);
          expect(again.alert?.identifier).toMatch(/^DRAFT-/);
          for (const i of again.alert?.infos ?? []) {
            expect(i.headline).toMatch(/^DRAFT/);
            expect(proofreadAlert(again.alert as Alert).phones[i.index]?.text).toMatch(/^DRAFT/);
          }
          // Drafting a draft changes nothing more.
          expect(draftCap(again.alert as Alert, at)).toBe(xml);
        },
      ),
      { numRuns: 1500 },
    );
  });
  it('keeps everything the original said', () => {
    for (const name of [
      'flash-flood.cap',
      'oasis/a2-severe-thunderstorm.cap',
      'oasis/a4-amber.cap',
      'google/canada.cap',
    ]) {
      const before = readAlert(bytesOf(name)).alert as Alert;
      const after = readAlert(draftCap(before, at)).alert as Alert;
      const plain = (a: Alert) => ({
        ...a,
        identifier: '',
        sent: '',
        status: '',
        note: '',
        infos: a.infos.map((i) => ({
          ...i,
          headline: i.headline.replace(/^DRAFT /, ''),
          languageDeclared: true,
          parameters: i.parameters.map(([n, v]) => [n, v.replace(/^DRAFT /, '')]),
        })),
      });
      expect(plain(after), name).toEqual({ ...plain(before) });
    }
  });
  it('drops the signature, which no longer fits the words', () => {
    const signed = readAlert(bytesOf('google/canada_signed.cap'));
    expect(signed.signed).toBe(true);
    const draft = readAlert(draftCap(signed.alert as Alert, at));
    expect(draft).toMatchObject({ signed: false, validCap: true });
  });
  it('refuses a time that CAP would refuse, because the time is written into the file', () => {
    const alert = readAlert(cap()).alert as Alert;
    for (const sent of ['', 'now', '2026-12-24T18:00:00Z', '</sent><status>Actual</status>'])
      expect(() => draftCap(alert, { sent })).toThrow(RangeError);
  });
  it('as text begins with a line that says it was not sent', () => {
    const alert = readAlert('Flood in Araria. Move to higher ground.').alert as Alert;
    expect(draftText(alert, 0)).toBe('DRAFT, NOT SENT\n\nFlood in Araria. Move to higher ground.\n');
    expect(draftText(alert, 0, 'Other words')).toBe('DRAFT, NOT SENT\n\nOther words\n');
    expect(() => draftText(alert, 1)).toThrow(RangeError);
  });
  it('from pasted text becomes a valid file too', () => {
    const alert = readAlert('Flood in Araria. Move to higher ground.').alert as Alert;
    expect(readAlert(draftCap(alert, at)).validCap).toBe(true);
  });
});

describe('repairs', () => {
  const invented = () => readAlert(bytesOf('landslide.cap')).alert as Alert;
  it('leave the original untouched', () => {
    const alert = invented();
    const copy = structuredClone(alert);
    applyEdits(alert, [
      { info: 0, field: 'headline', value: 'x' },
      { info: 0, field: 'area', value: 'y' },
    ]);
    expect(alert).toEqual(copy);
  });
  it('turn the opening example into an alert with nothing to mend', () => {
    const headline =
      'Regional Emergency Office: Landslides are likely around Easton and Weston for the next 6 hours. Stay off the hill roads.';
    const area = 'Easton, Weston, Northfield and Southfield districts';
    const mended = applyEdits(invented(), [
      { info: 0, field: 'headline', value: headline },
      { info: 0, field: 'instruction', value: 'Stay off the hill roads. Move away from steep slopes.' },
      { info: 0, field: 'area', value: area },
    ]);
    const { marks } = proofreadAlert(mended);
    expect(marks.filter((m) => m.info === 0 && m.weight !== 'note')).toEqual([]);
    const draft = proofread(draftCap(mended, at));
    expect(draft.reading.validCap).toBe(true);
    expect(draft.phones[0]?.text).toBe(`DRAFT ${headline}`);
  });
  it('to the phone text go where the phone reads it', () => {
    const flood = readAlert(bytesOf('flash-flood.cap')).alert as Alert;
    const us = applyEdits(flood, [{ info: 0, field: 'phone', value: 'New words' }]);
    expect(us.infos[0]?.headline).toBe(flood.infos[0]?.headline);
    expect(proofreadAlert(us).phones[0]).toMatchObject({ text: 'New words', source: 'CMAMlongtext' });
    const plain = applyEdits(invented(), [{ info: 1, field: 'phone', value: 'New words' }]);
    expect(plain.infos[1]?.headline).toBe('New words');
  });
  it('can add an area, remove an end and correct a height', () => {
    const alert = { ...invented() };
    alert.infos = alert.infos.map((i) => ({ ...i, areas: [] }));
    const next = applyEdits(alert, [
      { info: 0, field: 'area', value: 'Araria' },
      { info: 0, field: 'altitude', value: '8530' },
      { info: 0, field: 'expires', value: '' },
    ]);
    expect(next.infos[0]?.areas).toEqual([
      { desc: 'Araria', polygons: [], circles: [], geocodes: [], altitude: '8530' },
    ]);
    expect(next.infos[0]?.expires).toBeUndefined();
  });
  it('refuse a block or an area that is not there', () => {
    expect(() => applyEdits(invented(), [{ info: 7, field: 'headline', value: '' }])).toThrow(RangeError);
    expect(() => applyEdits(invented(), [{ info: 0, field: 'area', area: 3, value: '' }])).toThrow(
      RangeError,
    );
  });
});
