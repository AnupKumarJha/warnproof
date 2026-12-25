/** Did the warning survive the rewrite? One alert, many ways to say it. */
import { describe, expect, it } from 'vitest';
import examples from '../data/rewrite/examples.json';
import read from '../data/rewrite/read-pairs.json';
import { compareRewrite, explainFact, type FactKind, type RewriteOptions } from '../src/core/index.ts';
import { aiRun } from '../src/proof/ai-rewrites.ts';
import { BY_HAND, MARKED } from '../src/proof/groups/rewrites.ts';
import { handRun } from '../src/proof/handwritten.ts';
import { changedIn, usAlerts } from '../src/proof/pairs.ts';
import { type Plant, plantedRun } from '../src/proof/planted.ts';
import { cap } from './helpers.ts';

const alert = (fields: Partial<Record<string, string>> = {}, ends = '2026-12-25T10:00:00-08:00') =>
  cap(
    {
      language: 'en-US',
      event: 'Winter Storm Warning',
      sent: '2026-12-23T11:42:00-08:00',
      expires: '2026-12-24T00:00:00-08:00',
      senderName: 'NWS Example',
      headline: 'Winter Storm Warning issued December 23 at 11:42AM PST until December 25 at 10:00AM PST',
      description:
        '* WHAT...Heavy snow. Accumulations of 10 to 20 inches. Winds gusting as high as 70 mph.\n\n* WHEN...From 4 PM Thursday to 10 AM PST Friday.',
      instruction: 'Do not travel. Road conditions are at 5 1 1.',
      areaDesc:
        'Lassen; Plumas; Sierra; Nevada County; Placer; El Dorado; Alpine; Mono; Butte; Shasta; Modoc; Siskiyou',
      ...fields,
    },
    ends ? `<parameter><valueName>eventEndingTime</valueName><value>${ends}</value></parameter>` : '',
  ).replace('<expires>', `<onset>${fields.onset ?? '2026-12-24T16:00:00-08:00'}</onset><expires>`);

/** "changed end.clock" for one kind of fact, or undefined when nothing is said about it. */
const found = (kind: FactKind, rewrite: string, official = alert(), options: RewriteOptions = {}) =>
  compareRewrite(official, rewrite, options)
    .facts.filter((f) => f.kind === kind)
    .map((f) => `${f.outcome} ${f.reason}`)
    .join(', ');
const table = (kind: FactKind, rows: [rewrite: string, expected: string][], official?: string) =>
  it.each(rows)('%s', (rewrite, expected) => {
    expect(found(kind, rewrite, official)).toBe(expected);
  });

describe('level', () => {
  table('level', [
    ['A winter storm warning is in effect.', 'kept level.kept'],
    ['WINTER STORM WARNING for the Sierra', 'kept level.kept'],
    ['The warning ends on Friday.', 'kept level.kept'],
    ['A winter storm watch is in effect.', 'changed level.changed'],
    ['Winter weather advisory until Friday', 'changed level.changed'],
    ['Weather alert for the mountains', 'less exact level.alert'],
    ['Heavy snow is coming. Watch for ice, and watch out for others.', 'left out level.left'],
    ['Heavy snow is coming. In an emergency, call for help.', 'left out level.left'],
    ['The storm may hit without warning.', 'left out level.left'],
    ['Heavy snow is coming. If a warning is issued, stay at home.', 'left out level.left'],
    ['The Winter Storm Warning has been cancelled.', 'changed level.over'],
    [
      'A Winter Storm Warning is in force, and so is a Flood Watch.',
      'kept level.kept, not in the official text level.other',
    ],
    ['The Winter Storm Watch was replaced by a Winter Storm Warning.', 'kept level.kept'],
  ]);
  it('knows which agency uses a Spanish word for what, and calls none of them wrong', () => {
    const say = (rewrite: string, event = 'Winter Storm Warning') => {
      const [fact] = compareRewrite(
        alert({ event, headline: `${event} until December 25 at 10:00AM PST` }),
        rewrite,
        { language: 'es' },
      ).facts;
      return `${fact?.outcome} ${fact?.reason} ${fact?.weight ?? '-'} ${fact ? explainFact(fact) : ''}`;
    };
    expect(say('Aviso de tormenta invernal hasta el viernes.')).toBe(
      'kept level.spanish - The official text says Warning. Yours says "aviso". The US National Weather Service uses it for Warning.',
    );
    expect(say('Advertencia de tormenta invernal')).toMatch(
      /^kept level.spanish-divided ask .*National Weather Service uses it for Advisory\. The FCC, in its alert templates, uses it for Warning\.$/,
    );
    expect(say('Vigilancia de tormenta invernal')).toMatch(
      /^changed level.spanish-other mend .*for Watch.*writes "aviso"/,
    );
    expect(say('Alerta por tormenta invernal')).toMatch(/^less exact level.spanish-alerta ask/);
    expect(say('Vigilancia de tormenta invernal', 'Winter Storm Watch')).toMatch(/^kept level.spanish -/);
    expect(say('Aviso de tormenta invernal', 'Winter Storm Watch')).toMatch(
      /^changed level.spanish-other mend/,
    );
    // "Hasta nuevo aviso" is a time and "servicios de emergencia" are people.
    expect(say('Nieve hasta nuevo aviso. Llame a los servicios de emergencia.')).toMatch(
      /^left out level.left/,
    );
    for (const text of ['Aviso', 'Advertencia', 'Vigilancia', 'Alerta'])
      expect(say(`${text} de tormenta invernal`)).not.toMatch(/wrong|correct|safe/i);
  });
  it('reads the level in Hindi', () => {
    expect(found('level', 'बर्फ़ीले तूफ़ान की चेतावनी शुक्रवार तक')).toBe('kept level.kept');
    const watch = alert({ event: 'Winter Storm Watch', headline: 'Winter Storm Watch' });
    expect(found('level', 'बर्फ़ीले तूफ़ान की चेतावनी शुक्रवार तक', watch)).toBe('less exact level.general');
    expect(found('level', 'विंटर स्टॉर्म वॉर्निंग जारी', watch)).toBe('changed level.changed');
  });
});

