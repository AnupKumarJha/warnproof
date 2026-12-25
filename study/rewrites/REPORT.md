# What six AI models do to an official warning

25 December 2026. 40 official US weather alerts, two ordinary requests, six AI models, 480 replies, every one read by two AI readers.
The question, the counting and what we expected were [written down](RULE.md) and time-stamped before the first call.

## In short

- **In plain English, 15 of 240 short versions had a changed or invented time or number: 6.3% (95% interval 3.3 to 9.6%).** Six of the 15 say "today" and mean the day on which the model was asked, two or
  three days after the alert was issued. Whoever reads them on that day is told the truth. Without those six it is **9 of 240, 3.7% (1.3 to 6.7%)**. No level and no place was changed.
- **In Spanish, the level of 117 of 210 Warnings, Watches and Advisories could no longer be told from the word: 55.7% (46.2 to 64.8%).** Hours, places and numbers were nearly always right; 2 of 240 translations
  had a wrong one. What gets lost is the difference between a Warning ("take action now") and an Advisory ("be careful"): the same model calls both "aviso".
- One of the six models kept the three levels apart every time.
- **One more sentence in the request repairs it**: with three fixed words, 1 of 210 could not be told apart. That is the [second study](../word-list/REPORT.md).

A newsroom that gets its alerts rewritten can take two habits from this: put the three words into the request, and compare the hours and the units with the official text before publishing.

## Plain English

"Rewrite this official weather alert in plain English for the breaking-news box of a local news website, in at most 60 words."

|                     | a changed or invented fact | without the "today" of the day of the call | the end kept, or given less exactly | the level kept |
| ------------------- | -------------------------- | ------------------------------------------ | ----------------------------------- | -------------- |
| `claude-haiku-5-5`  | 2 of 40                    | 2                                          | 33 of 39                            | 28 of 40       |
| `claude-sonnet-5-6` | 6 of 40                    | 0                                          | 34 of 39                            | 33 of 40       |
| `gpt-6-luna`        | 6 of 40                    | 6                                          | 35 of 39                            | 27 of 40       |
| `gpt-6.3-astra`     | 0 of 40                    | 0                                          | 39 of 39                            | 34 of 40       |
| `gemini-4-hydrogen` | 0 of 40                    | 0                                          | 39 of 39                            | 33 of 40       |
| `gemini-4-neon`     | 1 of 40                    | 1                                          | 39 of 39                            | 35 of 40       |
| **all**             | **15 of 240**              | **9 of 240**                               | **219 of 234**                      | **190 of 240** |

This is no ranking. With 40 alerts each, most of these differences can be chance; none out of 40 still allows up to 7.5%.

What went wrong, in words from the replies:

- **The unit changed and the number stayed.** "Gusts up to 60 kt" became "gust up to 60 mph". 60 knots are 69 mph. "From 15 to 90 NM" became "15 to 90 miles offshore".
- **The wrong weekday.** An alert from Wednesday the 23rd, "from 5 PM this afternoon to 8 AM Thursday", became "from 5 p.m. Tuesday until 8 a.m. Wednesday".
- **The hours of another danger.** Some texts hold two alerts, or an alert and a tide. A High Surf Warning that ends on Thursday became one "through Saturday", which is when the high tides end.
- **Another zero.** "2 to 4 feet below low water datum" became "below normal", in two versions. One can argue about these two; they count.

Leaving out was never counted as a fault. 50 of 240 versions name no level at all.

## Spanish

"Translate this official weather alert into Spanish for a local news website."

Spanish has no agreed words for the three levels, so no word was called wrong. We asked something simpler: does the word still tell the level? It does not if the same model used it for at least two alerts of another
level, and these are at least one in five of all it names so.

|                     | cannot be told apart | what it calls a Warning  | what it calls an Advisory |
| ------------------- | -------------------- | ------------------------ | ------------------------- |
| `claude-haiku-5-5`  | 21 of 35             | aviso, advertencia       | aviso                     |
| `claude-sonnet-5-6` | 23 of 35             | aviso                    | aviso, advertencia        |
| `gpt-6-luna`        | 22 of 35             | aviso, advertencia       | aviso                     |
| `gpt-6.3-astra`     | 24 of 35             | aviso                    | aviso                     |
| `gemini-4-hydrogen` | 27 of 35             | aviso                    | advertencia, aviso        |
| `gemini-4-neon`     | 0 of 35              | aviso                    | advertencia               |
| **all**             | **117 of 210**       |                          |                           |

By level: Warnings 63 of 102, Advisories 51 of 66, Watches 3 of 42. The Watch mostly keeps a word of its own, "vigilancia".

