/** What the check of alert names says. The Hindi is machine-drafted. */
import { type AlertName, NAMES_AS_OF } from '../alert-names.ts';
import type { InterfaceLanguage } from '../types.ts';
import { dayName } from './names.ts';

interface Words {
  renamed: (now: string, day: string) => string;
  both: (now: string, day: string) => string;
  unknown: string;
  near: (names: string) => string;
  today: string;
  and: string;
  none: string;
  limits: string;
}

export const NAMES_NOTES: Record<InterfaceLanguage, Words> = {
  en: {
    renamed: (now, day) =>
      `Renamed on ${dayName(day)}. The Service now sends "${now}", and that name is not here.`,
    both: (now, day) => `The name before ${dayName(day)}. The one of today, "${now}", is here too.`,
    unknown: 'The feed of the Service has no alert with this name.',
    near: (names) => `It has ${names}.`,
    today: 'In use.',
    and: ' and ',
    none: 'We found no name of a US weather alert in it.',
    limits: `The names are those in the alert feed of the US National Weather Service on ${dayName(NAMES_AS_OF)}. This compares words and does not run your program, which may still catch a new name by a part of it, such as "heat".`,
  },
  hi: {
    renamed: (now, day) =>
      `${dayName(day, 'hi')} को नाम बदल गया। मौसम सेवा अब "${now}" भेजती है, और वह नाम यहाँ नहीं है।`,
    both: (now, day) => `${dayName(day, 'hi')} से पहले का नाम। आज का नाम "${now}" भी यहाँ है।`,
    unknown: 'मौसम सेवा की सूची में इस नाम की कोई चेतावनी नहीं है।',
    near: (names) => `इससे मिलता-जुलता: ${names}।`,
    today: 'इस्तेमाल में है।',
    and: ' और ',
    none: 'इसमें हमें अमेरिकी मौसम चेतावनी का कोई नाम नहीं मिला।',
    limits: `ये नाम ${dayName(NAMES_AS_OF, 'hi')} को अमेरिका की राष्ट्रीय मौसम सेवा की चेतावनी सूची में थे। यहाँ केवल शब्दों की तुलना होती है। आपका प्रोग्राम चलाया नहीं जाता, और हो सकता है कि वह नए नाम को उसके किसी हिस्से से पकड़ ले, जैसे "heat"।`,
  },
};

/** One sentence or two about one name. */
export function explainName(found: AlertName, language: InterfaceLanguage = 'en'): string {
  const w = NAMES_NOTES[language];
  if (found.state === 'today') return w.today;
  if (found.renamed) return (found.weight ? w.renamed : w.both)(found.renamed.now, found.renamed.since);
  const near = (found.near ?? []).map((n) => `"${n}"`);
  const list = [near.slice(0, -1).join(', '), near.at(-1)].filter(Boolean).join(w.and);
  return list ? `${w.unknown} ${w.near(list)}` : w.unknown;
}