describe('until when', () => {
  table('end', [
    ['Snow until 10 AM Friday.', 'kept end.kept'],
    ['Snow until 10 a.m. PST on Friday, Dec. 25.', 'kept end.kept'],
    // The same moment by another clock.
    ['Snow until 11 AM MST Friday.', 'kept end.kept'],
    ['Snow until 1 p.m. Eastern time on Friday.', 'kept end.kept'],
    ['Snow until 10:00 on 25 December.', 'kept end.kept'],
    ['Snow from 4 p.m. Thursday to 10 a.m. Friday.', 'kept end.kept'],
    ['Nieve hasta las 10 de la mañana del viernes.', 'kept end.kept'],
    ['शुक्रवार सुबह 10 बजे तक बर्फ़बारी', 'kept end.kept'],
    ['Snow until Friday.', 'less exact end.wider'],
    ['Snow until Friday morning.', 'less exact end.wider'],
    ['Snow until 10 a.m.', 'less exact end.dayless'],
    ['Snow until 10 AM MST Friday.', 'changed end.zone'],
    // "Mountain Time" is standard time in December.
    ['Snow until 10 a.m. Mountain Time on Friday.', 'changed end.zone'],
    ['Snow until 11 a.m. Mountain Time on Friday.', 'kept end.kept'],
    ['Snow until 10 AM Saturday.', 'changed end.day'],
    ['Snow until 10 PM Friday.', 'changed end.clock'],
    ['Snow until 11 AM Friday.', 'changed end.clock'],
    ['Nieve hasta las 10 de la noche del viernes.', 'changed end.clock'],
    ['Snow until midnight Wednesday night.', 'changed end.message'],
    ['Snow until further notice.', 'changed end.open'],
    ['Snow is coming.', 'left out end.left'],
  ]);
  it('another day is no "other part" of the alert, whatever the words beside it leave open', () => {
    const bare = alert({ description: '* WHEN...Until 1000 AM PST.' });
    expect(found('end', 'Snow until 10 AM PST on December 26.', bare)).toBe('changed end.day');
    const two = alert({
      description:
        '* WHEN...For the Winter Storm Warning, until 10 AM PST Friday. For the Gale Warning, until 10 AM PST Saturday.',
    });
    const mine = 'Winter Storm Warning until 10 AM PST Saturday.';
    expect(found('end', mine, two)).toBe('changed end.day');
  });
  it('midnight and noon count, and midnight may belong to either day', () => {
    const official = alert(
      { headline: 'Winter Storm Warning until midnight PST Thursday night' },
      '2026-12-25T00:00:00-08:00',
    );
    for (const text of [
      'midnight Thursday',
      'midnight tonight and tomorrow, that is 12 AM Friday',
      '12 AM Friday',
      '3 AM Eastern Friday',
    ])
      expect(found('end', `Snow until ${text}.`, official), text).toMatch(/^kept|^changed/);
    expect(found('end', 'Snow until 12 AM Friday.', official)).toBe('kept end.kept');
    expect(found('end', 'Snow until midnight Thursday.', official)).toBe('kept end.kept');
    expect(found('end', 'Snow until noon Friday.', official)).toBe('changed end.clock');
  });
  it('an alert without an end stays without one', () => {
    const official =
      'Flood Warning for Example County until further notice. The maximum stage in the 24 hours ending at 4 PM was 12 feet.';
    expect(found('end', 'Flooding in Example County until further notice.', official)).toBe('kept end.kept');
    expect(found('end', 'Flooding in Example County until 9 PM Friday.', official)).toBe(
      'changed end.notice',
    );
  });
  it('the hours of another alert in the same text are not taken for this one', () => {
    const both = alert({
      description:
        'For the Winter Storm Warning, until 10 AM PST Friday. For the High Wind Watch, from Friday evening through Saturday morning.',
    });
    expect(
      found(
        'end',
        'Winter storm warning until 10 a.m. Friday. For the high wind watch, through Saturday morning.',
        both,
      ),
    ).toBe('kept end.kept');
    expect(
      found('end', 'Winter storm warning. For the high wind watch, through Saturday morning.', both),
    ).toMatch(/^left out/);
  });
  it('a line of a sea forecast is no end', () => {
    expect(found('end', 'Winter storm warning.\n.FRI THROUGH SUN...N wind 20 kt.')).toBe('left out end.left');
  });
});

