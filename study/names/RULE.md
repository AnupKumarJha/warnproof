# Do programs that watch US weather alerts know today's names? Plan, written before any file was opened

Written 25 December 2026, 18:37 IST. Seen so far: only the number of search results (292) and one program ([name taken out]), which led to the question.

**Background.** On 4 March 2025 the US National Weather Service renamed "Excessive Heat Warning" to "Extreme Heat Warning"
(Service Change Notice 24-88). A program that picks alerts by exact name stops seeing them, without any error.

**Question.** Of the public programs that read the Service's alert feed and name "Excessive Heat Warning", how many would not recognise "Extreme Heat Warning"?

**Selection.** GitHub code search on 25 December 2026: `"Excessive Heat Warning" "api.weather.gov"`, every result the search gives.
Kept: program files (py js mjs cjs ts tsx jsx vue svelte go rs java kt swift cs rb php c cc cpp h ino sh lua dart yaml yml html).
Left out: files with the same content as one already kept, files whose path holds test, fixture, mock, sample, example, vendor, node_modules or dist, data files (json, csv, xml, txt, md), and repositories that are archived or whose last push is before 4 March 2025.
One file per repository: the first the search gives.

**First count, by rule.** "Knows the new name" = the file, or any other program file the search finds in the same repository, holds "extreme heat" in any spelling (space, dash, underscore, camel case; case ignored).

**Second count, by reading.** For each file that does not hold it, a reader sees the lines around every use and says what happens to an alert whose event is exactly "Extreme Heat Warning":
A dropped or never announced; B shown, but with a lower or default rank, colour or sound; C handled all the same (for example by the word "Warning" or "heat"); D cannot tell from these lines.
Two readers, from two makers. Where they differ, the case counts as D.

**What will be published:** numbers only. No name of a project. Whoever keeps such a program is told first, and only with Anup's yes.

---

*This is the plan as it was written, word for word, apart from the name of one project, which was taken out before publishing. It has no outside time stamp.*
