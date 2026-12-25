/** The published files and texts the checks run on, and the places they come from. */
import examples from '../../data/examples.json';
import templates from '../../data/fcc-templates.json';
import fixtures from '../../data/fixtures.json';
import { type Alert, type Proof, proofread, readAlert } from '../core/index.ts';
import type { Source } from './harness.ts';

const FILES: Record<string, string | { base64: string }> = { ...fixtures, ...examples };

/** The exact bytes of a file under data/fixtures or data/examples. */
export function file(name: string): Uint8Array {
  const packed = FILES[name];
  if (packed === undefined) throw new Error(`There is no file ${name}.`);
  if (typeof packed === 'string') return new TextEncoder().encode(packed);
  return Uint8Array.from(atob(packed.base64), (c) => c.charCodeAt(0));
}
export const textOf = (name: string): string => new TextDecoder().decode(file(name));

export function alertIn(input: string | Uint8Array): Alert {
  const { alert } = readAlert(input);
  if (!alert) throw new Error('The alert could not be read.');
  return alert;
}
/** Passes the schema, which is what the published test files are about. */
export const isValid = (input: string | Uint8Array): boolean => readAlert(input).schemaValid;
export const countReason = (proof: Proof, reason: string | RegExp): number =>
  proof.marks.filter((m) => (typeof reason === 'string' ? m.reason === reason : reason.test(m.reason)))
    .length;
export const marksOn = (input: string | Uint8Array, reason: string | RegExp): number =>
  countReason(proofread(input), reason);

/** Google's test alert, changed the way its own tests change it. */
export const australia = (change: (xml: string) => string = (x) => x): string =>
  change(textOf('google/australia.cap'));

export const LANGUAGES = templates.languages;
export const TEMPLATES = templates.templates;
export function template(tag: string, name: string): string {
  const text = LANGUAGES.find((l) => l.tag === tag)?.texts[TEMPLATES.indexOf(name)];
  if (text === undefined) throw new Error(`There is no ${name} in ${tag}.`);
  return text;
}
/** A template with its blanks filled in: a sender, a district in Bihar, a time, and no link. */
export const filled = (text: string): string =>
  text
    .replaceAll('[SENDING AGENCY]', 'SDMA')
    .replaceAll('[LOCATION]', 'Supaul')
    .replaceAll('[TIME]', '18:00')
    .replaceAll('[URL]', '')
    .trim();

const from =
  (title: string, url: string) =>
  (where: string): Source => ({ title, where, url });
const ETSI = 'https://www.etsi.org/deliver/etsi_ts/123000_123099';
export const CAP = from(
  'OASIS, Common Alerting Protocol 1.2',
  'https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2-os.html',
);
export const WMO = from(
  'WMO capvalidator, test files',
  'https://github.com/World-Meteorological-Organization/capvalidator/tree/main/tests/data',
);
export const GOOGLE = from(
  'Google cap-library, tests',
  'https://github.com/google/cap-library/tree/master/java/test',
);
export const GOOGLE_FILES = from(
  'Google cap-library, test files',
  'https://github.com/google/cap-library/tree/master/testdata',
);
export const SEGMENTS = from(
  'Twilio, message-segment-calculator 1.3.1',
  'https://github.com/TwilioDevEd/message-segment-calculator/blob/v1.3.1/tests/index.test.js',
);
export const TS038 = from(
  'ETSI TS 123 038 V18.0.0, alphabets',
  `${ETSI}/123038/18.00.00_60/ts_123038v180000p.pdf`,
);
export const TS040 = from(
  'ETSI TS 123 040 V18.0.0, messages in parts',
  `${ETSI}/123040/18.00.00_60/ts_123040v180000p.pdf`,
);
export const TS041 = from(
  'ETSI TS 123 041 V18.8.0, cell broadcast',
  `${ETSI}/123041/18.08.00_60/ts_123041v180800p.pdf`,
);
export const FCC = from(
  'US FCC, alert templates in 15 languages, DA 25-12',
  'https://www.fcc.gov/sites/default/files/FillableAlertTemplates-WEA-MultilingualOrder.docx',
);
export const IANA = from(
  'IANA, language subtag registry, 30 November 2026',
  'https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry',
);
export const CFR = (part: '10.420' | '10.430', where: string): Source => ({
  title: `United States, 47 CFR ${part}`,
  where,
  url: `https://www.law.cornell.edu/cfr/text/47/${part}`,
});
export const LABELS = (where: string): Source => ({
  title: 'Our own labels, by two language models, not by people',
  where,
  url: 'https://github.com/AnupKumarJha/warnproof/tree/main/data/labels',
  own: 'labels',
});