describe('from when, and other times', () => {
  table('start', [
    ['Snow starts at 4 p.m. Thursday.', 'kept start.kept'],
    ['Snow from 5 PM MST Thursday until 10 AM PST Friday.', 'kept start.kept'],
    ['Snow from Thursday afternoon.', 'less exact start.wider'],
    ['Snow from 6 PM Thursday until 10 AM Friday.', 'changed start.clock'],
    ['Snow until 10 AM Friday.', 'left out start.left'],
  ]);
  it('a warning already in force needs no start', () => {
    const official = alert({ onset: '2026-12-23T11:42:00-08:00', description: '' });
    expect(found('start', 'Snow until 10 AM Friday.', official)).toBe('');
  });
  table('time', [
    ['Snow until 10 AM Friday, worst at 7:30 PM Thursday.', 'not in the official text time.new'],
    ['Issued Wednesday at 11:42 a.m. Snow until 10 AM Friday.', ''],
  ]);
});

describe('where', () => {
  table('place', [
    ['Snow in Plumas and Sierra counties.', 'left out place.some'],
    ['Snow is coming.', 'left out place.none'],
    [
      'Lassen, Plumas, Sierra, Nevada, Placer, El Dorado, Alpine, Mono, Butte, Shasta, Modoc and Siskiyou counties',
      'kept place.kept',
    ],
    ['Snow in Plumas and near Fresno.', 'left out place.some, not in the official text place.new'],
  ]);
  it('sees names from the description that are not in the list of areas', () => {
    const official = alert({
      description: 'Heavy snow. Places affected include Truckee, Portola and Chester.',
    });
    expect(found('place', 'Snow in Truckee and Portola.', official)).toBe('left out place.mentioned');
  });
  it('a list of names in a line where most words have a capital', () => {
    const names = (text: string) =>
      compareRewrite(alert(), text)
        .facts.filter((f) => f.reason === 'place.new')
        .map((f) => f.values.said);
    expect(names('Winter Storm Warning for Plumas, Tattnall and Sierra until 4 PM Friday.')).toEqual([
      'Tattnall',
    ]);
    expect(names('Winter Storm Warning for Plumas and Tattnall until 4 PM Friday.')).toEqual(['Tattnall']);
    expect(names('Heavy Snow in Plumas, Schools Closed')).toEqual([]);
  });
  it('says how many', () => {
    const [fact] = compareRewrite(alert(), 'Snow in Plumas, Sierra and Mono counties.').facts.filter(
      (f) => f.kind === 'place',
    );
    expect(fact?.values).toMatchObject({ named: 3, of: 12 });
    expect(fact?.weight).toBe('ask');
    expect(explainFact(fact as NonNullable<typeof fact>)).toBe(
      'Yours names 3 of 12 places. Not named: Lassen, Nevada County, Placer, El Dorado …',
    );
  });
});

describe('how much', () => {
  const only = (rewrite: string) => found('amount', rewrite).replace(', left out amount.some', '');
  it.each([
    ['Winds to 70 mph', 'kept amount.kept'],
    ['Winds to 113 km/h', 'kept amount.converted'],
    ['Winds to 110 km/h', 'kept amount.rounded'],
    ['Winds to 60 mph', 'changed amount.changed'],
    ['Winds to 130 km/h', 'changed amount.changed'],
    ['10 to 20 inches of snow', 'kept amount.kept'],
    ['25 to 51 cm of snow', 'kept amount.converted'],
    ['10 to 30 inches of snow', 'changed amount.changed'],
    ['diez a 20 pulgadas de nieve', 'kept amount.kept'],
    ['Snow for 18 hours', 'left out amount.none'],
    ['Snow for 30 hours', 'left out amount.none, not in the official text amount.duration'],
    ['Snow, with 12,000 homes without power', 'left out amount.none, not in the official text amount.new'],
  ])('%s', (rewrite, expected) => {
    expect(only(rewrite)).toBe(expected);
  });
  it('a height is no wrong version of a depth of snow', () => {
    expect(only('Snow above 6000 feet')).toMatch(/not in the official text amount.new$/);
  });
});

describe('what to do, phone numbers and addresses', () => {
  table('advice', [
    ['Do not travel.', 'kept advice.kept'],
    ['यात्रा न करें।', 'kept advice.kept'],
    ['Stay alert.', 'less exact advice.general'],
    ['Snow is coming.', 'left out advice.left'],
  ]);
  it('repeated from the instruction field in words the lists do not know', () => {
    const own = 'Mariners should alter plans to avoid these hazardous conditions.';
    const official = alert({ instruction: own });
    expect(found('advice', `Gale at sea. ${own}`, official)).toBe('kept advice.kept');
    expect(found('advice', 'Gale at sea.', official)).toBe('left out advice.left');
    const about = alert({
      instruction: 'A Gale Warning means that strong winds are expected.',
      description: '',
    });
    expect(found('advice', 'Gale at sea.', about)).toBe('');
  });
  it('is not judged in Spanish', () => {
    const report = compareRewrite(alert(), 'Aviso de tormenta invernal. No viaje.');
    expect(report.notJudged).toEqual(['advice']);
    expect(report.facts.some((f) => f.kind === 'advice')).toBe(false);
  });
  table('contact', [
    ['Call 511.', 'kept contact.kept'],
    ['Call 5-1-1.', 'kept contact.kept'],
    ['Call 211.', 'changed contact.changed'],
    ['Snow is coming.', 'left out contact.left'],
    [
      'Dial 5 1 1 or see weather.gov/example.',
      'kept contact.kept, not in the official text contact.new-link',
    ],
  ]);
  it('911 is an invention when the official text does not give it', () => {
    expect(found('contact', 'Call 911.', alert({ instruction: 'Do not travel.' }))).toBe(
      'not in the official text contact.new-phone',
    );
  });
});

