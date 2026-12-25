# Notes to the rule

What was added after the first call stands here, with the time and the reason. `RULE.md` is as it was before the first call.

1. **The advice is counted once more (25 December 2026, 16:48 UTC, after the program's first count).** `count.mjs` takes every alert in which the comparison says something about advice, and that includes versions that give advice where the alert has
   none. Its line `has_advice` therefore has a wrong denominator, 103 and 100 instead of 84. `count.mjs` belongs to the files with a fingerprint and stays as it is. `advice.mjs` counts the 21 alerts that give advice, in 84 versions of each arm, and writes `advice.json`. The
   report uses that.
2. **How the readers were run (25 December 2026, 16:51 UTC).** `run.mjs read` asks both readers from one queue. That would have taken more than two hours, so it was stopped after 10 answers, which were kept. Two processes went on, one for each reader, with the
   same questions in the same shuffled order. Before that, at 16:48 UTC, the 160 new versions had been sealed (`replies.sha256`, with an outside time stamp), and nobody had read one.
3. **One more use of these replies: a test of the check of this repository (written 25 December 2026, 16:59 UTC, before anybody has read a new version or seen a mark in one).** The check was mended with the replies of `study/rewrites` and has no number on texts
   that are new to it, except for the 420 translations of `study/word-list`. The 160 new English versions are new to it; their alerts are not, so this is the easier half of a test. When the points are decided, `marks.mjs` runs once and writes `marks.json`. A version counts as
   marked if a level, a time, a number or a place is called changed or not in the official text. On the texts it was mended with, the check marks 4 of 463 right ones and notices 6 of 17 wrong ones. **We expect it to mark at most 8 of the right versions here (5%), and to notice fewer
   than half of the wrong ones.** One thing is known already: the program's count calls the end changed in one new version.
4. **Is the program right about the end? (written 25 December 2026, 17:18 UTC, before anybody has read a new version.)** The main result rests on the program alone, and the program has been mended with the old versions. When the points are decided, Claude reads 78 of its answers: all 38 that are
   not "kept" and 40 of the others, 20 from each arm, drawn by the seed, in one shuffled order without the arm and the answer (`ends.mjs`, `ends.json`). The report says how often the two differ. The count of the program stays as it is.
