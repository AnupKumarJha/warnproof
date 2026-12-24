/** What the command line prints. Pure, so that it can be tested without a process. */
import {
  checksThatApply,
  explain,
  type InterfaceLanguage,
  type Mark,
  notChecked,
  type Proof,
} from '../core/index.ts';

interface Words {
  valid: string;
  invalid: string;
  plain: (language: string) => string;
  status: string;
  messages: (parts: number, characters: number, alphabet: string) => string;
  sixteenBit: string;
  noWords: string;
  notJudged: string;
  more: (n: number) => string;
  line: (n: number) => string;
  counts: (mend: number, ask: number) => string;
  clear: (checks: number) => string;
  clearWords: string;
  rules: string;
  notChecked: string;
}

const WORDS: Record<InterfaceLanguage, Words> = {
  en: {
    valid: 'Passes the CAP 1.2 schema and the rules we can check.',
    invalid: 'Does not pass the CAP 1.2 schema.',
    plain: (language) => `Plain text, read as "${language}".`,
    status: 'Status',
    messages: (n, c, a) => `${n} ${n === 1 ? 'message' : 'messages'}, ${c} characters, ${a}`,
    sixteenBit: '16-bit',
    noWords: 'no words for a phone',
    notJudged: 'not judged',
    more: (n) => `and ${n} more`,
    line: (n) => `line ${n}`,
    counts: (mend, ask) => `${mend} ${mend === 1 ? 'kind' : 'kinds'} of mark to mend, ${ask} to ask.`,
    clear: (n) => `No problems found by the ${n} checks that apply here, of 14.`,
    clearWords: 'No marks on the words. See the lines about the file above.',
    rules: 'Passes the CAP 1.2 schema, but breaks rules of the standard.',
    notChecked: 'Not checked: whether the forecast, the place, the advice or the translation is right.',
  },
  // Machine-drafted Hindi, awaiting a native reviewer.
  hi: {
    valid: 'फ़ाइल CAP 1.2 के ढाँचे और उन नियमों पर खरी है जिन्हें हम जाँच सकते हैं।',
    invalid: 'फ़ाइल CAP 1.2 के ढाँचे पर खरी नहीं है।',
    plain: (language) => `सादा पाठ, भाषा "${language}" मानी गई।`,
    status: 'स्थिति',
    messages: (n, c, a) => `${n} संदेश, ${c} अक्षर-चिह्न, ${a}`,
    sixteenBit: '16-बिट',
    noWords: 'फ़ोन के लिए कोई शब्द नहीं',
    notJudged: 'जाँचा नहीं गया',
    more: (n) => `और ${n}`,
    line: (n) => `पंक्ति ${n}`,
    counts: (mend, ask) => `${mend} तरह के निशान सुधारने हैं, ${ask} पूछने हैं।`,
    clear: (n) => `14 में से यहाँ लागू ${n} जाँचों में कोई कमी नहीं मिली।`,
    clearWords: 'शब्दों पर कोई निशान नहीं। फ़ाइल के बारे में ऊपर लिखी पंक्तियाँ देखें।',
    rules: 'ढाँचा CAP 1.2 का है, पर मानक के नियम टूटते हैं।',
    notChecked: 'यह नहीं जाँचा गया: पूर्वानुमान, स्थान, सलाह या अनुवाद सही है या नहीं।',
  },
};

/** An alert is somebody else's text. It must not be able to move the cursor or reorder what a terminal shows. */
export const printable = (text: string): string =>
  text
    // Line breaks become spaces, but runs of spaces stay: a double space is often where a place went missing.
    .replace(/[\t\n\r\u2028\u2029]+/g, ' ')
    // biome-ignore lint/suspicious/noControlCharactersInRegex: removing them is the point
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim();

const kinds = (marks: readonly Mark[], weight: Mark['weight']): number =>
  new Set(marks.filter((m) => m.weight === weight).map((m) => m.check)).size;

/** 0: nothing to mend. 1: something to mend, or a broken file. With `strict`, a question counts too. */
export function exitCode(proof: Proof, strict = false): 0 | 1 {
  const { reading, marks } = proof;
  const broken = !reading.alert || (reading.kind === 'cap' && !reading.validCap);
  return broken || marks.some((m) => m.weight === 'mend' || (strict && m.weight === 'ask')) ? 1 : 0;
}

export function report(name: string, proof: Proof, language: InterfaceLanguage = 'en'): string {
  const w = WORDS[language];
  const { reading, phones, marks, outcomes } = proof;
  const { alert, faults } = reading;
  const out = [printable(name)];
  if (reading.kind === 'cap') {
    const status = alert?.status ? ` ${w.status}: ${printable(alert.status)}.` : '';
    out.push(`${reading.validCap ? w.valid : reading.schemaValid ? w.rules : w.invalid}${status}`);
  } else if (alert) out.push(w.plain(alert.infos.map((i) => printable(i.language)).join('", "')));
  for (const f of faults.slice(0, 10))
    out.push(`  ${f.line ? `${w.line(f.line)}: ` : ''}${printable(f.message)}`);
  if (faults.length > 10) out.push(`  ${w.more(faults.length - 10)}`);
  for (const notice of reading.notices) out.push(`  ${printable(notice.message)}`);
  if (!alert) return out.join('\n');

  for (const phone of phones) {
    const { sms } = phone;
    const tag = printable(alert.infos[phone.info]?.language ?? '');
    const size = sms.parts.length
      ? w.messages(sms.parts.length, sms.characters, sms.encoding === 'GSM-7' ? 'GSM-7' : w.sixteenBit)
      : w.noWords;
    out.push('', `${tag}  ${size}`);
    if (sms.parts.length) out.push(`  "${printable(sms.text)}"`, '');
    for (const mark of marks.filter((m) => m.info === phone.info)) {
      const { note, detail } = explain(mark, language);
      out.push(`  ${mark.weight.padEnd(5)} ${mark.check.padEnd(8)} ${printable(`${note} ${detail}`)}`);
    }
    const unjudged = outcomes.filter((o) => o.info === phone.info && o.outcome === 'not judged');
    if (unjudged.length) out.push(`  ${w.notJudged}: ${unjudged.map((o) => o.check).join(', ')}`);
  }

  const [mend, ask] = [kinds(marks, 'mend'), kinds(marks, 'ask')];
  const odd = reading.notices.some((n) => n.code !== 'signed');
  const summary =
    mend || ask
      ? `${w.counts(mend, ask)} `
      : exitCode(proof)
        ? ''
        : `${odd ? w.clearWords : w.clear(checksThatApply(outcomes))} `;
  out.push('', `${summary}${w.notChecked}`);
  return out.join('\n');
}

/** The whole result, with each mark explained, for another program. */
export const asData = (name: string, proof: Proof, language: InterfaceLanguage = 'en') => ({
  file: name,
  ...proof,
  marks: proof.marks.map((mark) => ({ ...mark, explanation: explain(mark, language) })),
  notChecked: notChecked(language),
});
