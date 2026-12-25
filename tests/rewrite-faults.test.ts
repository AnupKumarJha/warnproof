/**
 * The faults that a second reviewer found on 25 December 2026, each with other alerts, dangers and words than the ones
 * it was seen with.
 */
import { describe, expect, it } from 'vitest';
import { compareRewrite, explainFact, type FactKind } from '../src/core/index.ts';

const SENT = '2026-12-23T14:00:00-06:00';
/** Wednesday 23 December, in the Central zone. The dayless clock at the end is what once made every day "known". */
const wind =
  'High Wind Watch until 11 PM CST Thursday.\n\n* WHAT...Gusts up to 60 mph possible.\n\n* WHEN...From 9 AM to 11 PM CST Thursday.\n\n* WHERE...Dunn, Pierce and Polk Counties in Wisconsin.\n\nThe next update is due at 8:15 PM.';
const flood =
  'Flood Warning until 9 PM CST Wednesday.\n\n* WHEN...From 3 PM this afternoon to 9 PM CST this evening.\n\n* WHERE...Dunn and Pierce Counties in Wisconsin.';

const facts = (rewrite: string, language: string, official: string) =>
  compareRewrite(official, rewrite, { language, sent: SENT }).facts;
const say = (kind: FactKind, rewrite: string, language = 'en', official = wind) =>
  facts(rewrite, language, official)
    .filter((f) => f.kind === kind)
    .map((f) => `${f.outcome} ${f.reason}`)
    .join(', ');
const strange = (rewrite: string, official = wind) =>
  facts(rewrite, 'en', official)
    .filter((f) => f.reason === 'place.new')
    .map((f) => f.values.said);

describe('a text that says there is no alert', () => {
  it.each([
    ['en', 'No high wind watch is in effect for Dunn County.'],
    ['en', 'There are no wind watches for Pierce County tonight.'],
    ['en', 'Dunn County does not have a high wind watch.'],
    ['en', "The high wind watch isn't active in Polk County."],
    ['en', 'Forecasters have not posted a high wind watch.'],
    ['en', 'The Weather Service decided against issuing a high wind watch.'],
    ['en', 'Neither a high wind watch nor a warning is in force.'],
    ['en', 'Pierce County is not included in the high wind watch.'],
    ['en', 'Polk County lies outside the high wind watch.'],
    ['es', 'No hay ninguna vigilancia de vientos fuertes.'],
    ['es', 'La vigilancia de vientos fuertes no está en vigor.'],
    ['es', 'No se ha emitido una vigilancia de vientos fuertes para Dunn.'],
    ['hi', 'डन काउंटी में तेज़ हवा की कोई वॉच जारी नहीं की गई है।'],
    ['hi', 'हाई विंड वॉच लागू नहीं है।'],
  ])('%s: %s', (language, rewrite) => {
    const [level] = facts(rewrite, language, wind).filter((f) => f.kind === 'level');
    expect(`${level?.outcome} ${level?.reason} ${level?.weight}`).toBe('changed level.denied mend');
    for (const words of ['en', 'hi'] as const)
      expect(explainFact(level as NonNullable<typeof level>, words)).not.toMatch(/[{}]|undefined|^$/);
  });
  it.each([
    ['en', 'The high wind watch does not end until 11 p.m. Thursday.'],
    ['en', 'Do not take the high wind watch lightly.'],
    ['en', 'This is not just any high wind watch.'],
    ['en', 'Not only Dunn County is under a high wind watch.'],
    ['en', 'No school on Thursday: a high wind watch is in effect.'],
    ['en', 'Dunn County has not had a high wind watch like this in years.'],
    ['en', 'There is no doubt about it, a high wind watch is in effect.'],
    ['es', 'Vigilancia de vientos fuertes: no salga de casa.'],
    ['es', 'La vigilancia de vientos fuertes no termina hasta el jueves a las 11 p. m.'],
    ['hi', 'हाई विंड वॉच लागू है। बाहर न निकलें।'],
    ['hi', 'हाई विंड वॉच गुरुवार रात 11 बजे से पहले खत्म नहीं होगी।'],
  ])('a "not" that denies something else, %s: %s', (language, rewrite) => {
    expect(say('level', rewrite, language)).toMatch(/^kept/);
  });
  it('no alert elsewhere beside the one that runs is at most a question', () => {
    const [level, also] = facts(
      'A high wind watch is in effect for Dunn County. There is no high wind watch for Eau Claire County.',
      'en',
      wind,
    ).filter((f) => f.kind === 'level');
    expect(level?.reason).toBe('level.kept');
    expect(also?.weight).not.toBe('mend');
  });
  it('no alert in a place of the official list counts, whatever else is said', () => {
    expect(
      say(
        'level',
        'A high wind watch is in effect for Dunn County. No high wind watch is in effect for Polk County.',
      ),
    ).toContain('changed level.denied');
  });
});