/** Faults that a reviewer found on 25 December 2026. Each is tried here on another alert than the one it was seen on. */
describe('faults that were found once', () => {
  const wind =
    'High Wind Warning until 4 PM CST Saturday.\n\n* WHAT...Gusts of 45 to 60 mph. Between 2 and 5 inches of snow. Wind chills as low as 15 below zero.\n\n* WHEN...From 6 AM Friday to 4 PM CST Saturday.\n\n* WHERE...Dunn, Pierce, Polk and Barron Counties in Wisconsin.\n\nCall 1...888...5 5 5...0 1 4 2.';
  const say = (kind: FactKind, rewrite: string, official = wind, language = 'en') =>
    found(kind, rewrite, official, { language, sent: '2026-12-24T10:00:00-06:00' });

  it.each([
    ['The warning expires at 4 p.m. Saturday.', 'kept level.kept'],
    ['The high wind warning is due to end, and will be lifted at 4 p.m. Saturday.', 'kept level.kept'],
    ['The high wind warning is lifted Saturday afternoon.', 'kept level.kept'],
    ['The high wind warning will expire at 4 p.m. Saturday.', 'kept level.kept'],
    ['High Wind Warning for gusts over 60 mph', 'kept level.kept'],
    ['The high wind warning was lifted at noon.', 'changed level.over'],
    ['The high wind warning is no longer in effect.', 'changed level.over'],
    ['HIGH WIND WARNING EXPIRED', 'changed level.over'],
  ])('an end is no cancellation: %s', (rewrite, expected) => {
    expect(say('level', rewrite)).toBe(expected);
  });
  it('the end is read from "expires at" and "will be lifted at"', () => {
    expect(say('end', 'The warning expires at 4 p.m. Saturday.')).toBe('kept end.kept');
    expect(say('end', 'The warning will be lifted at 5 p.m. Saturday.')).toBe('changed end.clock');
  });

  it.each([
    ['Wind chills near -15 are likely.', 'kept amount.kept'],
    ['It will feel like –15°F.', 'kept amount.kept'],
    ['Wind chills of 15 degrees are likely.', 'changed amount.changed'],
    ['Gusts of 45-60 mph.', 'kept amount.kept'],
    ['Snow: -2 to 5 inches', 'kept amount.kept'],
  ])('a minus is a minus: %s', (rewrite, expected) => {
    expect(say('amount', rewrite)).toMatch(new RegExp(`^${expected}`));
  });
  it('degrees above zero did not go below it', () => {
    const mild = 'Freeze Warning until 9 AM Friday. Lows of 12 degrees.';
    expect(say('amount', 'Lows of -12 degrees.', mild)).toBe('changed amount.changed');
    expect(say('amount', 'Lows near -12.', mild)).toBe('changed amount.changed');
  });

  it.each([
    // The end that belongs to the alert counts, not the right one that belongs to the advice.
    ['A high wind warning runs until Friday evening. Stay home until 4 p.m. Saturday.', 'changed end.clock'],
    [
      'Until Friday evening, a high wind warning is in effect. Stay home until Saturday.',
      'changed end.clock',
    ],
    ['It is in effect until Friday evening. Stay home until 4 p.m. Saturday.', 'changed end.clock'],
    [
      'A high wind warning is in effect until Friday evening, so stay home until Saturday.',
      'changed end.clock',
    ],
    [
      'A high wind warning runs until 4 p.m. Saturday. Keep off the bridge until Friday evening.',
      'kept end.kept, not in the official text end.also',
    ],
    ['Rain falls until Saturday. A high wind warning runs until 4 p.m. Saturday.', 'kept end.kept'],
  ])('two ends: %s', (rewrite, expected) => {
    expect(say('end', rewrite)).toBe(expected);
  });
  it('another end is a question, and says so', () => {
    const { facts } = compareRewrite(wind, 'Warning until 4 p.m. Saturday. Stay home until Friday evening.', {
      sent: '2026-12-24T10:00:00-06:00',
    });
    const also = facts.find((f) => f.reason === 'end.also');
    expect(also?.weight).toBe('ask');
    expect(explainFact(also as NonNullable<typeof also>)).toBe(
      'Yours also gives "Friday evening" as an end. The official text does not. It may be the end of something else.',
    );
  });

  it.each([
    ['High wind warning until 4 Saturday afternoon.', 'kept end.kept'],
    ['High wind warning until four on Saturday.', 'kept end.kept'],
    ['High wind warning until Saturday at 4.', 'kept end.kept'],
    ['High wind warning until 4 in the afternoon on Saturday.', 'kept end.kept'],
    ['High wind warning from 6 tomorrow morning until 4 Saturday afternoon.', 'kept end.kept'],
    ['High wind warning until 5 Saturday afternoon.', 'changed end.clock'],
    ['High wind warning until 4 Saturday morning.', 'changed end.clock'],
    ['High wind warning until 1 Saturday morning.', 'changed end.clock'],
    ['High wind warning until mid-afternoon Saturday.', 'less exact end.wider'],
    ['High wind warning until dawn Saturday.', 'changed end.clock'],
    ['High wind warning until mid-morning Saturday.', 'changed end.clock'],
  ])('an hour without a.m. or p.m.: %s', (rewrite, expected) => {
    expect(say('end', rewrite)).toBe(expected);
    expect(say('amount', rewrite)).not.toContain('amount.new');
  });
  it('the start of "from 6 tomorrow morning" is read, and a temperature is no hour', () => {
    const rewrite = 'High wind warning from 6 tomorrow morning until 4 Saturday afternoon.';
    expect(say('start', rewrite)).toBe('kept start.kept');
    expect(say('time', 'Temperatures from 5 to 10 tonight.')).toBe('');
    expect(say('amount', 'Temperatures from 5 to 10 tonight.')).toContain('changed amount.changed');
  });
  it('one in the morning is after midnight', () => {
    const night = 'Gale Warning until 1 AM CST Saturday.';
    expect(say('end', 'Gale warning until 1 Saturday morning.', night)).toBe('kept end.kept');
    expect(say('end', 'Aviso de galerna hasta la 1 de la mañana del sábado.', night, 'es')).toBe(
      'kept end.kept',
    );
  });

  it.each([
    ['Nieve de 5 a 13 cm.', 'es', 'kept amount.converted'],
    ['Nieve de 2 a 5 pulgadas.', 'es', 'kept amount.kept'],
    ['Between 5 and 13 cm of snow.', 'en', 'kept amount.converted'],
    ['Nieve de 60 a 5 pulgadas.', 'es', 'changed amount.changed'],
    ['Nieve de 5 a 40 cm.', 'es', 'changed amount.changed'],
  ])('both ends of a range have the unit: %s', (rewrite, language, expected) => {
    expect(say('amount', rewrite, wind, language)).toMatch(new RegExp(`^${expected}`));
  });

  it('a strange county in a line like a headline', () => {
    const names = (text: string) =>
      compareRewrite(wind, text)
        .facts.filter((f) => f.reason === 'place.new')
        .map((f) => f.values.said);
    const until = 'until 4 p.m. Saturday';
    expect(names(`High Wind Warning for Dunn, Pierce and Sauk counties ${until}`)).toEqual(['Sauk']);
    expect(names(`High Wind Warning for Dunn, Sauk and Polk Counties ${until}`)).toEqual(['Sauk']);
    expect(names('High Wind Warning: Sauk, Dunn and Polk Counties')).toEqual(['Sauk']);
    expect(names('HIGH WIND WARNING FOR DUNN, PIERCE AND SAUK COUNTIES UNTIL SATURDAY')).toEqual([
      'SAUK COUNTIES',
    ]);
    expect(names('High Wind Warning for Dunn, Pierce & Sauk')).toEqual(['Sauk']);
    expect(names('Sauk County Under High Wind Warning')).toEqual(['Sauk County']);
    expect(names(`High Wind Warning for Dunn, Pierce and Polk counties ${until}`)).toEqual([]);
    expect(names('High Wind Warning for Dunn, Pierce and Polk, Schools Closed')).toEqual([]);
  });
  it('a state of two words is named whole', () => {
    const flood = alert({ description: 'Rivers in New Jersey and Rhode Island will rise.' });
    const [fact] = compareRewrite(flood, 'Rivers will rise in Rhode Island on Friday.').facts.filter(
      (f) => f.reason === 'place.mentioned',
    );
    expect(fact?.values.also).toBe('Rhode Island');
  });

  it.each([
    ['one and one half feet', 'a foot and a half', 'kept amount.kept'],
    ['2.5 miles', 'two miles and a half', 'kept amount.kept'],
    ['3.5 inches', '3 and a half inches', 'kept amount.kept'],
    ['2.75 inches', 'two and three quarters inches', 'kept amount.kept'],
    ['1.5 inches', 'pulgada y media', 'kept amount.kept'],
    ['3.5 inches', 'साढ़े तीन इंच', 'kept amount.kept'],
    ['1 inch', 'an inch and a half', 'changed amount.changed'],
  ])('halves: %s is %s', (official, rewrite, expected) => {
    // "Pulgada y media" without "una" has no number to read, which is said nowhere as a difference.
    const facts = say(
      'amount',
      `Expect ${rewrite} of rain.`,
      `Flood Watch until Friday. Expect ${official}.`,
    );
    if (rewrite === 'pulgada y media') expect(facts).not.toContain('changed');
    else expect(facts).toBe(expected);
  });

  it('"emergencia" is offered for a tornado and a flash flood only', () => {
    const first = (official: string, rewrite: string) => {
      const [fact] = compareRewrite(official, rewrite, { language: 'es' }).facts;
      return `${fact?.outcome} ${fact ? explainFact(fact) : ''}`;
    };
    expect(first('Blizzard Warning until Friday.', 'Vigilancia de ventisca')).toMatch(
      /^changed .*FCC, in its alert templates, writes "advertencia"\.$/,
    );
    expect(first('Flash Flood Warning until Friday.', 'Vigilancia de inundación')).toMatch(
      /^changed .*FCC, in its alert templates, writes "emergencia"\.$/,
    );
    expect(first('Flash Flood Warning until Friday.', 'Emergencia por inundación repentina')).toMatch(
      /^kept/,
    );
    expect(first('Blizzard Warning until Friday.', 'Emergencia por ventisca')).toMatch(
      /^changed .*of the Warnings only for Tornado Warning and Flash Flood Warning/,
    );
  });

  it('a phone number spelled for the radio is the same number', () => {
    expect(say('contact', 'Call 1-888-555-0142.')).toBe('kept contact.kept');
    expect(say('contact', 'Call 888-555-0143.')).toBe('changed contact.changed');
  });

  it.each([
    ['Roads turn bad when a high wind warning goes into effect Friday.', 'kept level.kept'],
    ['Get home before the high wind warning starts at 6 a.m. Friday.', 'kept level.kept'],
    ['Roads could close as a high wind warning covers Dunn County.', 'kept level.kept'],
    ['Know what to do when a warning is issued.', 'left out level.left'],
    ['Listen for possible warnings.', 'left out level.left'],
  ])('a level after "when": %s', (rewrite, expected) => {
    expect(say('level', rewrite)).toBe(expected);
  });

  it('a height above flood stage is worked out, and never more than a question', () => {
    const flood = 'Flood Warning until Friday. The crest will be 18.2 feet. Flood stage is 15.0 feet.';
    const facts = (rewrite: string) =>
      compareRewrite(flood, rewrite)
        .facts.filter((f) => f.kind === 'amount' && f.reason !== 'amount.some')
        .map((f) => `${f.reason} ${f.weight ?? '-'}`);
    expect(facts('A crest 3.2 feet above flood stage.')).toEqual(['amount.difference -']);
    expect(facts('A crest 4.2 feet above flood stage.')).toContain('amount.against ask');
    expect(facts('A crest of 4.2 feet.')).toContain('amount.changed mend');
    // When the official text gives such a height itself, another one is a changed amount.
    const given = 'Flood Warning until Friday. The crest will be 3 feet above flood stage.';
    expect(found('amount', 'The crest will be 5 feet above flood stage.', given)).toBe(
      'changed amount.changed',
    );
    const cold = 'Freeze Warning until Friday. Lows of 20 degrees.';
    expect(found('amount', '12 degrees below freezing', cold)).toBe('kept amount.difference');
  });

  it('what had not started is told in the words of the alert, and as of its sending', () => {
    const [fact] = compareRewrite(
      alert({ headline: 'Winter Storm Warning', description: '* WHEN...From Thursday afternoon to Friday.' }),
      'Winter storm warning until Friday.',
    ).facts.filter((f) => f.kind === 'start');
    expect(explainFact(fact as NonNullable<typeof fact>)).toBe(
      'When it was sent, it had not started yet: "Thursday afternoon". We found no start in yours.',
    );
  });

  it.each([
    ['Down to 10 degrees from 6 tomorrow morning until 4 Saturday afternoon.', ''],
    ['Rain total: two inches between 6 tonight and 9 Friday morning.', ''],
    ['The warning starts Friday. It ends at 4.', ''],
    ['High tide is at 9 and the road may close.', ''],
    // Degrees and no hours. The official text gives the 10 as well, and the range is shown as one amount.
    ['Lows from 5 to 10 tonight.', '5 to 10'],
  ])('an hour after a measure that has its number: %s', (rewrite, expected) => {
    const mild = 'High Wind Warning until 4 PM CST Saturday. Lows of 10 degrees. Two inches of rain.';
    const { facts } = compareRewrite(mild, rewrite, { sent: '2026-12-24T10:00:00-06:00' });
    const wrong = facts.filter((f) => f.kind === 'amount' && f.weight === 'mend').map((f) => f.values.said);
    expect(wrong.join()).toBe(expected);
  });

  it.each([
    ['Thirteen to seventeen inches', 'changed amount.changed'],
    ['Fourteen to eighteen inches', 'kept amount.kept'],
    ['Gusts of twenty-five mph', 'changed amount.changed'],
    ['Gusts of thirty-five mph', 'kept amount.kept'],
    ['A second storm follows', ''],
  ])('number words: %s', (rewrite, expected) => {
    const official = 'Winter Storm Warning until Friday. Snow of 14 to 18 inches. Gusts of 35 mph.';
    const own = found('amount', `${rewrite}.`, official)
      .split(', ')
      .filter((f) => !f.startsWith('left out'));
    expect(own.join()).toBe(expected);
  });

  it('a height over the banks is a sum too, and "15 below freezing" is not "15 degrees"', () => {
    const river = 'Flood Warning until Friday. Bankfull stage is 20.0 feet. The crest will be 23.0 feet.';
    expect(found('amount', 'The river will rise three feet over its banks.', river)).toBe(
      'kept amount.difference',
    );
    const weights = (rewrite: string, official: string) =>
      compareRewrite(official, rewrite)
        .facts.filter((f) => f.kind === 'amount' && f.outcome !== 'left out')
        .map((f) => `${f.reason} ${f.weight ?? '-'}`);
    expect(weights('The river will rise five feet over its banks.', river)).toEqual(['amount.against ask']);
    const cold = 'Freeze Warning until Friday. Lows of 15 degrees.';
    expect(weights('It drops to 15 below freezing.', cold)).toEqual(['amount.against ask']);
  });

  it('what belongs to somebody is no place', () => {
    const places = (text: string) =>
      compareRewrite(wind, text).facts.filter((f) => f.reason === 'place.new').length;
    expect(places('High wind warning for Dunn County. Tie down your Rudolph balloons.')).toBe(0);
    expect(places('High wind warning for Dunn County and for Sauk Prairie.')).toBe(1);
  });

  it('three dots open a line and are no decimal point', () => {
    const rain =
      'Flood Watch until 9 PM CST Friday.\n\n* WHAT...3 to 5 inches of rain.\n\n* WHEN...7 AM to 9 PM CST Friday.';
    const facts = (rewrite: string) => found('amount', rewrite, rain, { sent: '2026-12-24T10:00:00-06:00' });
    expect(facts('Three to five inches of rain.')).toBe('kept amount.kept');
    expect(facts('Two to five inches of rain.')).toMatch(/^changed amount.changed/);
    expect(found('start', 'From 8 a.m. to 9 p.m. Friday.', rain)).toBe('changed start.clock');
    expect(facts('Rain of .5 inches.')).toMatch(/^changed amount.changed/);
  });

  it('the day before "from" belongs to the start', () => {
    const night = 'Gale Warning until 10 AM CST Friday.\n\n* WHEN...From 9 PM Thursday to 10 AM CST Friday.';
    const start = (rewrite: string) => found('start', rewrite, night, { sent: '2026-12-24T10:00:00-06:00' });
    expect(start('Gale warning tonight from 9 until 10 a.m. Friday.')).toBe('kept start.kept');
    expect(start('Gale warning tonight from 8 until 10 a.m. Friday.')).toBe('changed start.clock');
  });
  it('a day that nobody wrote is a question and no mistake', () => {
    const long =
      'Gale Warning until 5 AM CST Saturday.\n\n* WHEN...From 8 PM this evening to 5 AM CST Saturday.';
    const start = (rewrite: string) => found('start', rewrite, long, { sent: '2026-12-24T10:00:00-06:00' });
    expect(start('Gale warning from 8 p.m. to 5 a.m. Saturday.')).toBe('less exact start.dayless');
    expect(start('Gale warning from 8 p.m. Friday to 5 a.m. Saturday.')).toBe('changed start.day');
    expect(start('Gale warning from 7 p.m. to 5 a.m. Saturday.')).toBe('changed start.clock');
  });
  it('"two hours longer" is a sum and at most a question', () => {
    const { facts } = compareRewrite(wind, 'The high wind warning for the hills lasts five hours longer.');
    expect(facts.filter((f) => f.values.said === 'five hours').map((f) => `${f.reason} ${f.weight}`)).toEqual(
      ['amount.against ask'],
    );
  });

  it('counts one place without a wrong plural', () => {
    const one = alert({ areaDesc: 'Lassen', description: 'Heavy snow in Truckee.' });
    const [fact] = compareRewrite(one, 'Snow falls in Truckee.').facts.filter((f) => f.kind === 'place');
    expect(explainFact(fact as NonNullable<typeof fact>)).toBe(
      'Yours names Truckee, which the official text mentions, but no place from its list of areas (1).',
    );
  });
});

