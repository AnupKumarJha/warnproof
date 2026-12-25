/** What may be said when nothing is left to look at. The site and the command line print these same sentences. */
import type { InterfaceLanguage } from '../types.ts';

export interface FootWords {
  clean: (checks: number) => string;
  fullStop: string;
  partlyHere: (checks: number) => string;
  fileOdd: string;
  inLanguage: (marks: number, name: string) => string;
  nothingIn: (name: string) => string;
  nothingLeftIn: (name: string) => string;
  letStand: (marks: number) => string;
  partlyIn: (checks: number, name: string) => string;
  cleanWords: string;
  partly: (checks: number) => string;
}

export const FOOT: Record<InterfaceLanguage, FootWords> = {
  en: {
    clean: (n: number) =>
      n === 14
        ? 'No problems found by the 14 checks.'
        : `No problems found by the ${n} checks that apply here. The other ${14 - n} had nothing to look at.`,
    fullStop: '.',
    partlyHere: (n: number) => `${n} of the 14 checks could not be made here.`,
    fileOdd: 'The file itself has something to look at, listed at the top.',
    inLanguage: (n: number, name: string) => `${n} to look at in the ${name}`,
    nothingIn: (name: string) => `Nothing in the ${name}.`,
    nothingLeftIn: (name: string) => `Nothing left in the ${name}.`,
    letStand: (n: number) => `Nothing left to look at. You let ${n} ${n === 1 ? 'mark' : 'marks'} stand.`,
    partlyIn: (n: number, name: string) => `In the ${name}, ${n} of the 14 checks could not be made.`,
    cleanWords: 'No marks on the words. The file itself has something to look at, listed at the top.',
    partly: (n: number) => `No marks, but ${n} of the 14 checks could not be made here.`,
  },
  // Machine-drafted Hindi, awaiting a native reviewer.
  hi: {
    clean: (n) =>
      n === 14
        ? '14 जाँचों में कोई कमी नहीं मिली।'
        : `यहाँ लागू ${n} जाँचों में कोई कमी नहीं मिली। बाक़ी ${14 - n} के लिए यहाँ देखने को कुछ नहीं था।`,
    fullStop: '।',
    partlyHere: (n) => `14 में से ${n} जाँचें यहाँ हो नहीं सकीं।`,
    fileOdd: 'फ़ाइल में भी कुछ देखने लायक़ है, जो सबसे ऊपर लिखा है।',
    inLanguage: (n, name) => `${name} में ${n} निशान देखने हैं`,
    nothingIn: (name) => `${name} में कोई निशान नहीं।`,
    nothingLeftIn: (name) => `${name} में अब कोई निशान बाक़ी नहीं।`,
    letStand: (n) => `देखने को कुछ बाक़ी नहीं। आपने ${n} निशान वैसे ही रहने दिए।`,
    partlyIn: (n, name) => `${name} में 14 में से ${n} जाँचें हो नहीं सकीं।`,
    cleanWords: 'शब्दों पर कोई निशान नहीं। पर फ़ाइल में कुछ देखने लायक़ है, जो सबसे ऊपर लिखा है।',
    partly: (n) => `कोई निशान नहीं, पर 14 में से ${n} जाँचें यहाँ हो नहीं सकीं।`,
  },
};
