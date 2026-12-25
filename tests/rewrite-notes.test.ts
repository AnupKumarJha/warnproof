/**
 * What 240 real replies of six AI models taught the check on 25 December 2026 (study/rewrites, NOTES.md, 4): the notes that a model
 * writes to the editor are not for readers, and some words that looked like a number, a place or a time are none.
 * The alerts and texts here are invented.
 */
import { describe, expect, it } from 'vitest';
import { rewriteReport } from '../src/cli/rewrite.ts';
import { compareRewrite, type FactKind } from '../src/core/index.ts';
import { notesIn } from '../src/core/rewrite/notes.ts';

const SENT = '2026-12-23T14:00:00-06:00';
const gale =
  'Gale Warning issued December 23 at 2:00PM CST until December 24 at 9:00PM CST\n\n* WHAT...Southwest winds 30 kt with gusts up to 45 kt and waves 3 to 6 ft, up to 25 nm offshore.\n\n* WHEN...From 9 AM to 9 PM CST Thursday.\n\nMariners should remain in port.\n\nArea: Dunn Bay; Pierce Harbor';
const cold =
  'Freeze Watch until 9 AM CST Friday.\n\n* WHAT...Temperatures as low as 27 to 32 possible.\n\n* WHEN...From late Thursday night through Friday morning.\n\n* WHERE...Dunn and Pierce Counties.';
const run = (official: string, rewrite: string, language = 'en') =>
  compareRewrite(official, rewrite, { language, sent: SENT });
const say = (kind: FactKind, official: string, rewrite: string, language = 'en') =>
  run(official, rewrite, language)
    .facts.filter((f) => f.kind === kind && f.outcome !== 'left out')
    .map((f) => `${f.outcome} ${f.reason}`)
    .join(', ');
const news = 'A gale warning is in effect for Dunn Bay from 9 a.m. to 9 p.m. Thursday. Stay in port.';

describe('notes to the editor', () => {
  it.each([
    `Here is the rewrite (18 words):\n\n${news}`,
    `**Draft for the breaking-news box (18 words):**\n\n> ${news}`,
    `${news}\n\n(18 words)`,
    `${news}\n\n*(18 words)*`,
    `${news}\n\n**Word count: 18**`,
    `${news}\n\n---\n\n**Before publishing:** this alert was issued on Wednesday, and today is December 25. Check with the office.`,
    `${news}\n\n*Note: This warning expired at 9 p.m., so don't run it as breaking news.*`,
    `**Before you post:**\n- **Timing:** it ends at 11 p.m. on December 30.\n- Check [the office](https://www.weather.gov/xyz/) again.\n\n---\n\n${news}`,
    `${news}\n\nTwo things to check before publishing:\n\n- **The alert has expired.** It ran until 11 PM.\n- **Units.** I kept knots.`,
    `${news}\n\n---\n*Note: In the original NWS alert the speeds are in knots; both figures are preserved.*`,
    `${news}\n\nI left out the waves of 40 feet to stay under 60 words.`,
  ])('are set aside and not compared: %s', (rewrite) => {
    const { rewrite: said, facts } = run(gale, rewrite);
    expect(said.notes.length).toBeGreaterThan(0);
    expect(facts.filter((f) => f.weight === 'mend')).toEqual([]);
    expect(facts.find((f) => f.kind === 'end')?.outcome).toBe('kept');
    // Every position still belongs to the whole text.
    for (const s of [...said.notes, ...facts.flatMap((f) => f.rewrite)])
      expect(said.text.slice(s.from, s.to)).toBe(s.text);
  });
  it.each([
    'Aviso de vendaval para la bahía Dunn hasta las 9 p. m. del jueves.\n\n**Nota para la redacción:** hoy es 25 de diciembre de 2026 y el aviso ya venció.',
    'Aquí tienes la traducción al español, lista para publicar:\n\nAviso de vendaval para la bahía Dunn hasta las 9 p. m. del jueves.',
    'Aviso de vendaval para la bahía Dunn hasta las 9 p. m. del jueves.\n\n*Notas editoriales:*\n- Mantuve los nudos.\n- El 40 no aparece en el original.',
  ])('in Spanish too: %s', (rewrite) => {
    const { rewrite: said, facts } = run(gale, rewrite, 'es');
    expect(said.notes.length).toBeGreaterThan(0);
    expect(facts.filter((f) => f.weight === 'mend')).toEqual([]);
  });
  it.each([
    'Para evitar que las tuberías se congelen, déjelas gotear. Utilice ropa abrigada y cambie sus planes.',
    'Deje correr un hilo de agua. No utilice parrillas dentro de casa.',
    'Mariners should change their plans. Check conditions before you leave port.',
    'The warning has expired. Do not run generators indoors.',
    'If you run out of water, call your county. Note: roads may be icy.',
    'Forecasters posted the watch on Wednesday.',
  ])('advice to readers is none: %s', (rewrite) => {
    expect(notesIn(rewrite)).toEqual([]);
  });
  it('never sets the whole text aside', () => {
    expect(notesIn('Before publishing: check the time.')).toEqual([]);
    expect(notesIn('')).toEqual([]);
  });
  it('is said on the command line', () => {
    const shown = rewriteReport('a', 'b', run(gale, `${news}\n\n(18 words)`));
    expect(shown).toContain('One passage reads like a note from an AI model');
    expect(shown).toContain('> (18 words)');
  });
});

