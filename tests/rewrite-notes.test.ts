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
