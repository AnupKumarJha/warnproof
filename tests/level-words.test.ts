/** A newsroom that has settled its Spanish words for the levels is held to its own list, not to what the agencies write. */
import { describe, expect, it } from 'vitest';
import { compareRewrite, explainFact, levelWords } from '../src/core/index.ts';

const warning =
  'Tornado Warning until 8:15 PM EDT Thursday.\n\nA storm that may bring a tornado was near Dunn Bay at 7:21 PM EDT, moving north at 30 mph.';
const list = 'advertencia, vigilancia, aviso';
const words = levelWords(list);
const level = (official: string, rewrite: string, own: typeof words | null = words) =>
  compareRewrite(official, rewrite, { language: 'es', ...(own ? { words: own } : {}) }).facts.filter(
    (f) => f.kind === 'level',
  );
const short = (official: string, rewrite: string, own: typeof words | null = words) =>
  level(official, rewrite, own).map((f) => `${f.weight ?? 'kept'} ${f.reason}`);

describe('the list', () => {
  it('is read in the order Warning, Watch, Advisory', () => {
    expect(words).toEqual({ Warning: 'advertencia', Watch: 'vigilancia', Advisory: 'aviso' });
    expect(levelWords('Aviso,VIGILANCIA , advertencia')).toEqual({
      Warning: 'aviso',
      Watch: 'vigilancia',
      Advisory: 'advertencia',
    });
  });
  it.each([
    '',
    'aviso',
    'aviso,vigilancia',
    'aviso,vigilancia,aviso',
    'aviso,vigilancia,alarma',
    'a,b,c',
    'aviso,vigilancia,advertencia,alerta',
  ])('is refused when it is not three different words that the tool looks for: "%s"', (bad) =>
    expect(levelWords(bad)).toBeUndefined(),
  );
});

describe('a Warning, held to "advertencia"', () => {
  it('is a question without the list and kept with it', () => {
    const text = 'Advertencia de tornado para Dunn Bay hasta las 8:15 p. m. del jueves.';
    expect(short(warning, text, null)).toEqual(['ask level.spanish-divided']);
    expect(short(warning, text)).toEqual(['kept level.own']);
  });
  it('is changed when the text uses the word for another level', () => {
    const [fact] = level(warning, 'Aviso de tornado para Dunn Bay hasta las 8:15 p. m. del jueves.');
    expect(fact).toMatchObject({ outcome: 'changed', weight: 'mend', reason: 'level.own-other' });
    expect(fact?.rewrite.map((s) => s.text)).toEqual(['Aviso']);
    expect(fact && explainFact(fact)).toBe(
      'The official text says Warning, and your list has "advertencia" for that. Yours says "aviso", which your list has for Advisory.',
    );
    expect(fact && explainFact(fact, 'hi')).toContain('"aviso" है, जो सूची में Advisory का शब्द है');
  });
  it('is a question when the word is not on the list, or names no level', () => {
    expect(short(warning, 'Emergencia de tornado para Dunn Bay hasta las 8:15 p. m. del jueves.')).toEqual([
      'ask level.own-none',
    ]);
    expect(short(warning, 'Alerta de tornado para Dunn Bay hasta las 8:15 p. m. del jueves.')).toEqual([
      'ask level.own-none',
    ]);
    expect(short(warning, 'Tornado cerca de Dunn Bay hasta las 8:15 p. m. del jueves.')).toEqual([
      'ask level.left',
    ]);
  });
  it('asks about a second word that the list has for another level', () => {
    const facts = level(
      warning,
      'Advertencia de tornado para Dunn Bay. El aviso de tornado sigue hasta las 8:15 p. m.',
    );
    expect(facts.map((f) => `${f.weight ?? 'kept'} ${f.reason}`)).toEqual([
      'kept level.own',
      'ask level.own-too',
    ]);
    expect(facts[1] && explainFact(facts[1])).toBe(
      'Yours also says "aviso", which your list has for Advisory. The official text gives no Advisory for this danger.',
    );
  });
  it('lets a second alert in the official text have its own word', () => {
    const two = `${warning}\n\nA Flood Watch is also in effect until Friday morning.`;
    expect(
      short(
        two,
        'Advertencia de tornado para Dunn Bay. También hay vigilancia de inundaciones hasta el viernes.',
      ),
    ).toEqual(['kept level.own']);
  });
});

it('keeps "alerta" when the list has it for a Warning', () => {
  const own = levelWords('alerta,vigilancia,aviso');
  expect(short(warning, 'Alerta de tornado para Dunn Bay hasta las 8:15 p. m. del jueves.', own)).toEqual([
    'kept level.own',
  ]);
});

it('says nothing new about a level that the list does not hold, about English, or about a Spanish original', () => {
  const statement = 'Special Weather Statement until 8:15 PM EDT Thursday for Dunn Bay.';
  const text = 'Comunicado especial del tiempo para Dunn Bay hasta las 8:15 p. m. del jueves.';
  expect(short(statement, text)).toEqual(short(statement, text, null));
  const english = 'Tornado warning for Dunn Bay until 8:15 p.m. Thursday.';
  expect(compareRewrite(warning, english, words ? { words } : {})).toEqual(compareRewrite(warning, english));
  const original = 'Aviso de tornado para Dunn Bay hasta las 8:15 p. m. del jueves.';
  const same = { language: 'es', officialLanguage: 'es' };
  expect(compareRewrite(original, original, { ...same, ...(words ? { words } : {}) })).toEqual(
    compareRewrite(original, original, same),
  );
});
