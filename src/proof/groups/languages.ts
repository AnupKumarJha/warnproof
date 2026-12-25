/** Whether a language label fits the letters under it. */
import usual from '../../../data/oracle/usual-script.json';
import { checkTag, isRegistered, type Script, scriptsFor } from '../../core/language.ts';
import type { Group } from '../harness.ts';
import { alertIn, CAP, FCC, file, IANA, LANGUAGES } from '../material.ts';

/** The registry names scripts by ISO 15924 code; Unicode, and our table, by name. */
const SCRIPT_NAMES: Record<string, readonly Script[]> = {
  Arab: ['Arabic'],
  Armn: ['Armenian'],
  Beng: ['Bengali'],
  Cyrl: ['Cyrillic'],
  Deva: ['Devanagari'],
  Ethi: ['Ethiopic'],
  Geor: ['Georgian'],
  Grek: ['Greek'],
  Gujr: ['Gujarati'],
  Guru: ['Gurmukhi'],
  Hebr: ['Hebrew'],
  Jpan: ['Hiragana', 'Katakana', 'Han'],
  Khmr: ['Khmer'],
  Knda: ['Kannada'],
  Kore: ['Hangul', 'Han'],
  Laoo: ['Lao'],
  Latn: ['Latin'],
  Mlym: ['Malayalam'],
  Mymr: ['Myanmar'],
  Orya: ['Oriya'],
  Sinh: ['Sinhala'],
  Taml: ['Tamil'],
  Telu: ['Telugu'],
  Thaa: ['Thaana'],
  Thai: ['Thai'],
  Tibt: ['Tibetan'],
};

const againstRegistry = (): string => {
  let conflicts = 0;
  let covered = 0;
  for (const [tag, code] of Object.entries(usual as Record<string, string>)) {
    const ours = scriptsFor(tag);
    if (!ours) continue;
    covered++;
    if (!SCRIPT_NAMES[code]?.some((s) => ours.includes(s))) conflicts++;
  }
  return `${conflicts} conflicts, ${covered} languages covered`;
};

export const languages: Group = {
  id: 'languages',
  title: 'Languages',
  about:
    'A warning labelled with the wrong language code can be shown to the wrong readers or to nobody. The codes come from the public registry, and the texts from a regulator that publishes the same warnings in fifteen languages.',
  checks: [
    {
      id: 'lang-registry',
      claim: 'Our table of which script a language uses never contradicts the registry.',
      source: IANA('Suppress-Script fields of 134 languages'),
      expected: '0 conflicts, 102 languages covered',
      run: againstRegistry,
    },
    {
      id: 'lang-pn',
      claim: '"PN" is not a language code.',
      source: IANA('No record with Subtag: pn'),
      expected: false,
      run: () => isRegistered('PN'),
    },
    {
      id: 'lang-fcc',
      claim: 'None of 270 official texts is marked against its own language label.',
      source: FCC('15 languages, 18 templates each'),
      expected: 0,
      unit: 'texts marked',
      run: () => LANGUAGES.flatMap((l) => l.texts.filter((text) => checkTag(l.tag, text))).length,
    },
    {
      id: 'lang-swap',
      claim: 'All 270 are caught under a wrong label: everything called Hindi, and the Hindi called Arabic.',
      source: FCC('15 languages, 18 templates each'),
      expected: 270,
      unit: 'texts marked',
      run: () =>
        LANGUAGES.flatMap((l) => l.texts.filter((text) => checkTag(l.tag === 'hi' ? 'ar' : 'hi', text)))
          .length,
    },
    {
      id: 'lang-a4',
      claim: 'The missing child example holds two languages.',
      source: CAP('Appendix A.4, "en-US" and "es-US"'),
      expected: 'en-US, es-US',
      run: () =>
        alertIn(file('oasis/a4-amber.cap'))
          .infos.map((i) => i.language)
          .join(', '),
    },
  ],
};