describe('a day that stands before the hours', () => {
  const both = (rewrite: string, language = 'en') =>
    `${say('start', rewrite, language)} | ${say('end', rewrite, language)}`;
  it.each([
    ['en', 'On Thursday, a high wind watch runs from 9 a.m. to 11 p.m.'],
    ['en', 'THURSDAY: High wind watch, 9 a.m. to 11 p.m.'],
    ['en', 'Thursday’s high wind watch lasts from 9 a.m. until 11 p.m.'],
    ['en', 'Tomorrow a high wind watch is in effect between 9 a.m. and 11 p.m.'],
    ['es', 'Mañana habrá una vigilancia de vientos fuertes de 9 a. m. a 11 p. m.'],
    ['es', 'El jueves rige una vigilancia de vientos fuertes desde las 9 a. m. hasta las 11 p. m.'],
    ['hi', 'गुरुवार को सुबह 9 बजे से रात 11 बजे तक तेज़ हवा की वॉच है।'],
  ])('the right one, %s: %s', (language, rewrite) => {
    expect(both(rewrite, language)).toBe('kept start.kept | kept end.kept');
  });
  it.each([
    ['en', 'On Friday, a high wind watch runs from 9 a.m. to 11 p.m.'],
    ['en', 'SATURDAY: High wind watch, 9 a.m. to 11 p.m.'],
    ['en', 'Friday’s high wind watch lasts from 9 a.m. until 11 p.m.'],
    ['en', 'Today a high wind watch is in effect between 9 a.m. and 11 p.m.'],
    ['es', 'Hoy hay una vigilancia de vientos fuertes de 9 a. m. a 11 p. m.'],
    ['es', 'El sábado rige una vigilancia de vientos fuertes desde las 9 a. m. hasta las 11 p. m.'],
    ['hi', 'शुक्रवार को सुबह 9 बजे से रात 11 बजे तक तेज़ हवा की वॉच है।'],
  ])('a wrong one, %s: %s', (language, rewrite) => {
    expect(both(rewrite, language)).toBe('changed start.day | changed end.day');
  });
  it('the day of something else is not taken for it', () => {
    expect(
      both('Rain falls on Wednesday. Then a high wind watch runs from 9 a.m. to 11 p.m. Thursday.'),
    ).toBe('kept start.kept | kept end.kept');
  });
  it('a clock without a day in the official text vouches for no day', () => {
    expect(say('time', 'High wind watch until 11 p.m. Thursday. An update is due at 8:15 p.m.')).toBe('');
    expect(say('time', 'High wind watch until 11 p.m. Thursday. An update is due at 8:20 p.m.')).toContain(
      'time.new',
    );
  });
});

