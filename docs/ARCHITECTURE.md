# How it is built

```
src/core/     the library: pure functions, no page, network, clock or randomness
src/cli/      reads bytes, calls the library, prints
src/web/      the pages, which call the same library
src/proof/    expected values with their sources, and the code that compares them; the program that plants changes
data/         example alerts, test files, templates, tables, labels (see data/SOURCES.md)
research/     the second opinions, run by hand
scripts/      building, packing fixtures, fetching sources, counting a folder of alerts
```

## From input to marks

1. **Read** (`read.ts`, `xml.ts`). Bytes are decoded by their byte order mark or declared encoding. Text that starts
   with `<` is XML; anything else is a plain message. The XML reader is our own, because the browser's and Node's differ
   and neither gives plain errors with line numbers. It refuses a DOCTYPE, so no outside file is ever opened, and it
   limits size, depth and element count.
2. **Structure** (`structure.ts`). A table of rules written from CAP 1.2 section 3.2. No schema file is bundled. A
   broken file still shows as much of its message as can be read, with the fault first.
3. **The phone** (`message.ts`, `phone.ts`). Picks the words a phone is likely to show and counts them exactly: which
   alphabet, how many parts, where each cut falls, and cell broadcast pages.
4. **Checks** (`checks/`, `proofread.ts`). Fourteen checks, each a function of one language block. Each ends as
   `marked`, `clear`, `not judged` or `does not apply`, so that "we cannot read this language" never looks like "fine".
5. **Words** (`wording/`, `foot.ts`). A mark carries a machine-readable reason and values. `explain` turns it into a note, the
   evidence, why it matters, a repair and the rule, in English or Hindi.
6. **Repair** (`draft.ts`). `applyEdits` changes a copy; `draftCap` writes a new file whose status is always `Draft`.

## Two texts: did the rewrite keep it?

`compareRewrite(official, rewrite, options)` in `src/core/rewrite/` is a second way in, beside `proofread`. It returns facts,
each with an outcome: `kept`, `changed`, `less exact`, `left out` or `not in the official text`, and the positions in both
texts.

- `official.ts` reads the official side: CAP by the same reader as above, or plain words. For CAP the times come from the
  file and the words, and either is enough.
- `levels.ts`, `said.ts` with `moments.ts`, `places.ts`, `amounts.ts` and `contacts.ts` each find one kind of fact.
  `notes.ts` sets apart what an AI writes to the editor. `index.ts` compares them. Whether there is advice comes from the same word lists as DO-1.
- Spanish has no agreed words for the levels, so `spanishLevel` says which agency uses a word for what. With `words` in the options,
  the newsroom's own list decides instead (`ownLevel`).
- In English, Spanish and Hindi the words are read. In any other language only digits, links and phone numbers are, and the
  result says so (`reach`).
- `src/core/requests.ts` holds the two requests that `/rewrite` copies, for a short English version and for a Spanish one, word for word as
  `study/rewrites` (request A) and `study/word-list` put them to the models. A test compares them with the files of those studies.
- `src/core/second-reader.ts` holds the question for a second AI, word for word as `study/second-reader` counted it, and reads an
  answer that keeps to the form. `find-quote.ts` looks up the quoted words in the text, because an AI can quote words that are not there.
  Nothing in this repository calls a model, apart from the scripts of the studies.
- `wording/` turns a fact into a sentence, in English or Hindi. The page `/rewrite` and `warnproof rewrite` print the same
  sentences.
- `scripts/us-alerts.mjs` writes the 971 alerts, `src/proof/pairs.ts` pairs them, `src/proof/planted.ts` plants the changes,
  `src/proof/handwritten.ts` runs the rewrites written by hand, `src/proof/ai-rewrites.ts` runs those of six AI models, which
  `scripts/ai-rewrites.mjs` packs from `study/rewrites`, and `scripts/rewrite-check.mjs` prints the results. The first page does not load any of this.

## Names of alerts in a program

`checkAlertNames(text, elsewhere)` in `src/core/alert-names.ts` is a third way in. It holds the 111 names of the US alert feed
and the seven that were changed, finds them in any text in the spellings that programs use, and says which are out of use.
`warnproof names` reads files that are named together as one program.

## The fourteen checks

| Id      | Asks                            | Rule                        |
| ------- | ------------------------------- | --------------------------- |
| WHO-1   | Who is speaking                 | 47 CFR 10.420; NIST TN 1827 |
| WHAT-1  | What the danger is              | 47 CFR 10.420; NIST TN 1827 |
| WHERE-1 | Is there a gap in the words     | CAP 1.2 section 3.2.2       |
| WHERE-2 | Which place                     | CAP 1.2 section 3.2.4       |
| WHERE-3 | Can a map read it               | CAP 1.2 section 3.2.4       |
| WHEN-1  | When does it end                | CAP 1.2 section 3.2.2       |
| WHEN-2  | Do the hours agree              | CAP 1.2 section 3.2.2       |
| DO-1    | What should the reader do       | 47 CFR 10.420; NIST TN 1827 |
| DO-2    | Does the action reach the phone | NIST TN 1827                |
| LANG-1  | Is the language label right     | IANA registry               |
| LANG-2  | Do the languages agree          | CAP 1.2 section 3.2.2       |
| LANG-3  | Is there only one language      | A fact, no rule             |
| PHONE-1 | What makes it expensive         | ETSI TS 123 038             |
| PHONE-2 | How long is it                  | ETSI TS 123 041; CAP 1.2    |

A mark is weighted `mend` (a reader cannot act, or the file contradicts itself), `ask` (a person should decide) or
`note`. There is no score.

## Use as a library

```js
import { explain, proofread } from 'warnproof';

const proof = proofread(xml);
for (const mark of proof.marks) if (mark.weight === 'mend') console.log(mark.check, explain(mark, 'en').note);
```

Install it from GitHub: `npm install github:AnupKumarJha/warnproof`. Positions in a mark are UTF-16 positions in the
untouched field, so an authoring tool can underline the very characters. From another language, run the command with
`--json`.

## Choices

- **No language model.** The same input always gives the same marks, offline, and each mark can be traced to a line. The question
  for a second AI is text to copy, and what comes back is never mixed with the marks.
- **Word lists only where needed**, widened after the sealed test, whose scores are kept as
  stored answers (see VALIDATION.md).
- **National tables as sets of characters.** Only membership changes a count.
- **The proof list is data.** Tests, `npm run proof` and the Proof page import the same `src/proof/checks.ts`.
