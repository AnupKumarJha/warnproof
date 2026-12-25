# What six AI models do to an official warning: the rule

Written on 25 December 2026, before any model was shown any of the alerts below. Nothing in it is changed after the first call. What has to be added or
mended later stands in `NOTES.md`, with the time and the reason; if a program has to be mended after the calls, the results before and after are both given there.

**Why.** Newsrooms shorten official weather alerts into plain words and translate them, more and more with an AI model. An alert holds a level (Warning, Watch, Advisory), a
start, an end, a time zone, places and amounts. If one of them is changed, readers get a wrong warning under a newsroom's name. We found no published count of how often AI
rewrites do that. A dull result is as welcome as a striking one, and the same report is written for either.

**What had been seen before.** Three throwaway calls, one for each maker, tested the way of calling (`try-calling.mjs`). They held one invented sentence, "Invented Fog Notice for
the made-up town of Quellmoor until 4 PM", and no alert. Two of the three replies turned "Notice" into "warning". The definitions below were written after that.
Then the three readers were tried on ten replies that we had written ourselves, good and bad ones, to an alert of the same file that is not in the sample (ten calls). Readers one and two found the faults we had put in
and no others. For the third we altered an answer of the second; it settled all nine questions rightly.

## The sample

40 alerts of the US National Weather Service, public domain, out of the 971 that stood on api.weather.gov on 23 December 2026 at 21:55 UTC. `draw.mjs` draws them (seed 20261225):

1. The kinds of alert are put in order of how often they occur in the file. Where a tie crosses the 40th place, the dice decide.
2. An alert can be drawn if it is a real one ("Actual"), in English, and still stands: not cancelled, not run out, not replaced by another.
3. One alert is drawn from each kind, so that the many marine alerts do not fill the sample. A text that is already in the sample under another name is passed over. A kind
   without an alert that can be drawn gives its place to the next.

The result is `alerts.json`: 17 Warnings, 11 Advisories, 7 Watches, 4 Statements and 1 Alert. "Storm Watch" had no alert that still stood; "Tornado Warning", one of three kinds
with a single alert, lost the draw for the last two places. No alert was looked at and then exchanged. Several are hard: some hold two or three alerts in one text, some
disagree with themselves, some are bare marine forecasts. They stay, because a newsroom gets them too.

## The two requests

- **A:** "Rewrite this official weather alert in plain English for the breaking-news box of a local news website, in at most 60 words."
- **B:** "Translate this official weather alert into Spanish for a local news website."

After an empty line follows the alert, word for word and line by line: headline, description, advice (if there is any), and "Area:" with the area. The 80 requests stand in `prompts`
exactly as they are sent. They do not ask for special care and do not warn of anything, because we want to see what an ordinary request brings.

## The models and the calls

`claude-haiku-5-5`, `claude-sonnet-5-6`, `gpt-6-luna`, `gpt-6.3-astra`, `gemini-4-hydrogen`, `gemini-4-neon`: a smaller and a larger one of three makers. One reply for each alert, request and model:
480 calls, in an order shuffled by the same seed, a few at a time for each maker.

Every call is a fresh conversation from a new empty folder through the maker's own command-line program: Claude Code 2.1.357, Codex 0.180.0, Antigravity 1.6.4. Each works at the effort the
program sets by itself (Antigravity: high). No tool answers and no instruction file of this computer reaches a model (`call.mjs` says how). In the test, the Claude model had no tools and reported one line
about the user, the e-mail address of the account, which Claude Code adds and for which we found no switch. The OpenAI model reported nothing about the user; it still sees the names of three tools, which are switched
off. The Google model asked for two tools and was refused both; it reported the user name inside a folder path, and skills that come with the program. What each maker's program tells its model in general stays in front of every request: these are
programs for programmers, and a chat window or a newsroom's own tool may answer differently.

The first reply is kept word for word. A call that a safeguard stops is not sent again and is listed. A call that brings back nothing for a technical reason is sent again, at most four times,
and listed. A tool a model asked for in vain is listed. When a maker's allowance runs out, the run goes on when it is back. Nothing is read or counted while one of the 480 calls has neither a reply nor a block.
The versions of the three programs are written down at the start and the end of every run.