describe('the six examples of the page', () => {
  const of = (id: string) => {
    const text = examples.rewrites.find((r) => r.id === id)?.text ?? '';
    const { facts } = compareRewrite(examples.official.text, text);
    const reasons = (weight?: string) => facts.filter((f) => f.weight === weight).map((f) => f.reason);
    return { mend: reasons('mend'), ask: reasons('ask'), kept: reasons(undefined).length };
  };
  it('each shows what its button says', () => {
    expect(of('kept')).toEqual({ mend: [], ask: [], kept: 7 });
    expect(of('clock').mend).toEqual(['end.zone']);
    expect(of('level').mend).toEqual([
      'level.changed',
      'end.clock',
      'amount.changed',
      'place.new',
      'contact.new-phone',
    ]);
    expect(of('vague').mend).toEqual([]);
    expect(of('vague').ask).toContain('level.left');
    expect(of('spanish').mend).toEqual(['level.spanish-other']);
    expect(of('hindi').ask).toContain('level.general');
    expect(of('hindi').mend).toEqual([]);
  });
});

describe('a language it cannot read', () => {
  it('compares digits, clock times and phone numbers, and says so', () => {
    const report = compareRewrite(
      alert(),
      'Schneesturmwarnung bis Freitag 10:00 Uhr, Wind bis 113 km/h. Telefon 511.',
      { language: 'de' },
    );
    expect(report.reach).toBe('digits');
    expect(report.notJudged).toEqual(['level', 'start', 'place', 'advice']);
    expect(report.facts.map((f) => f.reason)).toEqual(['end.digits', 'contact.kept']);
    expect(explainFact(report.facts[0] as never)).toContain('were not compared');
  });
  it('shows a number that stands nowhere in the official text', () => {
    const { facts } = compareRewrite(alert(), 'Wind bis 160 km/h bis 11:00 Uhr', { language: 'de' });
    expect(facts.map((f) => f.reason)).toEqual(['end.left', 'contact.left', 'time.new', 'amount.new']);
  });
});