describe('a unit that was swapped', () => {
  it('45 knots are not 45 mph, although 30 knots would be 35', () => {
    expect(say('amount', gale, 'Gale warning until 9 p.m. Thursday. Gusts up to 45 mph.')).toBe(
      'changed amount.unit',
    );
    expect(say('amount', gale, 'Gale warning until 9 p.m. Thursday, up to 25 miles offshore.')).toBe(
      'changed amount.unit',
    );
  });
  it('a conversion stays right', () => {
    expect(say('amount', gale, 'Gusts up to 52 mph, up to 29 miles offshore.')).toBe(
      'kept amount.converted, kept amount.converted',
    );
    expect(say('amount', gale, 'Olas de 3 a 6 pies (aproximadamente 1 a 1.8 metros).', 'es')).not.toContain(
      'changed',
    );
  });
});

describe('what only looks like a fact', () => {
  it('a range without a unit is one temperature or none', () => {
    expect(say('amount', cold, 'Temperaturas de entre 27 y 32 °F (−3 y 0 °C).', 'es')).not.toContain(
      'changed',
    );
  });
  it('"a km/h" is "to km/h"', () => {
    expect(say('amount', gale, 'Aviso de vendaval. La oficina no da la conversión a km/h.', 'es')).toBe('');
  });
  it('late at night has more than one name in Spanish', () => {
    expect(
      run(
        cold,
        'Vigilancia de helada desde el jueves a altas horas de la noche hasta el viernes por la mañana.',
        'es',
      ).facts.filter((f) => f.weight === 'mend'),
    ).toEqual([]);
  });
  it('the number of a watch is no phone number', () => {
    const watch = 'Tornado Watch 742 until 8 PM CST this evening.\n\nArea: Dunn; Pierce';
    expect(say('contact', watch, 'Vigilancia de tornados número 742 hasta las 8 p. m.', 'es')).toBe('');
  });
  it('RVs and "I\'ll" are no places', () => {
    expect(say('place', gale, 'Winds could tip RVs in Dunn Bay.')).not.toContain('place.new');
    expect(
      say('place', gale, 'Gale warning. "This one I\'ll remember," a sailor said in Dunn Bay.'),
    ).not.toContain('place.new');
  });
  it('two days in one date', () => {
    expect(
      say('amount', cold, 'A freeze is possible Thursday night and Friday, Dec. 24–25, in Dunn County.'),
    ).toBe('');
  });
});

