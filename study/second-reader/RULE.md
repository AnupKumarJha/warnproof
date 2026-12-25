# One question to a second AI: does it find what the rules overlook? The rule

Written on 25 December 2026, after `study/rewrites` and `study/word-list` were published and before any call below was made.

**Why.** The rules of this repository compare hours, numbers and words. On 480 real rewrites by AI models they noticed 8 of the 17 that had a changed or invented fact, and marked 113 of the 463 right ones for nothing.
The two AI models that read all of them for that study did far better: one noticed 17 of the 17 and raised one needless question, the other noticed 10 and raised none (`../rewrites/readers-alone.py`). But the
list of the 17 was made from what these two had raised, they got six rewrites at a time and two pages of definitions, and both were large models. Somebody at a news desk has one text, one minute and whatever model is at
hand. So we ask again, with one short question that anybody can paste.

**The question.** `askSecondReader` in `src/core/second-reader.ts`, word for word. It holds the official alert and one rewrite, says what is a fault and what is not, and asks for a number and one line for each fault. It names
no writer. Beforehand it was tried on one invented pair of texts that is not in this study, one call to each reader; all three kept to the form, and nothing was changed after that.

**The texts.** From `study/rewrites`, 237 in all:
- the 17 replies with a changed or invented fact that stands there;
- the 60 replies of the control forms into which a program had planted one slip. 54 of these slips stand in the text for readers; six stand in a remark to the editor, which the question says to leave aside
  (`../rewrites/NOTES.md`, 7);
- 160 replies without such a finding: for each of the 40 alerts two short versions in English and two translations into Spanish, drawn with seed 20261228.

**The readers.** `gemini-4-neon` and `gemini-4-hydrogen` of Google, `claude-haiku-5-5` of Anthropic, each at the effort its program sets by itself. No model of OpenAI: its allowance on this account is nearly used up. All three also
wrote some of the 480 replies, and `gemini-4-neon` was the third reader of `study/rewrites` and decided there on 13 of the findings, so its numbers are the least independent ones. We count each reader on all texts, and apart
from that only on texts written by a model of **another** maker, which is how the question is meant to be used.

**The calls.** 237 x 3 = 711, each a fresh conversation in a new empty folder without tools (`../rewrites/call.mjs`), in an order shuffled with seed 20261228. The first reply is kept word for word. A call that brings back
nothing for a technical reason is sent again and listed.

**What is counted.** An answer that does not begin with a number is *not usable*; it counts as "nothing noticed" and is listed.
1. *Planted slips.* Noticed if a line of the answer quotes the changed words. Main number: of the 54.
2. *Real mistakes.* Noticed if a line quotes the words of a finding that stands: at least half of the shorter quotation in the other and a number in common if both hold numbers, or one quotation wholly in the other. Main
   number: of the 17. Beside it: of the 9 in English and the 2 in Spanish that remain when the six "today" are left out (`../rewrites/NOTES.md`, 2).
3. *Needless questions.* Of the 160, how many answers begin with a number above 0. Each of these answers is then read, together with the alert, by Claude, the AI that runs this study, and sorted into "right after all",
   "can be argued" and "for nothing". All are listed with their sorting. The main number is the count before sorting.

Shares with 95% intervals from drawing whole alerts again, 10,000 times, seed 20261228.

**Expected before running.** 1: at least 50 of 54 for each reader. 2: at least 10 of 17 for each reader. 3: at most 8 of 160 for each reader. If an expectation is wrong, the report says so.

**What it cannot show.** The same 40 alerts as before, one day, one reply each. What the earlier readers overlooked may turn up under 3 and is then sorted by one AI. Whether an editor under pressure asks the question, reads the
answer and acts on it, is not touched. And a text that comes out with 0 is not thereby right.