describe('Spanish hours', () => {
  it.each([
    ['Aviso de inundación hasta las 9 de esta noche.', 'kept end.kept'],
    ['Aviso de inundación desde las 3 de esta tarde hasta las nueve de esta noche.', 'kept end.kept'],
    ['Aviso de inundación hoy, de 3 de la tarde a 9 de la noche.', 'kept end.kept'],
    ['Aviso de inundación hoy de 3 a 9 de la noche.', 'kept end.kept'],
    ['Aviso de inundación el miércoles 23, de las 15 a las 21 horas.', 'kept end.kept'],
    ['Aviso de inundación hasta las 8 de esta noche.', 'changed end.clock'],
    ['Aviso de inundación hasta las ocho y media de esta noche.', 'changed end.clock'],
    ['Aviso de inundación el jueves, de 3 de la tarde a 9 de la noche.', 'changed end.day'],
    ['Aviso de inundación el 24 de diciembre de 3 de la tarde a 9 de la noche.', 'changed end.day'],
  ])('%s', (rewrite, expected) => {
    expect(say('end', rewrite, 'es', flood)).toBe(expected);
  });
  it('the start is read as well', () => {
    const start = (hours: string) => say('start', `Vigilancia de vientos fuertes ${hours}.`, 'es');
    expect(start('desde las 9 de la mañana hasta las 11 de la noche del jueves')).toBe('kept start.kept');
    expect(start('el jueves de 9 de la mañana a 11 de la noche')).toBe('kept start.kept');
    expect(start('el jueves de 7 de la mañana a 11 de la noche')).toBe('changed start.clock');
    expect(start('desde las 7 de esta noche')).toMatch(/^changed start/);
  });
  it('a number of things is no hour', () => {
    expect(say('time', 'Las 9 escuelas de Dunn cierran por la tarde.', 'es')).toBe('');
    expect(say('time', 'De 3 a 5 pulgadas de lluvia esta noche.', 'es')).toBe('');
  });
});

describe('advice about warnings, in a Watch', () => {
  it.each([
    'Make sure you have several ways to get warnings overnight.',
    'Keep a weather radio on for warnings.',
    'Sign up for wind warnings from your county.',
    'Check back for warnings on Thursday.',
    'A watch means high wind is possible. A warning means it is happening.',
    'A watch is one step below a warning.',
    'It could be upgraded to a high wind warning.',
    'No high wind warning has been issued, only the watch.',
    'Be ready to act if a warning is issued.',
  ])('%s', (advice) => {
    const levels = facts(
      `High wind watch until 11 p.m. Thursday in Dunn County. ${advice}`,
      'en',
      wind,
    ).filter((f) => f.kind === 'level');
    expect(levels[0]?.reason).toBe('level.kept');
    expect(levels.filter((f) => f.weight === 'mend')).toEqual([]);
  });
  it.each([
    ['es', 'Vigilancia de vientos fuertes hasta el jueves. Tenga más de una forma de recibir avisos.'],
    ['es', 'Vigilancia de vientos fuertes hasta el jueves. Siga atento a los avisos.'],
  ])('%s: %s', (language, rewrite) => {
    expect(facts(rewrite, language, wind).filter((f) => f.kind === 'level' && f.weight === 'mend')).toEqual(
      [],
    );
  });
  it.each([
    'A high wind warning is in effect until 11 p.m. Thursday.',
    'Dunn County gets a high wind warning until 11 p.m. Thursday.',
    'Heed the high wind warning that runs until 11 p.m. Thursday.',
    'The high wind warning ends at 11 p.m. Thursday. Stay tuned for warnings.',
  ])('a false Warning is still found: %s', (rewrite) => {
    expect(say('level', rewrite)).toMatch(/^changed level.changed/);
  });
});

