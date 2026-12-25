/** Turns a mark into words for the person who has to mend it. */
import type { CheckId, InterfaceLanguage, Mark } from '../types.ts';
import { type Entry, en, notCheckedEn, type Reason } from './en.ts';
import { hi, notCheckedHi } from './hi.ts';
import { kindNames, languageName, momentName, scriptName, zoneName } from './names.ts';
import { type RuleQuote, ruleFor } from './rules.ts';

export { languageName, momentName, type RuleQuote, ruleFor, zoneName };

export const WORDS: Record<InterfaceLanguage, Record<Reason, Entry>> = { en, hi };

export interface Explanation {
  /** The short note a proofreader would write in the margin. */
  note: string;
  /** The evidence, in one or two sentences. */
  detail: string;
  /** What it does to the person who receives the alert. */
  why: string;
  repair: string;
  rule: RuleQuote;
}

/** How each value reads in a sentence. Anything not listed is printed as it is. */
const SPOKEN: Record<string, (value: string, language: InterfaceLanguage) => string> = {
  ends: momentName,
  than: momentName,
  endA: momentName,
  endB: momentName,
  language: languageName,
  a: languageName,
  b: languageName,
  script: scriptName,
  kinds: kindNames,
};

const NONE: Record<InterfaceLanguage, string> = { en: 'none', hi: 'कोई नहीं' };

/** Some letters have no single usual code, so the sentence that would name one is left out. */
const withoutSuggestion = (sentence: string, mark: Mark): string =>
  mark.values.suggest === ''
    ? sentence
        .split(/(?<=[.।])\s+/)
        .filter((s) => !s.includes('{suggest}'))
        .join(' ')
    : sentence;

function fill(template: string, mark: Mark, language: InterfaceLanguage): string {
  return withoutSuggestion(template, mark)
    .replace(/\{(\w+)\}/g, (_, name: string) => {
      const value = String(mark.values[name] ?? (name === 'quote' ? mark.quote : ''));
      if (value === '') return NONE[language];
      return SPOKEN[name]?.(value, language) ?? value;
    })
    .trim();
}

/** What a mark means, why it matters, how to mend it and the rule behind it. */
export function explain(mark: Mark, language: InterfaceLanguage = 'en'): Explanation {
  const entry = WORDS[language][mark.reason as Reason];
  const say = (template: string) => fill(template, mark, language);
  return {
    note: say(entry.note),
    detail: say(entry.detail),
    why: say(entry.why),
    repair: say(entry.repair) || say(WORDS[language]['code.script'].repair),
    rule: ruleFor(mark.check, mark.reason),
  };
}

export const notChecked = (language: InterfaceLanguage = 'en'): readonly string[] =>
  language === 'hi' ? notCheckedHi : notCheckedEn;

const NAMES: Record<CheckId, Record<InterfaceLanguage, string>> = {
  'WHO-1': { en: 'Who is speaking', hi: 'कौन बोल रहा है' },
  'WHAT-1': { en: 'What the danger is', hi: 'ख़तरा क्या है' },
  'WHERE-1': { en: 'A gap in the words', hi: 'शब्दों में ख़ाली जगह' },
  'WHERE-2': { en: 'Which place', hi: 'कौन सी जगह' },
  'WHERE-3': { en: 'Can a map read it', hi: 'क्या नक़्शा इसे पढ़ सकता है' },
  'WHEN-1': { en: 'When it ends', hi: 'यह कब समाप्त होगी' },
  'WHEN-2': { en: 'Do the hours agree', hi: 'क्या घंटे मेल खाते हैं' },
  'DO-1': { en: 'What to do', hi: 'क्या करें' },
  'DO-2': { en: 'Does the action arrive', hi: 'क्या काम की बात पहुँचती है' },
  'LANG-1': { en: 'Is the language label right', hi: 'क्या भाषा का कोड सही है' },
  'LANG-2': { en: 'Do the languages agree', hi: 'क्या भाषाएँ मेल खाती हैं' },
  'LANG-3': { en: 'One language only', hi: 'सिर्फ़ एक भाषा' },
  'PHONE-1': { en: 'What makes it expensive', hi: 'यह महँगी किससे होती है' },
  'PHONE-2': { en: 'How long it is', hi: 'यह कितनी लंबी है' },
};

export const checkName = (check: CheckId, language: InterfaceLanguage = 'en'): string =>
  NAMES[check][language];
