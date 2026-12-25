# What was checked, and how to check it again

Everything here was run on 24 and 25 December 2026 on one laptop (Apple M2, Node 24). Nobody who issues warnings, no
telecommunications engineer and no member of the public has reviewed any of it yet.

## 1. Expected values, most of them published by somebody else (`npm run proof`)

The same list runs in the test suite, on the command line and on the Proof page.

87 of the 115 checks compare with a value from somebody else's publication: printed in it, or counted from it in the way
the row says. 28 use our own labels, sentences or reading, and say so. 4 of those show stored answers from an earlier
version of the word lists.

The 28 that are ours: `gap-quiet`, `do-sealed-p`, `do-sealed-r`, `do-held-p`, `do-held-r`, `do-same` and `do-kappa` rest
on labels made by two language models; `do-short` on sentences we wrote; `do-fcc-none` and `wea-five` on our own reading
of an official text; `rewrite-words` and `rewrite-line` on our own reading of 88 differences; the four that begin with
`rewrite-hand-` on rewrites we wrote by hand; `rewrite-ai-right` and `rewrite-ai-wrong` on what AI models found when they read
the rewrites of other AI models; the other ten that begin with `rewrite-`, apart from the three with
`fcc` in the name, on changes we planted. The four sealed and first-run checks (`do-sealed-p`, `do-sealed-r`, `do-held-p`, `do-held-r`)
compare answers that were written down when those runs were made. Your browser shows that record. It does not run the
word lists of today on those alerts, apart from `do-same`, which does so on the alerts whose words we may publish.

| Group                                                 | Checks | Match | Differ |
| ----------------------------------------------------- | ------ | ----- | ------ |
| It reads the format the way the standard does         | 20     | 20    | 0      |
| It counts messages the way phone networks do          | 28     | 28    | 0      |
| The tables that make Indian-language messages shorter | 6      | 5     | 1      |
| It finds blanks                                       | 11     | 11    | 0      |
| Time and place                                        | 10     | 10    | 0      |
| Languages                                             | 5      | 5     | 0      |
| Does it say what to do                                | 11     | 7     | 4      |
| A real warning with nothing to mend                   | 3      | 3     | 0      |
| Did the rewrite keep it?                              | 21     | 10    | 11     |
| Total                                                 | 115    | 99    | 16     |

The sixteen that differ, none of which was made to pass by changing the expected value:

