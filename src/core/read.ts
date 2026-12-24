/** Takes whatever a person pastes or drops and says what it is. */
import { looksEnglish } from './actions/index.ts';
import { namesHazard } from './checks/what.ts';
import { languageOfScript, scriptsOf, splitByScript } from './language.ts';
import { FIELD_LIMIT, noticesIn, textAlert, toAlert } from './message.ts';
import { checkRules, checkStructure, isSigned } from './structure.ts';
import type { FileFault, Reading, ReadOptions } from './types.ts';
import { decode, LIMITS, normaliseLines, parseXml, type XmlNode } from './xml.ts';

const fault = (code: string, message: string, path = '', line = 0): FileFault => ({
  code,
  path,
  line,
  message,
});

const nothing = (kind: Reading['kind'], ...faults: FileFault[]): Reading => ({
  kind,
  validCap: false,
  schemaValid: false,
  faults,
  notices: [],
  signed: false,
});

/** Files people drop by mistake, by their first bytes. */
function wrongFile(input: Uint8Array): string | undefined {
  const head = String.fromCharCode(...input.subarray(0, 8));
  if (head.startsWith('%PDF')) return 'This is a PDF. Open it, copy the words of the alert and paste them.';
  if (head.startsWith('PK\u0003\u0004'))
    return 'This is a Word, Excel or zip file. Open it, copy the words of the alert and paste them.';
  if (/^(?:\u0089PNG|\u00ff\u00d8\u00ff|GIF8)/.test(head))
    return 'This is a picture. Warnproof reads words. Type or paste the text of the alert.';
  return undefined;
}

/** Function words that settle a short text as English, and ones that settle it as something else. */
const ENGLISH = /\b(?:the|of|and|for|with|this|that|will|from|your|have|should|until|not|you|are)\b/gi;
const OTHER_LATIN =
  /(?<![\p{L}\p{M}])(?:de|la|el|los|les|le|des|una|un|und|der|die|das|het|een|para|por|pour|dan|yang|ng|ang|kwa|ya|di|na)(?![\p{L}\p{M}])/giu;

/** A guess the person can change. "und" means undetermined, and then the word lists stay out of it. */
export function guessLanguage(text: string): string {
  const script = scriptsOf(text)[0]?.[0];
  if (script === 'Devanagari') return 'hi';
  if (script && script !== 'Latin') return languageOfScript(script) ?? 'und';
  const english = text.match(ENGLISH)?.length ?? 0;
  const other = text.match(OTHER_LATIN)?.length ?? 0;
  if (other > english || !looksEnglish(text)) return 'und';
  return english > 0 || namesHazard(text) ? 'en' : 'und';
}

function readText(text: string, options: ReadOptions): Reading {
  const words = normaliseLines(text).trim();
  if (words.length > FIELD_LIMIT)
    return nothing(
      'text',
      fault(
        'too-long',
        `This text is longer than ${FIELD_LIMIT.toLocaleString('en')} characters. Paste one alert.`,
      ),
    );
  // Whoever names the language means the whole text.
  const parts = options.language ? [words] : splitByScript(words);
  const alert = textAlert(parts.map((text) => ({ text, language: options.language || guessLanguage(text) })));
  return {
    kind: 'text',
    alert,
    validCap: false,
    schemaValid: false,
    faults: [],
    notices: noticesIn(alert),
    signed: false,
  };
}

/** Root tags that are lists or pages, not alerts. */
function notAnAlert(root: XmlNode): string | undefined {
  const name = root.name.toLowerCase();
  if (name === 'rss' || name === 'feed' || name === 'rdf')
    return 'This is a list of alerts, not an alert. Open one entry and paste that.';
  if (name === 'html') return 'This is a web page, not an alert. Copy the words of the alert and paste them.';
  if (name !== 'alert')
    return `This is not a CAP alert. Its first tag is <${root.written.slice(0, 40)}>, and CAP starts with <alert>.`;
  return undefined;
}

function readCap(text: string, faults: FileFault[]): Reading {
  const { root, faults: xmlFaults } = parseXml(text);
  // A web page is rarely well-formed. Say what it is, not what is wrong with it.
  if (/^\s*<(?:!doctype\s+html|html)[\s>]/i.test(text))
    return nothing(
      'cap',
      fault('not-an-alert', 'This is a web page, not an alert. Copy the words of the alert and paste them.'),
    );
  const all = [...faults, ...xmlFaults.map((f) => fault(f.code, f.message, '', f.line))];
  if (!root) return nothing('cap', ...all);
  const wrong = notAnAlert(root);
  if (wrong) return nothing('cap', fault('not-an-alert', wrong, `/${root.name}`, root.line), ...all);
  // The shape of half a file says nothing, so the structure is checked only when the XML is whole.
  if (!xmlFaults.length) all.push(...checkStructure(root), ...checkRules(root));
  const alert = toAlert(root);
  const notices = noticesIn(alert, root);
  const signed = isSigned(root);
  if (signed)
    notices.unshift(
      fault('signed', 'This file carries a digital signature. Warnproof did not check it.', '/alert[1]'),
    );
  const schemaValid = all.every((f) => f.code === 'rule');
  return { kind: 'cap', alert, validCap: all.length === 0, schemaValid, faults: all, notices, signed };
}

/**
 * Reads CAP 1.2 XML or plain text. Never throws: what could not be read is explained in `faults`, and whatever could
 * be read of a broken file is still in `alert`.
 */
export function readAlert(input: string | Uint8Array, options: ReadOptions = {}): Reading {
  if (input.length > LIMITS.bytes)
    return nothing(
      'cap',
      fault(
        'too-large',
        'This file is larger than 8 MB. Real alerts are far smaller. Check that you chose the right file.',
      ),
    );
  const wrong = typeof input === 'string' ? undefined : wrongFile(input);
  if (wrong) return nothing('text', fault('not-text', wrong));
  const { text, encoding, badBytes } = decode(input);
  if (!text.trim()) return nothing('text', fault('empty', 'There is nothing here. Paste an alert first.'));
  // Words hold no NUL or other control bytes. An old Word file or a program does.
  // biome-ignore lint/suspicious/noControlCharactersInRegex: finding them is the point
  if (typeof input !== 'string' && /[\u0000-\u0008\u000e-\u001f]/.test(text) && !/^\s*</.test(text))
    return nothing(
      'text',
      fault('not-text', 'This is not a text file. Open it, copy the words and paste them.'),
    );
  if (options.as === 'text') return readText(text, options);
  const faults = badBytes
    ? [
        fault(
          'bad-bytes',
          `The bytes do not fit the encoding this file claims, so it was read as ${encoding}. Some letters may be wrong.`,
          '',
          1,
        ),
      ]
    : [];
  if (/^\s*</.test(text)) return readCap(text, faults);
  if (/^\s*(?:\{\s*["}]|\[\s*[{\]])/.test(text))
    return nothing('text', fault('json', 'This looks like JSON. Warnproof reads CAP XML or plain text.'));
  const reading = readText(text, options);
  return { ...reading, faults: [...faults, ...reading.faults] };
}
