# Who wrote this, and who has checked it

**The code, the texts and the design were written by Claude, an AI model by Anthropic**, in December 2026, under the
direction of Anup Kumar Jha, who chose the problem and is responsible for the project.

## Checked by a machine

- 94 checks against published standards, test files, official templates and labels (`npm run proof`): 89 match, 5 differ
  and say why.
- Message counts compared with a program written by someone else, and the format check compared with libxml2 and the
  official schema. The commands and results are in [VALIDATION.md](VALIDATION.md).
- Tests for ugly input: broken files, wrong encodings, huge files, attacks through XML, right-to-left text.
- The site: accessibility rules (axe, WCAG 2.2 AA) on every page in light and dark, on a phone and a desktop; keyboard
  only; with the connection off.

## Checked by nobody yet

- No emergency manager, meteorologist or telecommunications engineer has reviewed it.
- No person has labelled an alert. The labels behind "does it say what to do" were made by two language models in
  separate runs, and both are by the same company as the author of the code.
- No native reader has reviewed the Hindi. It is machine-drafted.
- Nobody has tested whether a mark helps the person who receives a warning.
- The Spanish half of the opening example is machine-drafted. The example is invented; until 25 December 2026 a real alert
  with its agency, state and codes removed stood there, and that agency has not been contacted.

## Where the material comes from

Standards were read at their publishers and rules were implemented from them. No code under the GPL or AGPL was copied
or translated. The alphabet tables come from Android (Apache-2.0) and were compared with the print of the standard.
Every file in `data/` is listed with its origin, terms and checksum in [data/SOURCES.md](../data/SOURCES.md). The
typefaces are Anek Devanagari and Kalam, both under the SIL Open Font License 1.1; the licences are in `data/licences/`.