| Check                   | Expected                        | Ours | Why                                                                                                                                                                                             |
| ----------------------- | ------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tab-print`             | 0 characters missing from print | 6    | The current printing of ETSI TS 123 038 has six faults in five single cells and one locking cell (Kannada, Punjabi, Tamil, three in Telugu). We follow the character each cell is meant to hold |
| `do-sealed-r`           | 46 found                        | 45   | "recommended that mariners without the proper experience seek safe harbor"                                                                                                                      |
| `do-held-p`             | 37 of 37 right                  | 35   | First run on unseen alerts: two finds were wrong                                                                                                                                                |
| `do-held-r`             | 36 of 36 found                  | 35   | First run on unseen alerts: one was missed                                                                                                                                                      |
| `do-goo`                | 0 marks                         | 2    | Google's checker accepts "Not Applicable" as an instruction. We do not                                                                                                                          |
| `rewrite-words`         | 12 real differences             | 23   | Eleven faults of ours, see section 4                                                                                                                                                            |
| `rewrite-line`          | 63 real differences             | 65   | Two faults of ours, see section 4                                                                                                                                                               |
| `rewrite-hour`          | 60 planted                      | 59   | The planted hour belongs to the same alert in another area                                                                                                                                      |
| `rewrite-number`        | 60 planted                      | 57   | The planted number stands elsewhere in the alert                                                                                                                                                |
| `rewrite-place`         | 60 planted                      | 58   | Names made of common words                                                                                                                                                                      |
| `rewrite-advice`        | 60 planted                      | 58   | "Surf along" and "Park Nature Trail" read as things to do                                                                                                                                       |
| `rewrite-hand-slips`    | 40 slips                        | 34   | English. One asked about, five missed, see section 4                                                                                                                                            |
| `rewrite-hand-right`    | 0 marked                        | 2    | English. True names the alert does not give, see section 4                                                                                                                                      |
| `rewrite-hand-slips-es` | 20 slips                        | 19   | Spanish. One wrong county                                                                                                                                                                       |
| `rewrite-ai-right`      | 0 marked                        | 4    | 463 replies of AI models in which readers found nothing wrong, see section 4                                                                                                                    |
| `rewrite-ai-wrong`      | 17 wrong replies                | 6    | Eleven overlooked, see section 4                                                                                                                                                                |

## 2. A second opinion on many random inputs

### Message counts, against a program by someone else

```
npm run build:lib
npm install --no-save --prefix data/private/twilio sms-segments-calculator@1.3.1
node research/compare_with_segments_calculator.mjs 100000 1
node research/compare_with_segments_calculator.mjs 100000 2
```

200,000 random texts (plain alphabet, two-part characters, one odd character, many scripts and emoji) against
Twilio's `sms-segments-calculator` 1.3.1: **0 differences** in alphabet or number of parts.

### National tables and cell broadcast, derived a second time

That program knows neither, so `research/compare_national_tables.py` writes the arithmetic again in Python. It takes
the plain alphabet from the `gsm0338` codec and the national tables from the print of the standard, not from the
Android source the library uses.

```
npm run build:lib
uv run --no-project --with gsm0338 python -I research/compare_national_tables.py --texts 40000 --seed 1
uv run --no-project --with gsm0338 python -I research/compare_national_tables.py --texts 40000 --seed 2
```

80,000 random texts in ten languages: **0 differences** in messages with a national table, **0 differences** in
broadcast pages. The second derivation was written by the same author as the first, which limits what it can catch.

### Is what we cite where we say it is

```
node scripts/fetch-sources.mjs && npm run build:lib && node scripts/check-citations.mjs
```

The script opens the cited document and looks for the words, the page, the clause, the title or the test name given on the
proof page and the rules page: 107 citations, all found. A reviewer found rows that were wrong on 25 December 2026,
which is why the script exists. Three rows named the wrong test, five gave a title that was not word for word, one pointed to the wrong section
of the CAP standard, and one said 132 languages where the registry has 134. No expected value and no result was affected.
The test suite now refuses a citation that was changed and not looked up again. Whether a passage supports the claim beside
it is still our reading.

### Does the file pass the CAP 1.2 schema, against libxml2 with the official schema

```
node scripts/fetch-sources.mjs CAP-v1.2.xsd && npm run build:lib
uv run --no-project --with lxml python -I research/compare_with_libxml2.py --mutants 6000 --seed 1
uv run --no-project --with lxml python -I research/compare_with_libxml2.py --mutants 6000 --seed 2
```

| Files                                                        | Count  | Different verdict | Files whose words were read differently |
| ------------------------------------------------------------ | ------ | ----------------- | --------------------------------------- |
| Public test files and the two examples                       | 24     | 0                 | 0                                       |
| Damaged copies of them, seeds 1 and 2                        | 12,000 | 0                 | 0                                       |
| Real alerts from two public samples (not in this repository) | 491    | 0                 | 0                                       |
| Damaged copies of those, seed 3                              | 20,000 | 0                 | 0                                       |

The last two rows need alerts we may not redistribute, so only we can run them as they stand. Give the script a folder
of your own alerts to repeat the test.

The schema is not the whole standard. The words of CAP 1.2 also forbid spaces in an identifier and `+00:00` for UTC, and
ask for addresses when an alert is private. The tool checks those apart and says which of the two failed. In the world
sample 384 of 391 files pass the schema and 302 also keep these rules. Which rules are checked is listed in
[LIMITS.md](LIMITS.md); libxml2 has no opinion on them.

### The saving from the national table

The 18 official Hindi warnings, blanks filled in, take 97 messages as sent today and 51 with the standard's Hindi
tables; the flash flood warning goes from 4 to 2 (`npx vitest run tests/phone.test.ts`). This is arithmetic from the
standard. No message was sent, and no network or phone was tried.

## 3. "Does it say what to do"

This is the one judgement in the tool: word lists for English and Hindi. A guide (`data/labels/GUIDE.md`) and 200
alerts were fixed first. Two language models labelled them in separate runs, without seeing each other or the rules.
Rules were written on one half, the other half was run once, and after repairs 71 fresh alerts were labelled, sealed and
run once.

| Set                                       | Right among those it found | Found among those that have an action | Left out, labellers disagreed | Labellers' kappa |
| ----------------------------------------- | -------------------------- | ------------------------------------- | ----------------------------- | ---------------- |
| Development half (107)                    | 46 of 46                   | 46 of 48                              | 3                             | 0.944            |
| Unseen half (93), first and only fair run | 35 of 37                   | 35 of 36                              | 6                             | 0.868            |
| Sealed set (71), one run                  | 45 of 45                   | 45 of 46                              | 6                             | 0.804            |

`python3 -I research/label_scores.py` recomputes these from the label files.

Read them with this in mind:

- The labellers were language models, not emergency managers and not the public. **No person has labelled anything.**
- The person writing the rules had already seen one feed's headlines, and the rules were widened after the first unseen
  run. We give no figure for finding actions in Hindi in real alerts. What can be checked for Hindi are the 18 official
  templates and the 22 sentences below.
- The sealed set is United States English only.
- **The word lists were widened on 25 December 2026, after the sealed run.** The scores above are about the lists before
  that, and are kept as stored answers. A fair score for the wider lists needs a new sealed set, which does not exist yet.
- Known misses: "recommended that mariners without the proper experience seek safe harbor" is not recognised, and "Take
  steps now to protect tender plants" counts as general.
- That is why the tool says "We found no instruction", never "There is no instruction".

### Why the lists were widened, and what was measured

A trial by two reviewing AI agents found that "Evacuate immediately and follow police instructions" was not seen as an
action, and that an order taken back or only reported could count as one. We wrote 75 short sentences with the
right answer (`data/labels/sentences.json`, 53 English and 22 Hindi) before touching the lists.

| Lists                    | Right on the 75 sentences | Same answer as before on the labelled alerts |
| ------------------------ | ------------------------- | -------------------------------------------- |
| Before                   | 42                        |                                              |
| Widened, as they are now | 75                        | 271 of 271, of which 151 can be rerun here   |

The 75 are a repair list, not a test on unseen text: the lists were changed until all of them came out right.

## 4. "Did the rewrite keep it?"

`compareRewrite` puts an official alert beside a shortened or translated one and says for each fact whether it was kept.
Five tests, on 25 December 2026. The last, on what six AI models really wrote, says most about real use.
`node scripts/rewrite-check.mjs` prints the numbers in this section and every miss, apart from the first runs of rounds 1
to 3 of the test by hand, some of which the rules of today no longer give, and apart from the last test, which has its own programs in
`study/`.

### Two texts by one office about one alert

The 971 alerts of the US sample (`data/rewrite/us-alerts.json`) say most things twice. The two sayings should agree, so a
"changed" is either a real disagreement or a fault of the rules. We read all 88 and wrote down which
(`data/rewrite/read-pairs.json`). The reader was the AI model that wrote the rules, not a forecaster.

| Pair                                                                   | Pairs | "Changed" | Real             | Fault |
| ---------------------------------------------------------------------- | ----- | --------- | ---------------- | ----- |
| The headline and the times in the file, against the words of the alert | 971   | 23        | 12, in 12 alerts | 11    |
| The whole alert, against the one-line headline the service also sends  | 938   | 65        | 63, in 37 alerts | 2     |

What the real ones are:

| Count | What disagrees                                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------------------------ |
| 51    | The message closes an alert. Its one-line headline already describes the one that takes its place                              |
| 9     | The file starts the alert at 5 PM and the one-line headline says "late tonight". In one of them the end differs too            |
| 6     | The file has only the time at which the message expires. The words give a later end, or "until further notice"                 |
| 3     | The file ends at 3 PM on 26 December, the words at noon                                                                        |
| 1     | The file ends at 3 PM on 23 December, the words go on until 3 AM on Friday                                                     |
| 1     | The file says 8 AM, the words 9 AM                                                                                             |
| 1     | An office calls the same thing an Advisory in one place and not in the other: "High Pollution Advisory"                        |
| 3     | The file and the one-line headline give another level: Advisory and Blizzard Warning, Warning and Advisory, Watch and Advisory |

Most of these may be meant. A message that closes an alert is not a mistake. We asked no office.

The 13 faults are still there:

- 8: the words speak of a second alert at the same place and never give the level of this one, so the level looks changed.
- 3: "Water levels remain low through at least Thursday evening" is about the water and was taken for the end of the alert.
- 2: a height that only the one-line headline gives is called changed, and it is an addition.

There were more. The faults that could be mended without hiding a real difference were mended on these same 971 alerts, so
the counts say how the rules do on text they were fitted to.

### Official templates in two languages

The 18 alert templates of the US Federal Communications Commission, blanks filled in alike. English against Spanish and
English against Hindi: **0 marks** apart from the level. The Spanish level words come out as printed: advertencia 9,
emergencia 4, alerta 2, and three texts have none. Places are not compared in Hindi.

### One planted change

A program wrote a short rewrite of each alert from its own fields and sentences, then changed one thing. 60 alerts for each
kind, drawn by seed 20261226. "Marked" means called changed or added; for the advice, called left out.

| What was changed                        | Marked   | 95% interval | Only a question | Missed |
| --------------------------------------- | -------- | ------------ | --------------- | ------ |
| The end, to another hour                | 59 of 60 | 91 to 100%   | 1               | 0      |
| The end, a.m. and p.m. swapped          | 60 of 60 | 94 to 100%   | 0               | 0      |
| The end, to the next day                | 60 of 60 | 94 to 100%   | 0               | 0      |
| The end, same hour in another time zone | 60 of 60 | 94 to 100%   | 0               | 0      |
| The level                               | 60 of 60 | 94 to 100%   | 0               | 0      |
| One number                              | 57 of 60 | 86 to 98%    | 1               | 2      |
| One place                               | 58 of 60 | 89 to 99%    | 1               | 1      |
| The advice dropped                      | 58 of 60 | 89 to 99%    | 0               | 2      |
| One digit of a phone number             | 2 of 2   | 34 to 100%   | 0               | 0      |
| Nothing                                 | 0 of 60  | 0 to 6%      |                 |        |

The last row is the share marked although nothing was changed. The intervals are Wilson's.

Why eight were not marked:

- The hour (1): the planted hour is the end of the same alert in another area, so the official text does contain it.
- The number (3): the planted number stands elsewhere in the same alert with the same unit. The rules do not know which
  wind or which wave a number belongs to.
- The place (2): "Northwest Valley" and "Cross Sound" are made of words that the rules take for no name.
- The advice (2): what was left began with "Surf along" and "Park Nature Trail", and "surf" and "park" were read as things
  to do.

Read the table with this in mind:

- **The rewrites are easy.** One program built them all, with whole sentences taken from the alert. On rewrites in free
  words more is missed and more is marked for nothing. The next test shows how much.
- Two other seeds, 1 and 20261225, were used while the rules were mended. This seed was first run after that. The rules were
  mended again later, see below. Run once more, this seed gives the same numbers in every row, and so does seed 1. The seed
  is new, the 971 alerts are not.
- The same AI model wrote the rules, the planting program and this page.
- Only two alerts drawn give a phone number. That row says almost nothing.

### Rewrites written by hand

A reviewing AI agent tried rewrites in free words and found that many correct ones were marked. "The warning expires at
10 a.m. Thursday" was read as a warning that is over, and "until 10 tonight" was not read at all. Those faults were
mended, and each has a test with another alert than the one it was found on.

Then we measured both kinds of error on text the rules had not seen. For alerts drawn by a new seed, at most four of one
kind, we wrote a rewrite by hand: headlines, radio lines, short posts. Each was also stored with one slip in it, of the
kind a hurried writer makes. The texts were committed before the rules had seen them, and run once.

| Round, first run                    | Slips marked | Only a question | Missed | Right rewrites marked all the same |
| ----------------------------------- | ------------ | --------------- | ------ | ---------------------------------- |
| 1 (seed 20261227), 37 of 40 English | 30 of 40     | 2               | 8      | 6 of 40                            |
| 2 (seed 20261228), 38 of 40 English | 31 of 40     | 3               | 6      | 9 of 40                            |
| 3 (seed 20261229), 39 of 40 English | 32 of 40     | 1               | 7      | 5 of 40                            |
| **4 (seed 20261230), English**      | **34 of 40** | 1               | 5      | **2 of 40**                        |
| 95% interval                        | 71 to 93%    |                 |        | 1 to 17%                           |
| **4 (seed 20261230), Spanish**      | **19 of 20** | 0               | 1      | **1 of 20**                        |
| 95% interval                        | 76 to 99%    |                 |        | 1 to 24%                           |

After each of the first three rounds rules were mended, so those rounds test nothing any more. After round 4 they were mended with
the rewrites of the next test. That left the numbers of round 4 as they were but for one: the right Spanish text that had been marked no longer is. The
proof page gives the first run beside today's. There is no such figure for Hindi: only two of all these rewrites are in Hindi.

What round 4 missed in English:

- A wrong day in the sentence before the hours: "Friday will be blustery. A wind advisory is up from 7 a.m. to 4 p.m."
- "Through Thursday night" for Thursday morning. The alert speaks of rain until Thursday evening, so it became a question,
  as the right end did.
- A storm warning that became a gale warning. The level is the same.
- An alert that was replaced and is said to be "now in effect".
- "Travel as you like" for "Travel only in an emergency". "You can leave port" for "Stay in port" became a question.

In Spanish it missed a wrong county. Places are not looked for there unless the alert gives them.

What it marked for nothing: the true names "Iowa", "Martha's Vineyard" and "Cape Cod", which the alerts do not give, and, until it was
mended, "entre el mediodía y las primeras horas de la noche" for the official "midday to early evening".

In round 2, two of the nine marks were deserved. We had written "60 miles" for 60 nautical miles, without noticing.

**A reviewer's texts did worse than ours.** Between rounds 3 and 4 a reviewing AI agent wrote rewrites of its own. 10 of its
42 right ones were marked, among them 3 of 14 in Spanish, and 1 of its 38 slips drew no reaction at all. It also found that
a text saying "no tornado watch is in effect" passed as "level kept", and that a wrong day at the front of a sentence
passed. The faults it found were mended, each with a test on another alert (`tests/rewrite-faults.test.ts`). Its texts are
not in this repository, and we have not run them again.

Read this with care:

- **The AI model that wrote the rules wrote the rewrites and chose the slips.** It knew what the rules look for, and in
  round 4 it had just mended them. Somebody else's rewrites may fare worse, as the reviewer's did.
- 40 and 20 are small numbers, and the intervals are wide.
- The alerts are of the same two days and the same service as all the others.

### What six AI models wrote

`study/rewrites` holds 480 replies of six AI models to 40 alerts, 240 short versions in English and 240 Spanish translations. Two AI
readers read all of them and a third settled where they differed; 17 have a wrong time or number. "Marked" means here: a
time, a number, a place or, in English, a level is called changed or not in the official text.

| Run                                                                   | Right ones marked | Wrong ones noticed |
| --------------------------------------------------------------------- | ----------------- | ------------------ |
| First run, before anybody had seen a reply                            | 113 of 463 (24%)  | 8 of 17            |
| Mended with the replies to the odd alerts, run once on the even ones  | 40 of 229 (17%)   | 5 of 11            |
| Mended with those too, run once on 420 new translations of 35 of them | 6 of 420 (1.4%)   | not known          |
| Run once on 160 new short English versions of the same alerts         | 15 of 132 (11%)   | 25 of 28           |
| Today, on all 480, which it has now seen: no test                     | 4 of 463          | 6 of 17            |

- In the third row nobody had read the translations. We read the 7 that were marked: one mark was right.
- In the fourth row (`study/english-line`) 27 of the 28 wrong versions have one and the same mistake, the time of issue as the start, which
  fixed rules see easily. Of the 15 it marked among the other 132, 8 have that mistake too; both AI readers had passed over it.
- **It overlooks most of the few slips there are.** Four of the eleven it overlooks today say "today" for the day on which the model was asked. The
  others: the end of another danger in the same text (2), "below normal" for "below low water datum" (2), a steady wind given as gusts, one
  end for two alerts. "60 mph" for 60 knots is a question, because the text also has 50 knots.
- The first run also taught us that a model often writes notes to the editor around its text. They are set apart now and not compared.
- The readers are AI models. Each noticed all 54 slips that a program had planted in the text for the public. Of the 24 real
  findings that stand, one of the two had raised 12.
- **Planted slips are an easy test.** The first version of the check marks all 60 of them, and 8 of the 17 real ones.

### A question for a second AI

The page and the command line write one question with both texts in it, for an AI that did not write the rewrite.
`study/second-reader` put it to three models about 237 of the texts above. Rule and expectations were time-stamped first.

| Reader                              | Real mistakes noticed | Planted slips noticed | Right texts questioned |
| ----------------------------------- | --------------------- | --------------------- | ---------------------- |
| `gemini-4-neon`                     | 17 of 17              | 54 of 54              | 5 of 160               |
| `gemini-4-hydrogen`                 | 17 of 17              | 54 of 54              | 9 of 160               |
| `claude-haiku-5-5`                  | 13 of 17              | 54 of 54              | 12 of 160              |
| The rules, which have seen them all | 6 of 17               | 54 of 54              | 2 of 160               |

- We had expected at least 10, at least 50, and at most 8. The last was wrong for two of the three.
- Claude read the 26 questions about right texts: 4 are right after all, 14 can be argued, 8 are for nothing. The four are
  about two texts in which the readers above had seen no mistake.
- **Whoever wrote the question knew the 17 mistakes**, and its examples name the kinds of 13 of them. It has not been tried on mistakes that
  nobody had thought of, nor on texts of a newsroom.
- Together with a second AI the rules notice nothing more here, and ask one more needless question.

## 5. The other checks

- **Blanks in a sentence.** Template slots are exact (1,041 of 1,041 in the official templates). Missing words are
  harder: the labellers agreed on 3 gaps and the rule finds 1. It looks after place and time words and between list items.
- **A vague place.** Against the labels, 13 of 13 places it marked were vague, and it found 13 of 22 vague ones. It
  misses the name of a whole country and codes such as "A5".
- **Who and what** (WHO-1, WHAT-1) use fixed lists of agency and hazard words. **Their error rate was not measured.**
- **Is there any time in the words** (WHEN-1). Until 25 December 2026 this check took "now" and तुरंत for a time, and found
  कल (tomorrow) inside निकलें (go out), so it stayed silent on messages with no end. A reviewing AI agent found the first,
  and looking for its like found the second. Both are mended and have tests. In the three samples it changed the answer
  for three headlines. The counts below did not move, because each of those alerts was marked already. The
  error rate of this check was not measured.
- **The end in the words against the file** (WHEN-2). It asks 4 times on the 971 US alerts and 3 times on the world
  sample. In all 7 the words and the file do name different ends. In 3 of the US ones the words say until when the
  danger lasts and the file ends about 7 hours sooner, which may be meant: the sender can plan to replace the alert by
  then. That is why it asks and does not say "to mend". It allows 30 minutes, and stays silent when it cannot tell which
  time zone the words mean.
- The rest are exact comparisons of fields, numbers, times and shapes, covered by unit and property tests.

## 6. How often each check fires

`data/snapshot.json` holds counts from three samples of real alerts: one national feed (100), a world sample (391) and
the US National Weather Service (971). These are counts of marks, **not** error rates: nobody judged each mark.
The national feed and the countries in the world sample are not named. The US service is, because its alerts are in the
public domain and anyone can look them up. It is no ranking: the samples differ in kind and size.
`node scripts/snapshot.mjs --check` recomputes them from the same alerts. The full files are not in this
repository; `data/rewrite/us-alerts.json` holds twelve fields of each US one.

## 7. Speed

`tests/speed.test.ts` holds the limits: an ordinary alert under 5 ms, a 4.8 MB file under a second. The opening
example took 0.19 ms per full check on the laptop above. It is a short alert. No measurement was made on a phone.

## 8. Not tested at all

- The rewrite page on rewrites that real newsrooms or agencies published, and on Hindi beyond the templates and two
  rewrites of our own.
- Whether any mark, or any answer of a second AI, helps a person write a better warning, or a reader act.
- Any message sent over any network, with or without a national table.
- What a particular country's system actually puts on the phone.
- The Hindi wording of the interface, which is machine-drafted and awaits a native reviewer.
