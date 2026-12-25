# One question to a second AI

25 December 2026. In the [first study](../rewrites/REPORT.md) six AI models shortened and translated 40 US weather alerts, and 17 of the 480 texts had a wrong time or number. The rules of this repository
notice 6 of the 17. Here three AI models got 237 of these texts, one at a time, with one question that anybody can paste. The [rule](RULE.md) and what we expected were time-stamped before the first call.

## What came out

|                                     | real mistakes noticed        | slips that a program had planted | right texts questioned all the same |
| ----------------------------------- | ---------------------------- | -------------------------------- | ----------------------------------- |
| `gemini-4-neon`                     | **17 of 17** (79 to 100%)    | 54 of 54                         | 5 of 160, 3% (1 to 6%)              |
| `gemini-4-hydrogen`                 | **17 of 17** (79 to 100%)    | 54 of 54                         | 9 of 160, 6% (3 to 9%)              |
| `claude-haiku-5-5`                  | **13 of 17** (56 to 94%)     | 54 of 54                         | 12 of 160, 8% (4 to 11%)            |
| the rules, which have seen them all | 6 of 17                      | 54 of 54                         | 2 of 160                            |

We had expected at least 10 of 17 and at least 50 of 54, and at most 8 needless questions. The first two were better than that with every reader. **The third was wrong for two of the three:** they asked 9 and 12.

**Counted only on texts by a model of another maker,** which is how the question is meant to be used: 16 of 16, 16 of 16 and 6 of 7 real mistakes, and 4 of 104, 6 of 104 and 6 of 108 right texts questioned. Six of the 17 are wrong only because they say
"today" for the day of writing; without them it is 11, 11 and 9 of 11.

**The rules add nothing to it here.** Put together with a second AI they notice no mistake that it had overlooked, and ask one more needless question (`together.mjs`, written while the answers came in, not part of the rule). What they have is something else: they
answer at once and always alike, on the device and without an account.

## The 26 questions about right texts

They are about 17 texts. Claude, the AI that runs this study, read each with its alert and sorted them: 4 right after all, 14 that can be argued, 8 for nothing. All are in [needless.json](needless.json) with the reason.

**The four are about two texts that the first study had let pass.** One calls a "storm force wind to 50 kt" gale-force, which is the weaker class. The other turns a Special Marine Warning, which is for every vessel, into a warning "para embarcaciones pequeñas", for small
craft. The first study counted times, levels, numbers and places, so its totals stay as they are, but they are rather too low than too high. Nobody has read the other 303 of its right texts again.

One of the 14 is worth a look too. All three readers asked about the same sentence: the Weather Service "issued a warning for small boats". The alert was an Advisory, and the text calls it one in its heading and in its last line.

## Are the quoted words really there?

An AI that quotes sometimes makes words up. Here none did. All 285 quotations from the texts stand there. So do the 284 from the alerts, except that one has a word too many and one a remark of the reader's own in brackets.

`quotes.mjs` looks for them, and was written before anybody had looked at an answer. Its first run missed 14, nearly all through its own fault: bold type, a word split at the end of a line, two places in one cell. That is mended, also on the
[page](https://warnproof.vercel.app/rewrite), which shows each point of an answer at its words.

## What a newsroom can do with it

- **Give the text to an AI that did not write it, with this question.** The page [/rewrite](https://warnproof.vercel.app/rewrite) copies the question with both texts in it; so does `warnproof rewrite --ask alert.txt story.txt`.
- **Read each point beside both texts.** Where mistakes are as rare as in the first study, about one question in two would be about a real one with the best of the three readers, and one in four with the weakest.
- **Do not take a 0 for a yes.** `claude-haiku-5-5` answered 0 to four of the 17.
- It costs little: a question to `claude-haiku-5-5` took 6 seconds and a tenth of a cent, by the count of its own program.

## What it does not show

- **Whoever wrote the question knew the 17 mistakes.** Its examples name their kinds: the end of one alert for the end of another, gusts for the steady wind, miles for nautical miles, "today". By our count 13 of the 17 are of a kind that it names. A mistake that nobody
  thought of may slip through more often. The two new ones are of such a kind, which is a good sign and no proof.
- **The list of the 17 was made by AI.** Two other models had raised them, and `gemini-4-neon` itself decided on 13 of the findings behind them. So its line is the least independent, and that of `gemini-4-hydrogen` tells more.
- The same 40 alerts as before, one day, one reply each, and only 2 of the 17 are translations. No model of OpenAI was asked: its allowance on this account was nearly used up.
- Whether an editor under pressure asks the question, reads the answer and acts on it, nobody has tried.

**No person has checked any of this.** The study was planned, run and written by Claude, an AI model, under the direction of the maintainer, Anup Kumar Jha. `claude-haiku-5-5` is one of the three readers.

All 711 calls brought an answer in the right form, and none was sent twice. `gemini-4-neon` once asked for a tool, in vain, and then answered 0 to a right text. `score.mjs` counts again from `replies`, `check.py` does the same without its code, and both agree. `before.sha256` and
`replies.sha256` hold the fingerprints, each with an outside time stamp by DigiCert.
