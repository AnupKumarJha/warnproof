/** Every type a caller of the library meets. */

export type Encoding = 'GSM-7' | 'UCS-2';
/** mend: a reader cannot act, or the file contradicts itself. ask: a person should decide. note: worth knowing. */
export type Weight = 'mend' | 'ask' | 'note';

export const CHECKS = [
  'WHO-1',
  'WHAT-1',
  'WHERE-1',
  'WHERE-2',
  'WHERE-3',
  'WHEN-1',
  'WHEN-2',
  'DO-1',
  'DO-2',
  'LANG-1',
  'LANG-2',
  'LANG-3',
  'PHONE-1',
  'PHONE-2',
] as const;
export type CheckId = (typeof CHECKS)[number];

export type FieldName =
  'phone' | 'headline' | 'description' | 'instruction' | 'area' | 'expires' | 'language';
export type Outcome = 'marked' | 'clear' | 'not judged' | 'does not apply';
export type InterfaceLanguage = 'en' | 'hi';

/** Something wrong with, or odd about, the file itself. */
export interface FileFault {
  /** Stable name of the kind of fault, for example "missing", "value", "doctype". "rule" is one that the schema allows. */
  code: string;
  /** Where in the file, for example "/alert[1]/info[2]/area[1]". Empty when it concerns the whole file. */
  path: string;
  /** Line in the file, from 1. Zero when it concerns the whole file. */
  line: number;
  /** One plain English sentence. */
  message: string;
}

export interface Reading {
  kind: 'cap' | 'text';
  /** Undefined when nothing could be read at all; `faults` then says why. */
  alert?: Alert;
  /** True only for CAP 1.2 that passes the schema and keeps the rules beyond it that we can check. Never for plain text. */
  validCap: boolean;
  /** Passes the schema of section 3.4. The rules of section 3.2 may still be broken: those faults have the code "rule". */
  schemaValid: boolean;
  /** What breaks the format. */
  faults: FileFault[];
  /** What the format allows but a person should know, such as web code inside the words. */
  notices: FileFault[];
  /** A digital signature is present. It is never checked. */
  signed: boolean;
}

export interface Area {
  desc: string;
  polygons: string[];
  circles: string[];
  geocodes: [name: string, value: string][];
  altitude?: string;
  ceiling?: string;
}

export interface Resource {
  description: string;
  mimeType: string;
  size?: string;
  uri?: string;
  derefUri?: string;
  digest?: string;
}

/** One language block of an alert (CAP `<info>`). */
export interface Info {
  /** Position in the alert, from 0. */
  index: number;
  /** As written in the file, or "en-US", which CAP 1.2 section 3.2.2 says an absent language means. */
  language: string;
  languageDeclared: boolean;
  event: string;
  responseTypes: string[];
  urgency: string;
  severity: string;
  certainty: string;
  effective?: string;
  onset?: string;
  expires?: string;
  senderName: string;
  headline: string;
  description: string;
  instruction: string;
  web: string;
  contact: string;
  parameters: [name: string, value: string][];
  areas: Area[];
  /** The fields below are read by no check. They are kept so that a draft loses nothing. */
  categories?: string[];
  audience?: string;
  eventCodes?: [name: string, value: string][];
  resources?: Resource[];
}

export interface Alert {
  identifier: string;
  sender: string;
  sent: string;
  status: string;
  msgType: string;
  scope: string;
  references: string;
  infos: Info[];
  /** The fields below are read by no check. They are kept so that a draft loses nothing. */
  source?: string;
  restriction?: string;
  addresses?: string;
  codes?: string[];
  note?: string;
  incidents?: string;
}

/**
 * One pencil mark. `from` and `to` are UTF-16 positions in the text of `field` as it stands in the alert
 * (or in `PhoneView.text` when the field is "phone"). When they are equal the mark is an insertion point.
 */
export interface Mark {
  check: CheckId;
  weight: Weight;
  /** Which language block, from 0. */
  info: number;
  /** The other block, when the mark is about two languages that do not agree. A reader of either should see it. */
  with?: number;
  field: FieldName;
  /** Which area of the block, from 0, when `field` is "area". */
  area?: number;
  from: number;
  to: number;
  /** The exact words the mark is about, sometimes with a few neighbours. Empty when nothing is there. */
  quote: string;
  /** Machine-readable reason, for example "gap.place", "hours.differ", "height.feet". */
  reason: string;
  /** Values the wording needs, for example { stated: 3, file: 6 }. */
  values: Record<string, string | number>;
}

export interface CheckOutcome {
  check: CheckId;
  info: number;
  outcome: Outcome;
}

/** A piece of a message as the network cuts it. `used` and `room` count characters or 16-bit units. */
export interface Part {
  from: number;
  to: number;
  used: number;
  room: number;
}

export interface Sms {
  text: string;
  encoding: Encoding;
  /** Characters as a person would type them (code points). */
  characters: number;
  /** What they cost: extension characters count twice in GSM-7. */
  units: number;
  parts: Part[];
  /** Every character that forces the 16-bit alphabet. */
  forcing: { char: string; at: number; code: string }[];
}

/** The same text sent with a national alphabet table of 3GPP TS 23.038 Annex A. */
export interface TableSms {
  language: string;
  locking: boolean;
  single: boolean;
  units: number;
  parts: Part[];
}

export interface Broadcast {
  encoding: Encoding;
  pages: Part[];
  fits: boolean;
  maxPages: 15;
}

/**
 * Which words go to the phone. "auto" is the best guess from the file: the US phone text if there is one, then the
 * headline. With `{ text }` the words are given by the caller, for one block or, without `info`, for every block.
 */
export type PhoneSource = 'auto' | 'headline' | 'headline+instruction' | { text: string; info?: number };

export interface PhoneView {
  info: number;
  text: string;
  /** Where the words came from: "headline", "description", "event", "headline+instruction", "CMAMlongtext", "CMAMtext" or "given". */
  source: string;
  /** Which stretch of `text` is which field of the alert, so that marks on a field can be shown on the phone. */
  pieces: { field: 'headline' | 'description' | 'instruction'; from: number; to: number }[];
  sms: Sms;
  broadcast: Broadcast;
  /** Present only when a national table exists for the language, fits the text and saves messages. */
  withTables?: TableSms;
}

export interface Proof {
  version: 1;
  /** Version of the fourteen checks. */
  rules: string;
  reading: Reading;
  phones: PhoneView[];
  /** Per language block, then mend, ask, note, then the order of `CHECKS`. */
  marks: Mark[];
  outcomes: CheckOutcome[];
  /** Always present, always the same seven sentences. */
  notChecked: readonly string[];
}

export interface ReadOptions {
  /** Treat the input as plain text whatever it looks like. */
  as?: 'text';
  /** Language of plain text, for example "hi". Guessed when absent. Ignored for CAP, which declares its own. */
  language?: string;
}

export interface ProofreadOptions extends ReadOptions {
  phone?: PhoneSource;
  /** The time where the reader is, in CAP form. With it, a date in plain text that is already over is asked about. */
  now?: string;
}