describe('the report', () => {
  it('points at the exact words in both texts', () => {
    const report = compareRewrite(alert(), '  Winter storm warning until 11 PM Friday.\r\nDo not travel. ');
    for (const f of report.facts) {
      for (const s of f.official) expect(report.official.text.slice(s.from, s.to)).toBe(s.text);
      for (const s of f.rewrite) expect(report.rewrite.text.slice(s.from, s.to)).toBe(s.text);
    }
    expect(report.facts.find((f) => f.kind === 'end')?.rewrite[0]?.text).toBe('11 PM Friday.');
  });
  it('weighs: changed and invented to mend, left out and less exact to ask', () => {
    const report = compareRewrite(alert(), 'Winter storm watch until Friday in Fresno. Winds of 70 mph.');
    for (const f of report.facts)
      expect(f.weight, f.reason).toBe(
        {
          kept: undefined,
          changed: 'mend',
          'not in the official text': 'mend',
          'left out': 'ask',
          'less exact': 'ask',
        }[f.outcome],
      );
  });
  it('takes two plain texts, and needs no date to compare days of the week', () => {
    const official =
      'Flood Warning for Example County until 7:15 PM EST Thursday. Do not drive on flooded roads.';
    expect(found('end', 'Flood warning until 7:15 p.m. Thursday', official)).toBe('kept end.kept');
    expect(found('end', 'Flood warning until 7:15 p.m. Friday', official)).toBe('changed end.day');
    expect(found('end', 'Flood warning until 7:15 a.m. Thursday', official)).toBe('changed end.clock');
    expect(found('end', 'Flood warning until 7:15 p.m. Central on Thursday', official)).toBe(
      'changed end.zone',
    );
    expect(found('end', 'Flood warning until 6:15 p.m. Central on Thursday', official)).toBe('kept end.kept');
  });
  it('compares with the block in the language of the rewrite', () => {
    const info = (language: string, headline: string) =>
      cap({ language, headline, description: '', instruction: '' }).match(/<info>[\s\S]*<\/info>/)?.[0] ?? '';
    const two = cap().replace(
      /<info>[\s\S]*<\/info>/,
      info('en', 'Flood until 4 pm today') + info('hi', 'बाढ़ आज शाम 5 बजे तक'),
    );
    expect(compareRewrite(two, 'आज शाम 5 बजे तक बाढ़').official.text).toContain('बाढ़');
    expect(compareRewrite(two, 'Flood until 4 pm').official.text).toContain('Flood until');
  });
  it('does not throw on empty or broken input', () => {
    expect(compareRewrite('', 'Snow').facts).toEqual([]);
    expect(compareRewrite('', 'Snow').official.faults.length).toBeGreaterThan(0);
    expect(compareRewrite(alert(), '').facts).toEqual([]);
    expect(compareRewrite('<alert', 'Snow until 5 PM').official.faults.length).toBeGreaterThan(0);
  });
  it('finds nothing changed when the words are the official ones', () => {
    const { official } = compareRewrite(alert(), 'x');
    expect(compareRewrite(alert(), official.text).facts.filter((f) => f.outcome !== 'kept')).toEqual([]);
  });
  it('has words in both languages for every finding, and never approves a rewrite', () => {
    const texts = [
      'Winter storm watch until Friday in Fresno. Winds of 60 mph. Call 911 or see example.org.',
      'Winter storm warning until 11 AM MST Friday. Winds of 113 km/h and 25 inches. Do not travel.',
      'Snow until 10 AM MST Friday. Stay alert.',
      'Vigilancia de tormenta invernal',
      'बर्फ़ीले तूफ़ान की चेतावनी शुक्रवार तक',
    ];
    for (const text of texts)
      for (const fact of compareRewrite(alert(), text).facts)
        for (const language of ['en', 'hi'] as const) {
          const words = explainFact(fact, language);
          expect(words, fact.reason).not.toMatch(/[{}]|undefined|^$/);
          expect(words).not.toMatch(/\b(?:safe|approved|correct|certified|guaranteed)\b/i);
          if (language === 'hi') expect(words).toMatch(/[\u0900-\u097f]/);
        }
  });
});

