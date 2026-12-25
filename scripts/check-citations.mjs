// Looks up every passage, title and test name that the proof page and the rules page cite, in the cited file itself.
//   node scripts/fetch-sources.mjs && npm run build:lib && node scripts/check-citations.mjs
// Needs pdftotext (poppler). When all are found it writes data/oracle/citations.json, and the test suite refuses any
// citation that is not in that list. So a changed citation has to be looked up again before the tests pass.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { citationLines, citations } from '../lib/citations.js';

const PRIVATE = 'data/private';
const raw = (name) => readFileSync(`${PRIVATE}/${name}`, 'utf8');
/** Spacing, the shape of quotation marks and the length of dashes are typesetting, not words. */
const fold = (text) =>
  text
    .replace(/[“”‘’"]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
const holds = (text, words) => fold(text).includes(fold(words));

const ENTITIES = { nbsp: ' ', lt: '<', gt: '>', amp: '&', quot: '"', ndash: '–', mdash: '—' };
const fromHtml = (html) =>
  html
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, '')
    .replaceAll('¶', '')
    .replace(/<\/(?:p|tr|h\d|li|div|td)>|<br[^>]*>/gi, '¶')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&(\w+);/g, (all, name) => ENTITIES[name] ?? all)
    .replace(/\s+/g, ' ')
    .replace(/ *¶[ ¶]*/g, '\n');
const cap = fromHtml(new TextDecoder('windows-1252').decode(readFileSync(`${PRIVATE}/CAP-v1.2-os.html`)));

/** The text from one heading of the standard to the next. The contents list comes first, so the last match counts. */
function capSection(name) {
  const starts = [...cap.matchAll(/^(?:(3(?:\.\d+)+)|Appendix [A-Z]|(A\.\d)\.)(?=\s)/gm)];
  const k = starts.findLastIndex((m) => (m[1] ?? m[2]) === name);
  return k < 0 ? undefined : cap.slice(starts[k].index, starts[k + 1]?.index);
}
/** The entry of one element within a section, such as "sender" in 3.2.1. */
function capElement(section, name) {
  const from = section.search(new RegExp(`^ ?${name} ?\\ncap\\.`, 'm'));
  if (from < 0) return undefined;
  const rest = section.slice(from + name.length + 2);
  const next = rest.search(/^ ?\w+ ?\ncap\./m);
  return next < 0 ? rest : rest.slice(0, next);
}

function inStandard({ where, quotes }) {
  const place = /(?:section |Appendix )((?:3|A)(?:\.\d+)+)(?:, (\w+))?/i.exec(where);
  const section = place && capSection(place[1]);
  if (!section) return ['no such section'];
  // The appendix holds whole alerts, where the word after the number is a tag in one of them.
  const inside = place[2] && place[1].startsWith('3.2') ? capElement(section, place[2]) : section;
  if (!inside) return [`no ${place[2]} in ${place[1]}`];
  return quotes.filter((q) => !holds(inside, q));
}

function inPdf(file, { where, quotes }) {
  const [first, second] = where.split(', and Annex ');
  if (second)
    return [
      ...inPdf(file, { where: first, quotes: quotes.slice(0, 1) }),
      ...inPdf(file, { where: `Annex ${second}`, quotes: quotes.slice(1) }),
    ];
  const read = (from, to) =>
    execFileSync('pdftotext', ['-layout', '-f', `${from}`, '-l', `${to}`, `${PRIVATE}/${file}`, '-'], {
      encoding: 'utf8',
      maxBuffer: 1 << 26,
    });
  const [, count, number] = /(PDF )?page (\d+)/.exec(where) ?? [];
  if (!number) return ['no page is named'];
  // Technical Note 1827 prints its own numbers: page 12 is the nineteenth of the file.
  const page = Number(number) + (!count && file.startsWith('NIST') ? 7 : 0);
  const text = read(page, page);
  const missing = quotes.filter((q) => !holds(text, q));
  const table = /Table [\d.]+\d/.exec(where)?.[0];
  if (table && !holds(text, table)) missing.push(table);
  // The clause named must be the last one that began before the words do.
  const clause = /(?:clause|Annex) ([A-Z\d][\d.]*)/i.exec(where)?.[1];
  if (clause && !missing.length && quotes[0]) {
    const before = `${read(1, page - 1)}\n${text.slice(0, reach(text, quotes[0]))}`;
    const headings = [...before.matchAll(/^\f?((?:[A-D]\.)?\d+(?:\.\d+)*)\s+[A-Z][^\n.]*$/gm)].map(
      (m) => m[1],
    );
    const last = headings.findLast((h) => h.split('.')[0] === clause.split('.')[0]);
    if (last !== clause) missing.push(`clause ${clause} (the words are in ${last})`);
  }
  return missing;
}
/** How much of a page it takes for the words to be in it. */
function reach(text, words) {
  let end = 0;
  while (end < text.length && !holds(text.slice(0, end), words)) end++;
  return end;
}