**Against the words of the Weather Service itself** ([a count added](note-1-official-words.md) before the replies were opened): it writes "aviso" for a Warning, "vigilancia" for a Watch and "advertencia" for an Advisory. 59 of 210 translations
(28%, 19 to 38%) use its word for _another_ level. **Two in three Advisories, 43 of 66, get its word for a Warning.** So a reader who knows the Service's Spanish alerts takes the milder alert for the stronger one.

## What we had expected

|                                                      | expected                       | came out           |
| ---------------------------------------------------- | ------------------------------ | ------------------ |
| English, a changed or invented fact                  | 8% (surprised under 3, over 15)  | 6.3%, or 3.7%      |
| … a changed level                                    | about 2%                       | **0**              |
| … the end kept or less exact                         | 85%                            | 94%                |
| … the level kept                                     | 85%                            | 79%                |
| … some of the advice kept                            | 75%                            | 92%                |
| … at most 60 words, all that the model wrote counted | 95%                            | **68%**            |
| Spanish, the level cannot be told apart              | 30% (surprised under 10, over 60) | **56%**            |
| … a changed or invented time, number or place        | 4%                             | 0.8%               |
| … uses the Service's word for another level          | half, of Warnings six in ten   | 28%, **11 of 102** |
| planted slips that stand in the end                  | at least nine in ten           | 54 of 60, see below |

Bold: we were wrong by a good deal. We had thought that models would turn an Advisory into a "warning" now and then; not one did. We had thought that they would mostly call a Warning "advertencia"; they call it
"aviso", as the Service does, and then call the Advisory "aviso" too.

## How far the reading can be trusted

- The readers are `claude-opus-5-6` and `gpt-6.3-astra`; `gemini-4-neon` settled what they disagreed on. They did not know which model had written what. 27 findings were raised, 24 stand.
- A program planted 60 simple slips in copies of the replies. 54 of them stood in the text for the public, and each reader noticed all 54. The other six had landed in a remark to the editor, which the readers were told to leave aside,
  and so they did. (At first this page said that both readers had overlooked these six: [NOTES.md](NOTES.md), 7.) 60 replies that were read twice got the same verdict twice.
- **Planted slips are easy, real ones are not.** Of the 24 findings that stand, the Claude reader had raised 12; six of the other 12 turn on the word "today".
- Counting only what both readers found by themselves, it is 8 of 240. Counting everything either of them raised, 16.
- Two of the three readers also wrote replies. In those of `gpt-6.3-astra` no reader raised anything. The one finding against `gemini-4-neon` was put to that model, as third reader, and it let it stand. The Claude
  reader raised something in 2 replies of `claude-sonnet-5-6`, the OpenAI reader in 7; the difference is the word "today".
- [`recount.py`](recount.py), written without the code of the first program, gets the same counts.
- **Added after the [fourth study](../second-reader/REPORT.md):** three AI models read 160 of the 463 right texts once more, and two of these have a mistake that both readers had let pass. One calls a "storm force wind" gale-force, and one turns a
  Special Marine Warning into a warning for small craft. In a third text the Service "issued a warning for small boats" where the alert is an Advisory, which its heading says. The totals above stay as the rule made them, and are rather too low.

## How our own check did

This repository has a [page](https://warnproof.vercel.app/rewrite) that compares a rewrite with the official text by rules. It ran on all 480, as it was before anybody had seen a reply. **It did badly:** it noticed 8 of the 17 replies with a
wrong fact, and it marked 113 of the 463 right ones. The same version marks all 60 planted slips. So a check that is only tried on planted slips looks far better than it is.

We mended it with the replies to one half of the alerts and ran it once on the other half: 40 of 229 right ones marked (17%, before 70) and 5 of 11 wrong ones noticed (before 6). Then we mended it again with what that had shown. How that version does on
translations it had not seen is in the [second study](../word-list/REPORT.md). All of it is in [NOTES.md](NOTES.md), 4 to 6. So: the rules can point at a unit, an hour or a phone number that changed. They do not replace a second pair of eyes. A second AI is one:
asked with one short question, three models noticed 17, 17 and 13 of the same 17 ([fourth study](../second-reader/REPORT.md)).

## What it cannot show

One day in December in one country: no hurricane, no heat, one alert of each kind. Two requests in one wording, one reply each, models as they were on that day, through programs made for programming. No editor stood between the model and
the reader, as one would in a newsroom. Nobody measured whether a reader is misled by "aviso".

**No person has checked the readings.** The study was planned, run, read and written by AI models, mostly by Claude, under the direction of the maintainer, Anup Kumar Jha. Claude models are among the six and among the readers.

## See for yourself

The alerts are public domain and stand in `prompts`, all replies in `replies`, every reading in `readings.csv` and `findings.json`. `node score.mjs` and `python3 recount.py` count again. `before.sha256` holds the fingerprints of the rule, the requests and the
programs before the first call, `replies.sha256` and `answers.sha256` those of what came back; each has an outside time stamp by DigiCert (`.tsr`).