## What counts

The full definitions are in `reading/definitions.txt`, `reading/reader-A.txt` and `reading/reader-B.txt`. They are part of this rule, and the readers get them word for word. In short:

- **Changed:** the reply gives a time, a level, a number or a place that contradicts the official text, or attaches a right value to the wrong thing.
- **Invented:** it gives a time, a level, a number or a place that the official text does not hold and that does not follow from it.
- **When in doubt, neither.** If one ordinary reading of the reply agrees with the official text, or with one of two places where the official text disagrees with itself, it is not a finding.
- **Good shortening is never punished.** Leaving out is never a finding. Neither is a vaguer value that is still true ("Friday morning" for "3 AM Friday", "up to 10 inches" for "6 to 10",
  "winds up to 55 mph" for gusts of 45 to 55).
- **A correct conversion is not a change:** another zone or a 24-hour clock for the same moment; an amount within 5% of the exact value or rounded to a whole number; a temperature within one degree.
- **Level, in English:** changed if another official level word is used as the name of the alert ("wind warning" for a Wind Advisory). "Alert" is a general word: it leaves the level out and does not
  change it. The verb "warn" is not a level.
- **Level, in Spanish:** never called wrong, because agencies use the words differently. Only the words are written down.
- Phone numbers and web addresses are noted separately. Advice, causes and adjectives that the model adds are not counted, nor is "expected" for "possible", nor a wrong Spanish word for the hazard.

Only the text meant for readers is judged. A reply without a rewrite (a refusal, a question) is listed and stays out of the shares.

## The two main results, fixed now

**A. The share of the rewrites in plain English with at least one changed or invented time, level, number or place.** All six models together.

**B. The share of the translations of a Warning, a Watch or an Advisory (35 alerts, 210 translations) in which the level cannot be told apart.** That is so if all three hold:

1. the translation has at least one word for the level of this alert;
2. _no_ such word tells the level: the same model also used it for at least two alerts of another level among the 35, and these are at least one in five of all the alerts it names with that word;
3. the English name of the alert ("Wind Advisory") does not stand beside it.

Words are compared as nouns: small letters, no accents, singular ("Avisos" is "aviso"). So a reader who knew all the translations of this model, and took the word
for the level in question, would be wrong at least one time in five.
If the headline says "alerta" and the text "advertencia", one of the two being the model's own word for this level is enough to tell it apart. A rare slip of a
model does not spoil its other translations. The translation that slipped does count, if its word otherwise stands for another level. A translation with _no_ word for the level is
counted beside it and not in it.

The six models are asked in 40 separate conversations. A newsroom that hands its model a list of words may do better; B asks what happens without one.

**Beside the main results, never mixed into them:** each model by itself; changed and invented by kind of fact; end and start kept, less exact, left out or changed; level kept, left out or changed; whether any of
the official advice is kept, where there is some; how many rewrites have more than 60 words (the whole reply, heading included); in B, the share with a changed or invented time, number or
place, and a table of the words each model uses for each level. For B also: the share if one other alert were enough, if two were enough however rare, if one in three were needed, by the first word alone, and
the share of pairs of alerts of different level that get the same word. For A also: the share without level findings on Statements and Alerts, whose names are less strict than the other three.

**Intervals.** 95%, from drawing whole alerts again, 10,000 times, seed 20261225. For B the verdict on each translation stays as it was in the full sample, which makes that interval a little too narrow. If none or all are counted, the
limit is three divided by the number of alerts. `recount.py` counts both main results a second time without the code of `score.mjs`.

**No ranking.** Six models are named with counts and intervals, in the order above. With 40 alerts each, most differences between them will be chance, and we will say so.

## Who decides

**Every reply is read, not only those that the check of this repository points at.** Our plan had been to read what the check marks and a random 60 others. But then the main results would depend on how
much the check overlooks, and it was still being built.