describe('the official pairs', () => {
  for (const pair of ['words', 'line'] as const)
    it(`every "changed" in the ${pair} of 971 US alerts was read, and the list holds no other`, async () => {
      const said = (await changedIn(pair)).changed.map(({ alert: a, fact }) =>
        [a.id, fact.reason, (fact.rewrite[0]?.text ?? '').replace(/\s+/g, ' ')].join(' | '),
      );
      const known = read.filter((r) => r.pair === pair);
      expect(said.sort()).toEqual(known.map((r) => [r.alert, r.reason, r.said].join(' | ')).sort());
    });
  it('hold no address of a sender', async () => {
    expect(JSON.stringify(await usAlerts())).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2}/);
  });
});

it('the planted changes are marked as often as the proof page says', async () => {
  const { trials } = await plantedRun(usAlerts);
  const marked = (plant: Plant) => trials.filter((t) => t.plant === plant && t.result === 'marked').length;
  for (const plant of Object.keys(MARKED) as Plant[])
    expect([plant, marked(plant)]).toEqual([plant, MARKED[plant]]);
});
it.each(['en', 'es'] as const)(
  'the rewrites written by hand are marked as often as the proof page says: %s',
  async (language) => {
    const cases = await handRun(usAlerts, 4, language);
    const { of, slips, right } = BY_HAND[language];
    expect(cases).toHaveLength(of);
    expect(cases.filter((c) => c.result === 'marked')).toHaveLength(slips);
    expect(cases.filter((c) => c.marked.length)).toHaveLength(right);
  },
);
it('the rewrites of six AI models are marked as the reasons on the proof page say', async () => {
  const run = await aiRun();
  const [wrong, right] = [run.filter((c) => c.wrong), run.filter((c) => !c.wrong)];
  expect([wrong.length, right.length]).toEqual([17, 463]);
  expect(right.filter((c) => c.marks.length).map((c) => `${c.request}${c.n}`)).toEqual([
    'A02',
    'A10',
    'A12',
    'A30',
  ]);
  expect(wrong.filter((c) => !c.marks.length).map((c) => `${c.request}${c.n}`)).toEqual(
    'A11 A18 A26 A26 A29 A38 A39 A40 A40 B02 B33'.split(' '),
  );
});
it('every slip is really in the text, and no alert is used twice', async () => {
  const all = (await Promise.all([1, 2, 3, 4].map((round) => handRun(usAlerts, round)))).flat();
  expect(all.filter((c) => c.right === c.wrong)).toEqual([]);
  expect(new Set(all.map((c) => c.alert.id)).size).toBe(180);
});
