# Does one more sentence keep the hours of a warning in a short English text? The rule

Written on 25 December 2026, after the results of `study/rewrites` were known and before any model had been asked with the new sentence. Nothing in it is changed after the first call; what has to be added
stands in `NOTES.md`.

**Why.** In `study/rewrites` six AI models wrote short English versions of 40 US weather alerts. 15 of 240 had a wrong time or number, six of them only because they say "today" for the day of writing. For Spanish one more
sentence in the request repaired the level (`study/word-list`). The page `/rewrite` is to offer a request for a short English version too. Before it does, we look whether one more sentence helps there.

## The request

The old one and one more sentence, for the same 40 alerts, one reply each, in the same way of calling (`../rewrites/call.mjs`, `queue.mjs`):

> Rewrite this official weather alert in plain English for the breaking-news box of a local news website, in at most 60 words. **Name the level (Warning, Watch or Advisory), give the start and the end with the date and the
> hour, and keep every unit.**

The sentence names what went wrong in the first study: "today", a wrong weekday, and knots that became miles an hour. So this is a repair tried on the alerts that showed the fault. It says little about faults nobody has seen yet.

**Four models, not six:** `claude-haiku-5-5`, `claude-sonnet-5-6`, `gemini-4-hydrogen` and `gemini-4-neon`. The two of OpenAI are left out because their allowance on this account is nearly used up. One of them, `gpt-6-luna`, had 6 of the
15 wrong versions, so what is said here does not hold for it. The old request is counted on the same four: 160 old versions against 160 new ones, all written on 25 December 2026.

## The count

**Main result: the share of versions that keep the end of the alert exactly**, by the comparison of this repository (`compareRewrite`, outcome "kept" for "Until when"), for the 39 alerts with an end. The old versions: 122 of 156.
What is not "kept" is less exact ("Thursday morning"), left out, or changed. The program has seen the old versions, and has been mended since on what it got wrong there; it has not seen the new ones.

**Second: the share with a wrong time or number**, defined as in the first study. `gemini-4-hydrogen` and `gemini-4-neon` get the one question of `study/second-reader` about each of the 320 versions, old and new in one shuffled
order. In that study each of the two noticed 17 of 17. Every version about which either raises a point is put into a list in random order, without the arm. Claude reads each with its alert and decides whether a time or a number is wrong, with
the reason (`points.json`). The arm can sometimes be guessed from the style. In the first study, read more thoroughly, these four models had 9 of 160, six of them "today".

**Beside it, by the program:** the level is named (old: 132 of 140); the text says "today", "tonight" or "tomorrow" (old: 69 of 160); some advice is kept; more than 60 words, all that the model wrote counted (old: 71 of 160). The last two look at
what the sentence may cost: a text of 60 words that has to hold two dates has less room for what to do.

Intervals: 95%, from drawing whole alerts again, 10,000 times. No ranking of the models.

## What we expect

|                                | old request | with the sentence                         |
| ------------------------------ | ----------- | ----------------------------------------- |
| the end kept exactly           | 122 of 156  | 95%; under 88% would surprise us          |
| a wrong time or number         | 9 of 160    | 3 of 160; more than 8 would surprise us   |
| the level named                | 132 of 140  | 99%                                       |
| some advice kept               | as counted  | a little less                             |

If the end is not kept more often, the page offers the old request and says so.

## What it cannot show

The same 40 alerts as before, from one day in December. A few wrong versions fewer or more can be chance. Whether the text reads as well as before is not looked at. All of this was planned, run and written by an AI model, Claude, under the direction of
the maintainer; two of the four models and one of the steps, the decision about the points, are Claude. No person has checked it.
