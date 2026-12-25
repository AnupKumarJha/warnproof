# Notes to the rule

What was added after the first call stands here, with the time and the reason. `RULE.md` is as it was before the first call.

1. `note-1-official-words.md`: one more count, whose word for the level the translations use. Written after the replies were sealed and before anybody
   had opened one; its outside time stamp is beside it.
2. **"Today" (25 December 2026, 12:19 UTC, after the results).** The alerts were issued on 22 and 23 December; the calls were made on the 25th. The programs of all three makers tell
   their model the date: asked afterwards in one throwaway call each, all six models named it (`which-day.mjs`). So a model that writes "until 2 p.m. today (Friday)" for an alert that ends on Friday the 25th tells the truth
   to somebody who reads it on that day. The readers' definitions, written before the first call, count "today" from the day of issue, and so these are findings. All six findings against
   `claude-sonnet-5-6` in request A are of this kind; four of the six replies say in a note of their own that they are written for the 25th. We had not thought of it when we wrote the rule.
   The main result stays as the rule has it, 15 of 240. `today.py` counts again and lets a finding fall if its words hold today, tonight or this morning, afternoon or evening
   and agree with the official text on the day of the call: **9 of 240**. Every text that gives the first number gives the second one too.
3. **One of the 15 rests on a reading that can be argued about.** "2 to 4 feet below low water datum" became "below normal" in two rewrites (alert 26). Both are findings by two of the three readers. They stay.
4. **Mending the check (25 December 2026, 12:19 UTC).** Against the readers the check of this repository did badly (`the_check_against_the_readers` in `RESULTS.json`, commit in `check-commit.txt`): it noticed 8 of
   the 15 short versions with a changed fact and 0 of 2 translations, and it marked 61 of 225 short versions and 52 of 238 translations in which the readers found nothing. Those numbers stay as they are. Now we mend it, and
   to know what the mending is worth on texts it was not mended with: **only the replies to the alerts with an odd number are looked at; those with an even number are the test**, on which the mended check
   runs once at the end. Until this note only the four totals had been seen, and the readers' findings for all alerts, but no mark of the check.
5. **The test of the mended check (25 December 2026, 12:28 UTC).** One run on the 240 replies to the alerts with an even number, with commit 9a9517c (`mended.mjs even`, `mended-even.json`). Before anything was mended, the check
   had marked 70 of the 229 of them in which the readers found nothing, and 6 of the 11 with a finding. Mended with the other half, it marks **40 of 229 (17%) and 5 of 11**. On the half it was mended with it is 0 of 234 and 3 of 6,
   which shows how little such a number says. What the test turned up (times of day that belong to a second alert in the same text, forecasts by day, fathoms, "un segundo período") is being mended now. For that later version there
   is no test on texts it has not seen, and we say so wherever we give numbers.
6. **The version after the test (25 December 2026, 12:33 UTC).** Commit 3431e0a mends what the test had turned up. Today it marks 10 of the 463 replies in which the readers found nothing and 6 of the 17 with a finding, but it has now
   seen all of them, so these two numbers test nothing. On 420 new translations of the same alerts it ran once: `../word-list/NOTES.md`, 1 and 2. After that run a few more
   causes were mended; the version on the proof page marks 4 of the 463 and 6 of the 17.
7. **A sentence of the report was wrong (25 December 2026, 12:51 UTC).** From commit 6c9bac6 (12:45 UTC) until this note the report said that both readers had overlooked the same six of the 60 planted slips, "so the 15 are rather too few
   than too many". We then read the six in their place. All of them stand in a remark that the model wrote to the editor, before or after the text for the public, and the readers' definitions tell them to leave such remarks aside.
   So the readers noticed 54 of the 54 slips in what they had to judge, and nothing follows for the 15. The program that planted the slips did not know the difference between text and remark; that was our mistake.
   `planted.mjs` counts again, and shows that the check by rules marks these 54 too, the first version (which did not set remarks apart) all 60, although it noticed only 8 of the 17 replies with a real slip.
8. **What one reader alone would have been worth (25 December 2026, 14:48 UTC).** `readers-alone.py` counts from the sealed files which of the 17 replies with a changed or invented fact each of the first two readers had raised, and in how many
   of the 463 others it had raised something: reader one 10 of 17 and 0 of 463, reader two 17 of 17 and 1 of 463; the check by rules, in its first run, 8 of 17 and 113 of 463. The list of the 17 was made from what these two
   readers raised, so a slip that both overlooked is not in it, and the comparison flatters them. `../second-reader` asks other models again, with a shorter question.
9. **Two texts that both readers had let pass (25 December 2026, 15:50 UTC).** In `../second-reader` three other readers got 160 of the 463 texts without a finding again. Two of these have a mistake: 04 of `gpt-6-luna` in request A says "Gale-force" for "storm force wind
   to 50 kt", and 36 of `gpt-6-luna` in request B makes a Special Marine Warning one "para embarcaciones pequeñas". `RULE.md` counts times, levels, numbers and places, and leaves adjectives and names of hazards aside, so whether the first belongs into the count can be
   argued and the second does not. The totals stay as they are. The other 303 texts have not been read again.
