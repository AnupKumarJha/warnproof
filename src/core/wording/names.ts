/** Languages, scripts, months and kinds of blank as people say them, in English and Hindi. */
import { primary, type Script } from '../language.ts';
import { clockIn, isUtc, offsetOf, offsetText } from '../time.ts';
import type { InterfaceLanguage } from '../types.ts';

type Names = Record<InterfaceLanguage, string>;
const n = (en: string, hi: string): Names => ({ en, hi });

const LANGUAGES: ReadonlyMap<string, Names> = new Map([
  ['en', n('English', 'अंग्रेज़ी')],
  ['hi', n('Hindi', 'हिन्दी')],
  ['as', n('Assamese', 'असमिया')],
  ['bn', n('Bengali', 'बांग्ला')],
  ['gu', n('Gujarati', 'गुजराती')],
  ['kn', n('Kannada', 'कन्नड़')],
  ['kok', n('Konkani', 'कोंकणी')],
  ['ml', n('Malayalam', 'मलयालम')],
  ['mr', n('Marathi', 'मराठी')],
  ['ne', n('Nepali', 'नेपाली')],
  ['or', n('Odia', 'ओड़िया')],
  ['pa', n('Punjabi', 'पंजाबी')],
  ['ta', n('Tamil', 'तमिल')],
  ['te', n('Telugu', 'तेलुगु')],
  ['ur', n('Urdu', 'उर्दू')],
  ['si', n('Sinhala', 'सिंहली')],
  ['ar', n('Arabic', 'अरबी')],
  ['de', n('German', 'जर्मन')],
  ['es', n('Spanish', 'स्पेनी')],
  ['fa', n('Persian', 'फ़ारसी')],
  ['fr', n('French', 'फ़्रांसीसी')],
  ['ht', n('Haitian Creole', 'हैती क्रियोल')],
  ['id', n('Indonesian', 'इंडोनेशियाई')],
  ['it', n('Italian', 'इतालवी')],
  ['ja', n('Japanese', 'जापानी')],
  ['ko', n('Korean', 'कोरियाई')],
  ['nl', n('Dutch', 'डच')],
  ['pt', n('Portuguese', 'पुर्तगाली')],
  ['ru', n('Russian', 'रूसी')],
  ['sw', n('Swahili', 'स्वाहिली')],
  ['tl', n('Tagalog', 'तागालोग')],
  ['vi', n('Vietnamese', 'वियतनामी')],
  ['zh', n('Chinese', 'चीनी')],
]);

const SCRIPT_NAMES: Partial<Record<Script, string>> = {
  Latin: 'रोमन',
  Devanagari: 'देवनागरी',
  Bengali: 'बांग्ला',
  Gurmukhi: 'गुरमुखी',
  Gujarati: 'गुजराती',
  Oriya: 'ओड़िया',
  Tamil: 'तमिल',
  Telugu: 'तेलुगु',
  Kannada: 'कन्नड़',
  Malayalam: 'मलयालम',
  Arabic: 'अरबी',
};

const KINDS: ReadonlyMap<string, Names> = new Map([
  ['place', n('place', 'जगह')],
  ['time', n('time', 'समय')],
  ['sender', n('sender', 'भेजने वाला')],
  ['link', n('link', 'लिंक')],
  ['other', n('other', 'अन्य')],
]);

const MONTHS: Record<InterfaceLanguage, readonly string[]> = {
  en: 'January February March April May June July August September October November December'.split(' '),
  hi: 'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर'.split(' '),
};

/** "Punjabi" for "pa". A code we have no name for comes back in quotes. */
export const languageName = (tag: string, language: InterfaceLanguage = 'en'): string =>
  LANGUAGES.get(primary(tag))?.[language] ?? `"${tag}"`;

export const scriptName = (script: string, language: InterfaceLanguage): string =>
  (language === 'hi' && SCRIPT_NAMES[script as Script]) || script.replace('_', ' ');

export const kindNames = (kinds: string, language: InterfaceLanguage): string =>
  kinds
    .split(', ')
    .map((k) => KINDS.get(k)?.[language] ?? k)
    .join(', ');

/** "4 March 2025" for "2025-03-04". */
export function dayName(day: string, language: InterfaceLanguage = 'en'): string {
  const [year, month, date] = day.split('-').map(Number);
  return `${date} ${MONTHS[language][(month ?? 0) - 1] ?? ''} ${year}`;
}

/** "UTC", or "UTC+05:30" for a clock that runs ahead of it. */
export const zoneName = (time: string): string => (isUtc(time) ? 'UTC' : `UTC${offsetText(offsetOf(time))}`);

/**
 * "17:30 UTC on 4 July", by the clock the file uses. The zone is always named, because a file in UTC looks like local time
 * and is hours away from it. Text that is not a time comes back unchanged.
 */
export function momentName(time: string, language: InterfaceLanguage = 'en'): string {
  const c = clockIn(time);
  if (!c) return time;
  const clock = `${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}`;
  const month = MONTHS[language][c.month - 1] ?? '';
  const zone = zoneName(time);
  return language === 'hi'
    ? `${c.day} ${month}, ${clock} बजे (${zone})`
    : `${clock} ${zone} on ${c.day} ${month}`;
}
