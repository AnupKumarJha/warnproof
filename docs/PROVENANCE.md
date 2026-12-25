# Who wrote this, and who has checked it

**The code, the texts and the design were written by Claude, an AI model by Anthropic**, in December 2026, under the
direction of Anup Kumar Jha, who maintains the project and is responsible for it.

## Checked by a machine

- 115 checks against published standards, test files, official templates, labels and planted changes (`npm run proof`): 99
  match, 16 differ and say why.
- Message counts compared with a program written by someone else, and the format check compared with libxml2 and the
  official schema. The commands and results are in [VALIDATION.md](VALIDATION.md).
- Tests for ugly input: broken files, wrong encodings, huge files, attacks through XML, right-to-left text.
- The site: accessibility rules (axe, WCAG 2.2 AA) on every page in light and dark, on a phone and a desktop; keyboard
  only; with the connection off.

## Checked by nobody yet

- No emergency manager, meteorologist or telecommunications engineer has reviewed it.
- No person has labelled an alert. The labels behind "does it say what to do" were made by two language models in
  separate runs, and both are by the same company as the author of the code.
- No native reader has reviewed the Hindi. It is machine-drafted. So are the Spanish and Hindi examples of the rewrite page.
- The 88 differences found in the US alerts were read and judged by the AI model that wrote the rules, not by a forecaster.
  The same model wrote the 180 rewrites by hand that test those rules. No newsroom or agency text was used.
- The first two studies in `study/` were planned, run and written by AI models, mostly by Claude. The 480 replies were read by models of three makers.
  No person has checked a reading, and Claude models are among the six that were measured.
- The third study, about alert names in programs, was read by two AI models and written by Claude. No person has checked it, and
  the people who keep those programs have not been told yet.
- The fourth study, about a question for a second AI, was planned, run and written by Claude, which also judged the 26 questions
  about right texts. One of its three readers is a Claude model. No person has checked it.
- The fifth study, about one more sentence in the English request, was planned, run and written by Claude, which also decided which
  versions are wrong, after two models of another maker had read them. No person has checked it.
- The sixth study, about the Spanish words of newsrooms, was read by two AI models, Claude and a Gemini model, and written by Claude. The
  pages are listed in a file that is not public, so that no newsroom looks bad. No person has checked it.
- Nobody has tested whether a mark helps the person who receives a warning.
- The Spanish half of the opening example is machine-drafted. The example is invented. It replaced a real alert, made
  anonymous, on 25 December 2026.

## Where the material comes from

Standards were read at their publishers and rules were implemented from them. No code under the GPL or AGPL was copied
or translated. The alphabet tables come from Android (Apache-2.0) and were compared with the print of the standard.
Every file in `data/` is listed with its origin, terms and checksum in [data/SOURCES.md](../data/SOURCES.md). The
typefaces are Anek Devanagari and Kalam, both under the SIL Open Font License 1.1; the licences are in `data/licences/`.