/** A name must be a test, or stand in the code of one: an import line proves nothing. */
function inJava({ where }) {
  const [file, name] = where.split(', ');
  const code = raw(file)
    .split('\n')
    .filter((l) => !l.startsWith('import '))
    .join('\n');
  const known = name?.startsWith('test')
    ? code.includes(`void ${name}(`)
    : new RegExp(`\\b${name}\\b`).test(code);
  return name && known ? [] : [name ?? 'no name'];
}
/** A title must be a whole title, not a part of one. */
const inTwilio = ({ quotes }) =>
  quotes.filter(
    (q) =>
      !['testDescription: ', 'describe(', 'test('].some((w) => raw('index.test.js').includes(`${w}'${q}'`)),
  );

const word = execFileSync('unzip', ['-p', `${PRIVATE}/fcc-templates.docx`, 'word/document.xml'], {
  encoding: 'utf8',
  maxBuffer: 1 << 26,
});
const fcc = word.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '');
const { languages, templates } = JSON.parse(readFileSync('data/fcc-templates.json', 'utf8'));
function inTemplates({ where, quotes }) {
  const missing = quotes.filter((q) => !holds(fcc, q));
  const names = languages.map((l) => l.name);
  // "Flash Flood Warning, Hindi" names a text, "18 templates in 15 languages" a count.
  const [name, rest] = where.split(', ');
  if (/^[A-Z\d]\w* (?!templates|18)[A-Z]/.test(name)) {
    if (!templates.includes(name) || !holds(fcc, name)) missing.push(name);
    const language = names.find((n) => rest?.startsWith(n));
    if (!language || !holds(fcc, `${language} Templates`)) missing.push(`language in "${rest}"`);
  } else if (/18 templates in 14 languages/.test(where)) {
    if (names.length !== 15 || !names.includes('English')) missing.push('14 languages');
  } else {
    if (!/18 templates/.test(where) || templates.length !== 18) missing.push('18 templates');
    if (/15 languages/.test(where) && [...fcc.matchAll(/^.+ Templates$/gm)].length !== 15)
      missing.push('15 languages');
  }
  return missing;
}
function inRegistry({ where }) {
  const records = raw('language-subtag-registry.txt').split('%%');
  const field = /^Suppress-Script fields of (\d+) languages$/.exec(where);
  const of = (tag) => records.filter((r) => /^Type: language$/m.test(r) && tag.test(r)).length;
  if (field)
    return of(/^Suppress-Script: /m) === Number(field[1]) ? [] : [`${of(/^Suppress-Script: /m)} languages`];
  const none = /^No record with Subtag: (\w+)$/.exec(where);
  return none && of(new RegExp(`^Subtag: ${none[1]}$`, 'm')) === 0 ? [] : [where];
}
/** Files of others that are kept here byte for byte, and our own records of what another program answered. */
function inRepository({ where, quotes }) {
  const [path] = where.split(/, | /);
  const here = path
    .replace(/^testdata\//, 'data/fixtures/google/')
    .replace(/^(sc|tg)\//, 'data/fixtures/wmo/$1-');
  return existsSync(here) ? quotes.filter((q) => !readFileSync(here, 'utf8').includes(q)) : [path];
}

const page = (file) => {
  const text = fromHtml(raw(file));
  return ({ quotes }) => quotes.filter((q) => !holds(text, q));
};
const both = ({ quotes: [foot, height] }) => [
  ...page('nist-sp811-b.html')({ quotes: [foot] }),
  ...inStandard({ where: 'section 3.2.4, altitude', quotes: [height] }),
];
/** By address, the first that fits. */
const LOOK = [
  [/CAP-v1\.2-os\.html$/, inStandard],
  [/ts_123\w+\.pdf$|NIST\.TN\.1827\.pdf$|CAP_Alert_Elements\.pdf$/, (c) => inPdf(c.url.split('/').pop(), c)],
  [/cap-library.*java\/test$/, inJava],
  [/index\.test\.js$/, inTwilio],
  [/FillableAlertTemplates/, inTemplates],
  [/language-subtag-registry$/, inRegistry],
  [/cfr\/text\/47\/10\.420$/, page('cfr-10.420.html')],
  [/cfr\/text\/47\/10\.430$/, page('cfr-10.430.html')],
  [/special-publication-811/, both],
  [/./, inRepository],
];

let wrong = 0;
for (const c of citations()) {
  const look = LOOK.find(([address]) => address.test(c.url))[1];
  const missing = look(c);
  // Without a name or a quotation there is nothing a reader could search for.
  const vague = [inStandard, inTwilio].includes(look) && !c.quotes.length;
  if (!missing.length && !vague) continue;
  wrong++;
  console.log(`NOT FOUND  ${c.id}\n  ${c.where}\n  ${vague ? 'quotes nothing' : missing.join('\n  ')}`);
}
console.log(`${citations().length} citations looked up, ${wrong} not found.`);
if (!wrong) writeFileSync('data/oracle/citations.json', `${JSON.stringify(citationLines(), null, 2)}\n`);
process.exit(wrong ? 1 : 0);
