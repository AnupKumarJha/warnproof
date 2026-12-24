/**
 * "Does it say what to do?" in Hindi. How the list was tested and changed is told in english.ts. The patterns look for
 * verbs in the forms used to ask politely (करें, जाएं, रखें) next to words that make them specific.
 */
import type { Found } from './index.ts';

const L = '(?<![\\p{L}\\p{M}])',
  R = '(?![\\p{L}\\p{M}])';
/** "बारिश आ जाए" says that rain may come. The same verb asks a person to go only when nothing like this stands before it. */
const HAPPENS = '(?<![\\p{L}\\p{M}])(?:आ|हो|भर|बढ़|बढ़|घट|रुक|थम|गिर|टूट|डूब|बह|फैल|फट|मिल|लग|बन|छा|पड़|पड़)';
const HI_DO = new RegExp(
  `${L}(?:(?:न|ना|नहीं|मत)\\s+)?(?:(?:कोशिश|प्रयास|यत्न)\\s+(?:न|ना|नहीं|मत)\\s+कर(?:ें|े|ना)|निकल(?:े|ें|ना|िए|िये)|चला(?:ये|यें|एं|एँ|ए|ना|इए|इये)|(?<!(?:दि|कि|लि)(?:ए|ये)\\s)(?<!${HAPPENS}\\s)जा(?:एं|एँ|यें|ए|ये|इए|इये)|(?:भोजन|खाना|पानी|दवाइयाँ|दवाइयां|दवाएं|नकदी|किट|टॉर्च)[^।|.]{0,60}?\\sरख(?:ें|े)|बच(?:ें|े|िए|ना)|(?:शरण|आश्रय|ओट)\\s+ल(?:ें|े|ीजिए)|ढक(?:ें|े|कर)|पहन(?:ें|े|िए)|पि(?:एं|एँ|यें|ए)|उबाल(?:ें|कर)|छोड़(?:ें|े|\\s+द(?:ें|े))|हट(?:ें|े|\\s+जाएं)|(?:प्रस्थान|पलायन)\\s+कर(?:ें|िए)|पहु(?:ं|ँ)च(?:ें|िए)|(?:शिफ्ट|शिफ़्ट|स्थानांतरित)\\s+(?:हो(?:ं|\\s+जा(?:एं|एँ|यें))|कर(?:ें|\\s+दें))|(?:न|ना|मत)\\s+चल(?:ें|िए)|(?:शरण|आश्रय)\\s+(?:न|ना|मत)\\s+लें|रुक(?:ें|े)|ठहर(?:ें|े)|(?:बंद|खाली|स्थगित|इस्तेमाल|उपयोग|प्रयोग|यात्रा|पार|धीमी|कम|सुरक्षित|चार्ज|इकट्ठा)\\s+(?:न\\s+|ना\\s+)?(?:कर(?:ें|े|\\s+द(?:ें|े)|ना)|रख(?:ें|े))|(?:घर|भवन|मकान|अंदर|दूर|भीतर|सुरक्षित\\s+स्थान)[^।|.]{0,24}?\\s(?:रह(?:ें|े|िए)|रख(?:ें|े)))${R}`,
  'u',
);
const HI_VAGUE = new RegExp(
  `${L}(?:सतर्क|सावधान|सचेत|जागरूक|तैयार)\\s+रह(?:ें|े)|सावधानी\\s+बरत(?:ें|े)|(?:निर्देश|दिशानिर्देश|दिशा-निर्देश|सलाह)[^।|.]{0,30}(?:पालन|मान)|(?:कॉल|संपर्क|सम्पर्क|फोन)\\s+कर(?:ें|े)${R}`,
  'u',
);

/** "खाली करने की जरूरत नहीं है" names an action and takes it back. */
const HI_NOT_NEEDED = /ने\s+की\s+(?:कोई\s+)?(?:आवश्यकता|ज़रूरत|ज़रूरत|जरूरत)\s+नहीं/u;

export function actionsHindi(text: string): Found[] {
  const out: Found[] = [];
  for (const m of text.matchAll(/[^।|.!?;\n]+/g)) {
    const sentence = m[0];
    const action = HI_DO.exec(sentence);
    if (action) {
      const comma = sentence.lastIndexOf(',', action.index) + 1;
      const lead = (sentence.slice(comma).match(/^\s*/) as RegExpMatchArray)[0].length;
      const from = comma + lead;
      const to = action.index + action[0].length;
      out.push({ kind: 'action', from: m.index + from, to: m.index + to, text: sentence.slice(from, to) });
      continue;
    }
    const kind = HI_NOT_NEEDED.test(sentence) ? 'unneeded' : HI_VAGUE.test(sentence) ? 'general' : undefined;
    if (kind) {
      const text = sentence.trim();
      const from = m.index + sentence.indexOf(text);
      out.push({ kind, from, to: from + text.length, text });
    }
  }
  return out;
}