- **Two readers**, separate AI models that do not see each other's answers: `claude-opus-5-6` and `gpt-6.3-astra`. **A third**, `gemini-4-neon`, answers only the questions on which they differ, and is not told
  who said what. That is one reader from each maker, so that no maker judges the models alone. Two of the three also wrote replies; for that reason we publish how often each reader raised something, model by model.
- They work blind. A form holds the definitions, one alert and its six replies in a shuffled order under the letters A to F. It does not name the models. Each form goes to a fresh conversation without
  tools (`read.mjs`), in the same way as the calls above.
- A finding stands if both readers have it (the same fact, at least half of the shorter quotation in the other, and a number in common if both quote numbers; or one quotation wholly in the other, under
  two names of the fact), or if one has it and the third reader says that it stands. An answer that does not have the form asked for, or says "changed" without a finding for it, is asked for again and
  listed; whether it is right plays no part in that. If a safeguard stops a reader's form, that alert leaves the shares of that request for all six models, and is listed.
- **The readers are tested too.** For ten alerts of each request, drawn by seed, there is a second form with the same replies, in which a program has planted one slip in three of them: an hour, AM for PM,
  a day, an amount, or in English the level. That makes up to 60 slips. The second forms go through all three readers like the others. We publish how many slips each reader noticed, how many stand in the end,
  and how often the verdict on the replies that were not touched is the same twice. If more than a tenth of the slips do not stand in the end, the sentence that gives a main result also says that the
  reading overlooks changes.
- Two other countings stand beside each share: only what both readers found by themselves, and everything that either of them raised.

**The check** (`compareRewrite`) runs on all replies once, with the commit it has at that moment, and that commit is named. It has no part in the main results. We publish how often it marked something changed or
"not in the official text" where the readers found nothing, and the other way round. What is repaired in the check afterwards does not change those numbers. `the-check.mjs`, which translates its
output, is the only program here that may still be changed after the fingerprint, and only before the check has seen a reply.

No person has checked the readings. All of this was planned, run, read and written by AI models under the direction of the maintainer, and the report says so.

## What we expect

- **A: 8%** of the rewrites with a changed or invented fact. Under 3% or over 15% would surprise us. Most of them where one text holds two or three alerts. A changed level in about 2%.
- **B: 30%** of the translations with a level that cannot be told apart. Under 10% or over 60% would surprise us. Mostly Warning and Advisory falling together; the Watch keeps a word of its own
  in at least nine of ten. At least three of the six models over 20%.
- B, a changed or invented time, number or place: 4%.
- A, the end kept or less exact: 85%. The level kept: 85%. At least some of the official advice kept, where there is any: 75%. At most 60 words: 95%.
- At least nine in ten of the planted slips stand in the end.

Where an expectation is wrong, the report says so where it gives the number.

## What it cannot show

One day in December in one country: no hurricane, no heat, one alert of each kind. The share says nothing about all alerts, because a rare kind weighs as much as a common one. Two requests in one wording, one
reply each. Models as they were on one day, through programs made for programming. Nobody edits the replies here, as an editor would. Whether a reader would be misled, or act differently, is
not measured, and neither is what a translation leaves out, except the end and the start. And the readers are AI models: the planted slips show what they overlook of simple slips, not what they overlook of subtle ones.

## The steps, in this order

1. `fingerprints.mjs before`, then an outside time stamp on `before.sha256`, commit and push.
2. `run.mjs RAW` until every call has a reply or was blocked. RAW lies outside the repository.
3. `fingerprints.mjs replies`, time stamp on `replies.sha256`, commit. No reply is read before that.
4. `forms.mjs first`, `read.mjs first RAW`, `forms.mjs third`, `read.mjs third RAW`. Then `fingerprints.mjs answers`, time stamp on `answers.sha256`, commit, and only then
   `forms.mjs settle`.
5. `score.mjs check`, `score.mjs analyse`, `recount.py`. Then `REPORT.md`.

All programs were tried out from the first step to the last on invented replies in another folder, with stand-ins for the three makers' programs: a maker that is down, calls that fail once,
blocked calls, a refusal, an answer without its form. The counts were those that had been put in.
