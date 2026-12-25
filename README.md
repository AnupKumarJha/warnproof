# Warnproof

Paste a disaster alert and see how it lands on a cheap phone, what is missing, and what to mend before you send it.
It is a proofreader for the duty officer who has to sign off a public warning at two in the morning, and for anyone
who builds the software that officer uses.

**Open it: https://warnproof.vercel.app** (English and Hindi, works offline after the first visit, nothing you paste
leaves your device. The proof page needs one visit of its own, because its test alerts are stored only then)

![An invented landslide warning on a printer's sheet. Blue pencil marks ask where, which four districts, until when and what to do. A keypad phone beside it shows the same words.](docs/screenshot.png)

This alert is invented. Every slip in it was seen in a real one. The file passes the schema of CAP 1.2, the format that
warning systems use. It still does not say where the landslides are or what anyone should do.

## Try it in 60 seconds

**On the site.** The invented alert is already marked when the page opens. Press "Next mark", type a place, and watch the
phone change. Then choose "Check your own alert".

**On the command line** (Node 20 or newer; the package is not on npm):

```
npx github:AnupKumarJha/warnproof alert.cap
```

```
en  1 message, 109 characters, GSM-7
  "After heavy rain, landslides are likely on the roads near  during the next 3 hours. Regional Emergency Office"

  mend  WHERE-1  Where? The place is missing after "near". The sentence runs on as if a name had been there.
  mend  WHERE-2  Which 4? Name them. The area field says "4 districts in the hills".
  mend  DO-1     What should I do? We found no instruction. We looked in the headline, the description and the instruction.
  ask   WHEN-2   3 hours, or 6? The text says "during the next 3 hours". The file ends at 12:30 UTC on 15 December, 6 hours after it starts.
```

The exit code is 1 when something needs mending and 2 when the input could not be read. `--json` gives the same result
to another program, and `--hindi` explains in Hindi.

**Did the warning survive the rewrite?** Give it the official alert and what you are about to publish: a short post, a
bulletin, a translation, or what an AI made of it. There is a [page](https://warnproof.vercel.app/rewrite) for it too, and a
silent [film of 90 seconds](https://warnproof.vercel.app/newsroom.mp4) that shows it. If you have no text yet, the page copies a
request with your alert in it for the AI you already use.

```
npx github:AnupKumarJha/warnproof rewrite alert.txt story.txt
```

```
  kept  Level       Both say Watch.
  mend  Until when  The same clock time in another time zone. Official: "December 25 at 8:00AM EST". Yours: "8 a.m. Central time on Friday".
  kept  From when   The same start. Official: "late Thursday night". Yours: "late Thursday night".
  ask   Where       Yours names 3 of 9 places. Not named: Quitman, Clay, Randolph, Calhoun …
  kept  How much    The same amount: "23 degrees".
  kept  What to do  Both tell people what to do. Whether it is the same advice was not compared.
```

It compares the level, the times, the places, the numbers, the phone numbers and links, and whether there is advice at
all. The alert is a real one of the US National Weather Service. The story was written for this page.

Spanish has no agreed words for the levels. If your newsroom has settled its own, name them in the order Warning, Watch,
Advisory, and a Spanish text is held to those: `--words advertencia,vigilancia,aviso`. On the page the choice goes into the
address, so one [link](https://warnproof.vercel.app/rewrite?words=advertencia,vigilancia,aviso) gives it to the whole desk.

**Does a program pick your alerts by name?** The US National Weather Service renamed seven alerts in 2024 and 2025. A
program that waits for the old words says nothing when the alert comes, and shows no error. Give it the program, or the
list of names. There is a box for it on the same [page](https://warnproof.vercel.app/rewrite).

```
npx github:AnupKumarJha/warnproof names alerts.py
```

```
  mend  Excessive Heat Warning  Renamed on 4 March 2025. The Service now sends "Extreme Heat Warning", and that name is not here. (line 3)
  ask   Heat Warning            The feed of the Service has no alert with this name. It has "Extreme Heat Warning". (line 5)
```

We looked at 138 public programs that read the Service's feed and hold the old name. 58 do not hold the new one, and at
least 14 of them leave the warning out, going by their code: [how we counted](study/names/REPORT.md).

**In your own software:**

```
npm install github:AnupKumarJha/warnproof
```

```js
import { explain, proofread } from 'warnproof';

const proof = proofread(xml);
for (const mark of proof.marks) if (mark.weight === 'mend') showBeside(mark.field, explain(mark, 'hi').note);
```

The library uses no network, clock or page, and checks an ordinary alert in a few milliseconds.

## What it checks

Fourteen things, each with the rule behind it: who is speaking, what the danger is, gaps in a sentence, which place,
whether a map can read the area, when it ends, whether the hours or the clock time agree with the
file, what to do, whether that advice reaches the
phone, whether the language label is right, whether two languages agree, and how many messages it takes. The
[checks page](https://warnproof.vercel.app/rules) shows a bad and a mended example of each.

It also shows something few people know. A Hindi text message normally holds 70 characters. The text message standard
has an alphabet table for Hindi that holds more than twice that. The 18 official Hindi warning templates of the US
Federal Communications Commission, blanks filled in, take 97 messages as sent today and 51 with it. Whether your
network carries it has to be asked and tested first. We have not sent one.

## How we know it is right

Press one button on the [proof page](https://warnproof.vercel.app/proof) and your browser runs every check.
87 of the 115 checks compare with a value from somebody else's publication: printed in it, or counted from it in the way
the row says. 28 use our own labels, sentences or reading, and say so. 4 of those show stored answers from an earlier
version of the word lists. `npm run proof` prints the same list and the same counts:

| Group                                                 | Checks  | Match  | Differ |
| ----------------------------------------------------- | ------- | ------ | ------ |
| It reads the format the way the standard does         | 20      | 20     | 0      |
| It counts messages the way phone networks do          | 28      | 28     | 0      |
| The tables that make Indian-language messages shorter | 6       | 5      | 1      |
| It finds blanks                                       | 11      | 11     | 0      |
| Time and place                                        | 10      | 10     | 0      |
| Languages                                             | 5       | 5      | 0      |
| Does it say what to do                                | 11      | 7      | 4      |
| A real warning with nothing to mend                   | 3       | 3      | 0      |
| Did the rewrite keep it?                              | 21      | 10     | 11     |
| **Total**                                             | **115** | **99** | **16** |

The sixteen that differ are shown with their reasons. We did not change an expected value to hide one.

"Did the rewrite keep it?" tests the rewrite page. In 60 short rewrites of US alerts a program moved the end to another
hour, and 59 were marked. With another level all 60 were, with another number 57, with another place 58, and with the
advice dropped 58. Of 60 in which nothing was changed, none was marked. Those rewrites are plain and all built alike.

**On rewrites written freely it does worse, in both directions.** We wrote 60 by hand, 40 in English and 20 in Spanish, in
many styles, and stored them before the rules had seen them. Each was tried as it was, and once more with one slip in it:

|                                              | English              | Spanish              |
| -------------------------------------------- | -------------------- | -------------------- |
| Slips that were marked                       | 34 of 40 (71 to 93%) | 19 of 20 (76 to 99%) |
| Right rewrites that were marked all the same | 2 of 40 (1 to 17%)   | 1 of 20 (1 to 24%)   |

The ranges are 95% intervals. The AI model that wrote the rules wrote these rewrites too, so expect worse on yours. For
Hindi we have no such figure.

**On what AI models really write it did worse still.** Six models rewrote 40 US alerts, 480 replies (next section). On its
first run the check marked 113 of the 463 right ones and noticed 8 of the 17 wrong ones. Mended with one half, it marked 40 of 229 right
ones in the other half and noticed 5 of 11. It has been mended again since. On 420 new translations of the same alerts it
marked 7, one of them rightly. So use it as a second look that sometimes sees a wrong unit or hour, never as the only one. A second
AI sees more, and the page writes the question for it.

## What AI does to a warning

We asked six AI models of three makers to rewrite 40 official US weather alerts in plain English and to translate them into
Spanish, and had every reply read. The rule and our expectations were time-stamped before the first call.

- **English:** 15 of 240 short versions had a wrong time or number, 6%. Six of those say "today" and are true on the day the
  model was asked; without them it is 9, or 4%. No level was changed.
- **One of the 15:** on Wednesday, 23 December 2026, at 11 in the morning, the Service warned Santa Fe of dangerous cold
  from 5 that afternoon to 8 on Thursday morning. A model wrote "from 5 p.m. Tuesday until 8 a.m. Wednesday". Whoever read
  that would have thought that the danger was over. [What the page marks in it](https://warnproof.vercel.app/rewrite#day).
- **Spanish:** in 117 of 210 translations the word no longer told a Warning from an Advisory, 56%. One model of the six kept them apart.
- **One more sentence in the request repairs that.** With it the level could not be told in 1 of 210 translations; counted
  in the same way it had been 112.

> Always use these words for the level of an alert: Warning = aviso, Watch = vigilancia, Advisory = advertencia.

The models follow the list whatever it says, so choose the words your readers already get.

- **Newsrooms differ as well.** Of 18 US newsrooms, 15 write “advertencia” for a Warning and 12 “aviso”, many of them both,
  and 11 use one word for two levels. No newsroom is named: there is no right word, only one that a newsroom keeps to.
- **For English the same idea backfired.** We asked for the level, the start and the end. The exact end came back, in 152 of
  156 versions instead of 122. But the models gave the time of issue as the start, and 28 of 160 versions had a wrong time or
  number instead of 10. The comparison on the page, which had never seen them, marked 25 of the 28.

- **A second AI finds the wrong ones, if somebody asks it.** Three models got one question about each text. They noticed 17,
  17 and 13 of the 17 with a wrong time or number, where the rules notice 6. They also questioned 5, 9 and 12 of 160 right
  ones, and two of these turned out to be wrong after all. The question knows the kinds of mistakes it is looking for, so
  expect a little less on others.

`npx github:AnupKumarJha/warnproof rewrite --ask alert.txt story.txt` prints the question with both texts in it. Nothing is
sent: you put it to an AI that did not write the text.

Everything is here: [what six models do](study/rewrites/REPORT.md), [one line with three words](study/word-list/REPORT.md),
[the words of 18 newsrooms](study/newsroom-words/REPORT.md), [a sentence that made English worse](study/english-line/REPORT.md),
[one question to a second AI](study/second-reader/REPORT.md). AI models did the reading. No person has checked it.

"Does it say what to do" is the only judgement in the tool. On 71 alerts sealed until the rules were frozen, it found
45 of the 46 that had an instruction, and all 45 were right. The word lists were widened after that test, so a new set
is needed to score them afresh. Those alerts were in US English, and **the labels were made
by two language models, not by people**. [docs/VALIDATION.md](docs/VALIDATION.md) has every test, the sample sizes and
the misses.

## What it must not be used for

- **It is a proof, not an approval.** It cannot tell whether the forecast, the place, the advice or a translation is
  right, and it never says a warning may go out.
- **Do not wait for it.** If minutes matter, send first and correct in an update.
- It judges "what to do" in English and Hindi only. For other languages it says "not judged".
- It misses things and it marks things that are fine. A mark is a question to the person who wrote the alert.
- It does not know what your country's system sends to phones. It names the field it shows and lets you choose another.
- It cannot send anything. Every file it writes has the status Draft and the word DRAFT in its headline.

More in [docs/LIMITS.md](docs/LIMITS.md). No emergency manager, linguist or member of the public has reviewed it yet.

## What one night looked like

The same checks were run on three samples of public alerts on 24 December 2026. In one national feed, all 100 files
fit the schema, and in 71 at least one language had nothing that tells a person what to do. All 28 alerts in it that carry
a height give metres in a field that the standard defines in feet, so 2,600 m is read by other software as 792 m. The
[snapshot page](https://warnproof.vercel.app/snapshot) has the counts, the sample sizes and why they are not a ranking.

## How it works, in brief

A small reader turns CAP XML or plain text into one message per language. Each message is counted the way a network
cuts it. Fourteen pure functions compare the words, the fields and the clock, and return marks with exact positions.
The wording, in English and Hindi, is separate from the checks. The site, the command line and the proof page are thin
layers over the same code. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
npm ci
npm run dev       # the site on your machine
npm run verify    # lint, types, tests, build and proof
```

## Next

[ROADMAP.md](ROADMAP.md). The most useful help is a person who issues warnings and will say where it is wrong, and a
native reader who will correct the Hindi. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Who made it

Anup Kumar Jha. The code was written by Claude, an AI model by Anthropic, under Anup's direction in December 2026;
[docs/PROVENANCE.md](docs/PROVENANCE.md) says what a machine checked and what no person has checked. The Hindi is
machine-drafted and awaits a native reviewer.

Code: [Apache-2.0](LICENSE). Original data and documents: CC BY 4.0. Sources and terms of everything else are in
[data/SOURCES.md](data/SOURCES.md). To cite it, use [CITATION.cff](CITATION.cff).