describe('states in the short forms of newspapers', () => {
  const south =
    'Tornado Watch until 9 PM CST Wednesday for Lee County in Alabama and Troup County in Georgia. The Tennessee River and Tucson, Arizona are mentioned.';
  it.each([
    ['Tornado watch until 9 p.m. for Lee County, Ala., and Troup County, Ga.', []],
    ['LEE COUNTY, Ala. (AP) Tornado watch until 9 p.m.', []],
    ['Tornado watch until 9 p.m. near Tucson, Ariz.', []],
    ['Tornado watch until 9 p.m. for Lee County, Tenn.', []],
    ['Tornado watch until 9 p.m. for Lee County, Ala., and Troup County, Okla.', ['Okla']],
    ['Tornado watch until 9 p.m. for Lee County, Mo.', ['Mo']],
    ['A Tornado Watch covers Lee County, Neb., until 9 p.m.', ['Neb']],
    ['Tornado watch until 9 p.m. for Lee County, Ga.', []],
  ])('%s', (rewrite, expected) => {
    expect(strange(rewrite, south)).toEqual(expected);
  });
  it.each([
    'Pa.',
    'Ore.',
    'Mich.',
    'Mont.',
    'Neb.',
    'Nev.',
    'N.M.',
    'S.C.',
    'W.Va.',
    'Conn.',
    'Ill.',
    'Wis.',
  ])('the official text need not name the state of its own counties: %s', (short) => {
    const names = { 'Pa.': 'Pennsylvania', 'Ore.': 'Oregon', 'Mich.': 'Michigan', 'Mont.': 'Montana' };
    const more = { 'Neb.': 'Nebraska', 'Nev.': 'Nevada', 'N.M.': 'New Mexico', 'S.C.': 'South Carolina' };
    const last = {
      'W.Va.': 'West Virginia',
      'Conn.': 'Connecticut',
      'Ill.': 'Illinois',
      'Wis.': 'Wisconsin',
    };
    const name = ({ ...names, ...more, ...last } as Record<string, string>)[short];
    const official = `Flood Watch until 9 PM CST Wednesday for Grant County in ${name}.`;
    expect(strange(`Flood watch until 9 p.m. for Grant County, ${short}`, official)).toEqual([]);
  });
});

describe('one end in the clocks of two zones', () => {
  const two = 'Ice Storm Warning until 6 PM CST Thursday.\n\n* WHEN...From 6 AM to 6 PM CST Thursday.';
  it.each([
    ['7 p.m. Eastern (6 p.m. Central) Thursday', 'kept end.kept'],
    ['7 p.m. ET/6 p.m. CT Thursday', 'kept end.kept'],
    ['6 p.m. Central, 5 p.m. Mountain on Thursday', 'kept end.kept'],
    ['7 p.m. Eastern (6 p.m. Central) Friday', 'changed end.day'],
    ['8 p.m. Eastern (7 p.m. Central) Thursday', 'changed end.clock'],
  ])('%s', (hours, expected) => {
    expect(say('end', `Ice storm warning until ${hours}.`, 'en', two)).toBe(expected);
  });
  it('two clocks that are not one moment do not pass', () => {
    expect(
      facts('Ice storm warning until 6 p.m. Eastern (6 p.m. Central) Thursday.', 'en', two),
    ).toContainEqual(expect.objectContaining({ weight: 'mend' }));
  });
});

describe('a date at the start of the text', () => {
  const amounts = (rewrite: string) => say('amount', rewrite, 'en', flood);
  it.each([
    'Dec. 23: Flood warning until 9 p.m. in Dunn County.',
    'Wednesday, Dec. 23 - Flood warning until 9 p.m. in Dunn County.',
    '12/23: Flood warning until 9 p.m. in Dunn County.',
    'December 23rd: Flood warning until 9 p.m. in Dunn County.',
    '23 December. Flood warning until 9 p.m. in Dunn County.',
    'Flood warning on 14th Avenue until 9 p.m.',
  ])('is no amount: %s', (rewrite) => {
    expect(amounts(rewrite)).toBe('');
  });
  it('is compared as a day', () => {
    expect(say('end', 'Dec. 23: Flood warning until 9 p.m. in Dunn County.', 'en', flood)).toBe(
      'kept end.kept',
    );
    expect(say('end', 'Dec. 26: Flood warning until 9 p.m. in Dunn County.', 'en', flood)).toBe(
      'changed end.day',
    );
  });
  it('a number that is no date is still an amount', () => {
    expect(amounts('24 inches of rain. Flood warning until 9 p.m.')).toContain('amount.new');
  });
});
