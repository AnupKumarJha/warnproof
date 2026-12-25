# Notes to the rule

What was added after the first call stands here, with the time and the reason. `RULE.md` is as it was before the first call.

1. **One more use of these replies: a test of the check of this repository (25 December 2026, 12:36 UTC, after the count, before the check has seen one of these 420 replies).** The check was mended with the
   replies of `study/rewrites`, first with one half, then, after its one test, with the other. So for the present version (commit 3431e0a) there is no number on texts it has not seen. These 420 translations are new to it. The alerts are
   not: they are the 35 it was mended with, so this is the easier half of a test. No reader has read these translations. In the first study 2 of 240 translations had a changed time, number or place, so we expect that nearly every mark is one for
   nothing, and the share of marked translations is close to the share of marks for nothing. `marks.mjs` runs once and writes `marks.json`; then every mark is looked at, by Claude, and named here. We expect fewer than 10% marked;
   the first version marked 52 of 238 right translations, 22%.
2. **What came out (12:37 UTC).** 7 of the 420 translations are marked, 1.7% (we had expected fewer than 10%). Read one by one: **one mark is right**, a translation that gives the hour at which the alert was issued as the hour from which it is in force
   (`swapped`, 05, `claude-haiku-5-5`). **Six are for nothing**, from two causes: the Spanish thousand, "3.500 pies" for 3500 feet, was read as three and a half; and "entre el 20 y el 24 %" was not seen as one range. Both are mended now, after
   this run. What the check overlooked in these 420 we do not know, because nobody has read them; of the few wrong replies of the first study it noticed fewer than half.
3. **The page can now hold a Spanish text to a list (25 December 2026, 15:00 UTC).** A desk that has settled its words chooses them on `/rewrite`, or on the command line with `--words`, and "aviso" where its list says "advertencia" becomes
   a mark instead of a remark about agencies. `held.mjs` runs this on the translations of this study. Held to the list they were written with, 418 of 420 pass and 2 get a question. Both are right: 26 calls a Low Water Advisory "aviso" in one half of
   the text, which is the one translation that the count of this study had also found, and 09 heads a Freeze Warning "Aviso de heladas: advertencia de helada". The 210 translations of `study/rewrites`, whose request had no list, get 66 marks when
   they are held to the words of the Weather Service and 116 when they are held to the other list. **This is no test on new texts.** The first try put 8 more questions on these 420, all for nothing, because "the latest forecasts and warnings" was taken for an
   alert, and that was mended with these same texts. Whether a mark on a text of a real newsroom is right is not known.