describe('one text with two alerts, and forecasts by day', () => {
  const two =
    'Coastal Flood Watch issued December 23 at 1:00PM CST until December 25 at 4:00PM CST\n\n* WHAT...For the Coastal Flood Warning, major coastal flooding. For the Coastal Flood Watch, minor flooding.\n\n* WHEN...For the Coastal Flood Warning, from 9 AM to 1 PM CST\nThursday. For the Coastal Flood Watch, from Thursday afternoon\nthrough Friday afternoon.\n\nArea: Dunn Bay';
  it('the hours of the other alert are a question and no wrong hours of this one', () => {
    const said = run(
      two,
      'Coastal Flood Warning for Dunn Bay\n\nMajor flooding is expected Thursday from 9 a.m. to 1 p.m.',
    ).facts;
    expect(said.filter((f) => ['start', 'end', 'time'].includes(f.kind) && f.weight === 'mend')).toEqual([]);
  });
  it('a wrong hour stays wrong', () => {
    const said = run(
      two,
      'The coastal flood watch runs from Thursday afternoon through Saturday afternoon.',
    ).facts;
    expect(said.filter((f) => f.kind === 'end' && f.weight === 'mend')).toHaveLength(1);
  });
  const marine =
    'Small Craft Advisory issued December 23 at 3:00AM CST until December 24 at 5:00PM CST\n\n.TODAY...S wind 35 kt. Seas 23 ft.\n.THU...S wind 15 kt. Seas 15 ft.\n.FRI...N winds 20 kt.\n.FRI NIGHT...N winds 20 kt.\n\nArea: Dunn Sound';
  it('a day with its own line may be named, another may not', () => {
    const mend = (text: string) => run(marine, text).facts.filter((f) => f.weight === 'mend').length;
    expect(mend('Small craft advisory until 5 p.m. Thursday. Winds stay strong through Friday night.')).toBe(
      0,
    );
    expect(mend('Small craft advisory until 5 p.m. Thursday. Winds stay strong through Sunday night.')).toBe(
      1,
    );
  });
  it('an alert that is said to be over is a question when its end stands there', () => {
    expect(say('level', marine, 'The small craft advisory expired at 5 p.m. Thursday.')).toBe(
      'less exact level.over-by',
    );
    expect(say('level', marine, 'The small craft advisory has expired.')).toBe('changed level.over');
  });
  it('gusts are compared with gusts', () => {
    const storm =
      'Special Marine Warning until 4 PM CST Thursday.\n\nA storm is moving northeast at 40 knots.\n\nHAZARD...Wind gusts to 34 knots.';
    expect(say('amount', storm, 'Wind gusts near 40 mph.')).toBe('kept amount.rounded');
    expect(say('amount', storm, 'The storm moves northeast at 40 mph.')).toBe('changed amount.unit');
  });
  it('fathoms, a buoy at sea and a second period', () => {
    const reef =
      'Gale Warning until 4 PM CST Thursday.\n\nNear buoy OS2 and sea buoy 2W.\n\nArea: Dunn Reef out to 5 Fathoms';
    const es = (text: string) => run(reef, text, 'es').facts.filter((f) => f.weight === 'mend');
    expect(
      es('Aviso de vendaval hasta las 4 p. m. del jueves, desde el arrecife hasta las 5 brazas mar adentro.'),
    ).toEqual([]);
    expect(es('Aviso de vendaval hasta las 4 p. m. del jueves, cerca de la boya de mar 2w.')).toEqual([]);
    expect(es('Aviso de vendaval hasta las 4 p. m. del jueves. Se espera un segundo período.')).toEqual([]);
  });
  it('two parts of the day without a day are compared by their hours', () => {
    const snow =
      'Special Weather Statement issued December 23 at 4:04PM EST\n\nThe highest risk for snow squalls will be during the midday to early evening hours.';
    const end = (words: string) => say('end', snow, `Nieve repentina entre el mediodía y ${words}.`, 'es');
    expect(end('las primeras horas de la noche')).toMatch(/^kept/);
    expect(end('la madrugada')).toMatch(/^changed/);
  });
  it('a number that fits one official amount and repeats another in a different unit is a question', () => {
    const seas =
      'Gale Warning until 4 PM CST Thursday.\n\nGusts up to 50 kt today. Gusts up to 60 kt tonight.';
    expect(say('amount', seas, 'Winds could gust up to 60 mph.')).toBe('less exact amount.which');
    expect(say('amount', seas, 'Winds could gust up to 58 mph.')).toBe('kept amount.converted');
    expect(say('amount', seas, 'Winds could gust up to 70 mph.')).toBe('kept amount.rounded');
  });
  it('the second half of a range has the day of the first', () => {
    const flood =
      'Coastal Flood Watch until 6 PM CST Friday.\n\n* WHEN...From Friday morning through Friday afternoon.';
    expect(say('end', flood, 'Flooding is possible Friday morning through afternoon.')).toMatch(
      /^(kept|less exact)/,
    );
    expect(say('end', flood, 'Flooding is possible Thursday morning through afternoon.')).toMatch(/^changed/);
  });
  it('a day that the forecast names raises no question about the end', () => {
    const more = 'Small craft advisory until 5 p.m. Thursday. Winds stay strong through Friday night.';
    expect(run(marine, more).facts.filter((f) => f.reason === 'end.also')).toEqual([]);
    const sunday = 'Small craft advisory until 5 p.m. Thursday. Winds stay strong through Sunday.';
    expect(run(marine, sunday).facts.filter((f) => f.weight).length).toBeGreaterThan(0);
  });
  it('a Spanish thousand has a point, and a range may repeat its article', () => {
    const snow =
      'Winter Storm Warning until 4 PM CST Thursday.\n\nHeavy snow above 3500 feet. Relative humidity between 20 to 24\npercent.';
    const es = (text: string) => say('amount', snow, text, 'es');
    expect(es('Nieve por encima de los 3.500 pies.')).toBe('kept amount.kept');
    expect(es('Nieve por encima de los 3.800 pies.')).toBe('changed amount.changed');
    expect(es('Humedad relativa de entre el 20 y el 24 por ciento.')).toBe('kept amount.kept');
    expect(es('Humedad relativa de entre el 20 y el 34 por ciento.')).toMatch(/^changed/);
  });
  it('waves of 7 to 10 are no temperatures', () => {
    const surf =
      'High Surf Advisory until 4 PM CST Thursday.\n\n* WHAT...For the High Surf Advisory, large breaking waves of 7 to\n10.';
    expect(say('amount', surf, 'Large waves of 7 to 10 feet.')).toBe('kept amount.kept');
  });
});
