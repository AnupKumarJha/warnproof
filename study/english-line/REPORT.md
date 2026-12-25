# One more sentence mends the end of a warning and breaks its start

25 December 2026. In the [first study](../rewrites/REPORT.md) six AI models shortened 40 US weather alerts for a news website. The end of the warning was often blurred, and 15 of 240 versions had a wrong time or number. For Spanish, one more sentence in the
request [repaired the level](../word-list/REPORT.md). Here we tried the same for English, with four of the models. The [rule](RULE.md) and what we expected were time-stamped before the first call.

## What came out

The sentence:

> Name the level (Warning, Watch or Advisory), give the start and the end with the date and the hour, and keep every unit.

|                                             | without it                      | with it                          |
| ------------------------------------------- | ------------------------------- | -------------------------------- |
| the end kept exactly, by the program        | 122 of 156, 78% (68 to 87%)     | **152 of 156**, 97% (94 to 100%) |
| the level named                             | 132 of 140                      | 140 of 140                       |
| **a wrong time or number**                  | 10 of 160, 6% (2.5 to 10.6%)    | **28 of 160**, 18% (10.6 to 25.6%) |
| the time of issue given as the start        | 0                               | 27                               |
| some of the advice kept                     | 78 of 84                        | 73 of 84                         |
| "today", "tonight" or "tomorrow"            | 69 of 160                       | 55 of 160                        |
| more than the 60 words that were asked for  | 71 of 160                       | 76 of 160                        |

**The sentence did what it asked for, and made the texts worse.** We had expected 3 wrong versions of 160 and had written that more than 8 would surprise us.

The first line of every alert reads like this one: "Gale Watch issued December 23 at 4:03PM EST until December 25 at 7:00PM EST". Asked for a start, the models take the time of issue. The watch itself is for Thursday evening to Friday evening, a day later. One version:

> **Gale Watch:** From December 23 at 4:03 PM EST until December 25 at 7:00 PM EST for Florida Bay, Hawk Channel, Straits of Florida, and Gulf waters including Dry Tortugas.

In the 27 versions the danger starts between 6 hours and almost three days too early. The Service itself gives the later time as the beginning, in the field `onset` and in the code of each of these alerts. In 11 of the 27 the right time stands in the next sentence, so the text contradicts itself. The other wrong version gives two alerts the same end.

The mistakes that the sentence was written against are gone: "today" for the day of writing (6 before, 0 now) and the changed unit (1 before, 0 now).

**It is probably worse than 28.** The two AI readers passed over nine more, all with the right time beside the wrong one. A program found them afterwards ([NOTES.md](NOTES.md), 6). With them, 36 of 160 give the time of issue as the start.

## The check of this repository noticed it

`compareRewrite`, the comparison behind [the page](https://warnproof.vercel.app/rewrite), ran once on the 160 new versions, which it had never seen. It marked **25 of the 28** wrong ones. It also marked 15 of the other 132, and 8 of these 15 are among the nine that both readers had passed over. That is far better than on
the wrong versions of the first study (6 of 17), probably because fixed rules are good at this kind of mistake: a start that is not the start in the alert.

## What follows

- **A request is a program, and has to be tested like one.** This sentence sounds careful. We expected it to help, and it nearly tripled the wrong versions.
- **We had already put it on the page.** For an hour `/rewrite` handed out this sentence, because it seemed safe. It now hands out the plain request again.
- **Comparing the result with the alert is worth more than a better request.** It can catch a mistake that nobody has thought of.
- A mended sentence, which says what "issued" means, is being tried on 40 new alerts: [the rule](../new-alerts/RULE.md).

## What it does not show

The same 40 alerts as in the first study, one day in December, four models of two makers, one reply each. The two models of OpenAI were left out because their allowance was used up; one of them had made 6 of the 15 first mistakes. By model the wrong new versions are 16, 1, 8 and 3; with one reply for each alert that is no ranking.
Whether the texts read well was not looked at. That the program is right about the end was checked by eye on 78 versions: it was never too generous, and too strict five times ([NOTES.md](NOTES.md), 8).

**No person has checked any of this.** The study was planned, run and written by Claude, an AI model, under the direction of the maintainer, Anup Kumar Jha. Two of the four models are Claude, and so is the one who decided which versions are wrong. The decisions stand in `points.json`, each with its reason.

`node count.mjs` counts again. `before.sha256`, `replies.sha256`, `readings.sha256` and `points.json` have outside time stamps by DigiCert beside them.
