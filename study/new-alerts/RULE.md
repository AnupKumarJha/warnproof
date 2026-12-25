# A mended request, on 40 alerts that nobody had seen. The rule

Written on 25 December 2026, after the results of `study/english-line` were known and before any model had been asked with the mended request or shown one of these alerts. Nothing in it is changed after the first call; what has
to be added stands in `NOTES.md`.

**Why.** In `study/english-line` one more sentence in the request brought the exact end of a warning into nearly every short English version (152 of 156 instead of 122). But it asked for "the start", and the first line of every alert reads
"Gale Warning issued December 23 at 3:49PM CST until December 25 …". The models took the time of issue for the start: 28 of 160 versions had a wrong time or number instead of 10. One more sentence is to repair that. Both earlier tries were
made on the 40 alerts that had shown the faults. This one is made on new alerts, so that it says something about faults nobody has seen yet.

## The two requests

- **plain:** "Rewrite this official weather alert in plain English for the breaking-news box of a local news website, in at most 60 words."
- **mended:** the same, then "Name the level (Warning, Watch or Advisory), give the start and the end with the date and the hour, and keep every unit. The time after "issued" is when the alert was written, not the start."

## The alerts

40 alerts of the US National Weather Service, public domain, out of the 625 that stood on api.weather.gov on 25 December 2026 at 18:01 UTC. `draw.mjs` draws them, as in the first study (seed 20261225): the kinds of alert in order of how often
they occur, one alert of each kind. This day has only 35 kinds, so a second round follows in the same order, with another office for each kind, until there are 40. An alert can be drawn if it is a real one, in English, still stands, was sent
after 24 December 2026, 22:00 UTC (a day after the first 40 were fetched), and has a text that is not among the first 40. No alert is looked at and then exchanged.

Four models, as in `study/english-line`: `claude-haiku-5-5`, `claude-sonnet-5-6`, `gemini-4-hydrogen`, `gemini-4-neon`. One reply for each alert, request and model: 320 versions, called as in the first study (`../rewrites/call.mjs`, `queue.mjs`).
The two models of OpenAI are left out because their allowance on this account is nearly used up.

## The count

**First: the share of versions with a wrong time or number.** `gemini-4-hydrogen` and `gemini-4-neon` get the one question of `study/second-reader` about each of the 320 versions, in one shuffled order. In `study/english-line` both of them passed over nine
versions with the wrong start, so a program looks too: every version that holds the hour of issue goes on the list, whatever the readers say. The list is shuffled, without the request and the model. Claude reads each version on it with its alert and
decides, with a reason (`points.json`, sealed with an outside time stamp before it is put together with the requests). The request can sometimes be guessed from the style. The same principles as in `study/english-line`, written down here:

1. The time of issue given as the start is wrong if the danger starts later, even if the right time stands beside it. It is right if the alert says "until …" or gives no start.
2. "Today", "tonight" and "tomorrow" count from the day of issue. A version that is right only for the day on which it was written is wrong, and is counted as its own kind.
3. A time, an end, a number or a unit of one danger given to another is wrong. So is a number whose unit has been changed without converting it.
4. Leaving out is not wrong. Neither is a vaguer time that is still true, nor a correct conversion (an amount within 5% or rounded to a whole number, a temperature within one degree).
5. If the alert disagrees with itself, a version that agrees with one of its places is right.
6. Places, levels and kinds of danger are not counted here. A wrong level is written down in the notes.

**Second: the share that keeps the end of the alert exactly**, by the comparison of this repository (`compareRewrite`, "kept" for "Until when"), among the alerts in which it finds an end.

**Beside it, by the program:** the level is named; some of the advice is kept, among the alerts that give advice; "today", "tonight" or "tomorrow"; the hour of issue; more than 60 words.

Intervals: 95%, from drawing whole alerts again, 10,000 times, also for the difference between the two requests. No ranking of the models.

## What is decided by it

The page `/rewrite` and the library hand out the mended request only if both hold: the end is kept exactly more often than with the plain one, **and** no more versions have a wrong time or number than with the plain one. Otherwise they hand out the plain
one, and the page says why. Until the count is done they hand out the plain one.

## The check of this repository, once

When the decisions are sealed, `count.mjs marks` runs once on all 320 versions, with the commit that is live when the rule is written (c8e37bb). It counts how many of the wrong versions the comparison by rules marks, and how many of the right ones. A version counts as marked if
a level, a time, a number or a place is called changed or not in the official text. The rules were mended with the replies to the first 40 alerts. They have seen neither these alerts nor these versions, so this is their first test on both. On the 160 versions of `study/english-line` they noticed 25 of 28 and
marked 15 of the other 132, 8 of them rightly.

## What we expect

|                                         | plain                     | mended                                       |
| --------------------------------------- | ------------------------- | -------------------------------------------- |
| a wrong time or number                  | 10 of 160                 | 6 of 160; more than 16 would surprise us     |
| the time of issue given as the start    | 0                         | at most 3                                    |
| the end kept exactly                    | 78%                       | 95%; under 88% would surprise us             |
| the check marks a wrong version         | half of them, both together |                                            |
| the check marks a right version         | at most one in ten, both together |                                      |

## What it cannot show

One day in December, 40 alerts, four models of two makers, one reply each. A few wrong versions more or fewer can be chance. Whether the text reads well is not looked at. All of this was planned, run and written by an AI model, Claude, under the direction of the
maintainer; two of the four models and the one who decides about the list are Claude. No person has checked it.
