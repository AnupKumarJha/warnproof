# Changelog

## 0.1.0, 25 December 2026

The first version.

- Reads CAP 1.2 files and plain text, and explains in plain words when a file is broken.
- Shows the message on a keypad phone, a smartphone and a cell broadcast, with the exact alphabet, length and cuts.
- Marks what is missing or contradictory with fourteen checks, each with its rule.
- Tells the schema of CAP apart from the written rules of the standard, and checks both.
- Compares "until 23:00" with the end in the file, and the ends of two languages with each other.
- Every time from a file is shown with its zone. The end of a file in UTC goes into the public words only after somebody
  has said which clock the readers use, and the words are shown first.
- "Until when?" is asked when the words say only "now" or तुरंत, which is how fast to act and not how long it lasts.
- Repairs: fill the gap, name the area, settle the hours, write the instruction, correct the language code, swap costly
  characters. The result can be copied, downloaded or printed, always as a draft.
- Shows how many messages a warning in ten South Asian languages would take with the standard's own alphabet tables.
- English and Hindi interface, a library, a command line, and a proof page with 115 checks. 87 compare with a value from
  somebody else's publication and 28 with our own labels, sentences or reading; each row says which.
- A difference between two languages of one alert is marked on both sheets, and under both in the command line.
  Every language tab carries its count, and no sheet says "No problems found" while another language of the same alert
  has a mark to mend or a question.
- The site and the command line end with the same sentence, which counts the checks that could not be made.
- Every test name, title and passage cited on the proof page and the rules page is looked up in the cited file by
  `scripts/check-citations.mjs`, and the tests refuse a citation that was not.
- The line a screen reader finds under the sheet always counts the alert that is on it. It goes when the alert or the
  language tab changes, and counts again after an undo.
- Did the warning survive the rewrite? The page `/rewrite`, the command `warnproof rewrite` and the function
  `compareRewrite` put an official alert beside a shortened or translated one and say what was kept, changed, made less
  exact, left out or added. It misses some changes and marks some things that are fine; the proof page gives both rates,
  for English and for Spanish apart.
- The comparison calls it a change when a rewrite says that there is no alert.
- The browser's Back button leads from the comparison to the two texts, which are still there.
- What an AI writes to the editor around its rewrite is set apart and not compared.
- Two studies: what six AI models do to 40 official alerts (`study/rewrites`), and one line that keeps the level in Spanish
  (`study/word-list`). The page `/rewrite` has the line to copy.
- A newsroom that has settled its own Spanish words for the levels can have its texts held to them: on `/rewrite`, where the
  address keeps the choice, with `--words` on the command line and with `words` in the library.
- The page `/rewrite` copies the whole request to the newsroom's own AI, with the alert in it: for a Spanish translation with the
  words for the levels, or for a short English version. The library has them as `askForSpanish` and `askForShort`. Nothing is sent.
- For an hour the short request also asked for the level, both hours and the units. A fifth study (`study/english-line`) showed
  that this makes texts worse, so it is gone: the exact end came back (152 of 156 instead of 122), but the models gave the time
  of issue as the start, and 28 of 160 texts had a wrong time or number instead of 10.
- A sixth study (`study/newsroom-words`) counts which Spanish words 18 US newsrooms use for the three levels. 15 write
  "advertencia" for a Warning and 12 "aviso"; 11 use one word for two levels. No newsroom is named.
- `/newsroom.mp4` shows that page in 90 seconds, with captions and without sound. The site does not store it on a phone.
- A question for a second AI, of another maker: to copy on `/rewrite`, with `warnproof rewrite --ask` on the command line and
  as `askSecondReader` in the library. The page shows each point of the answer at the words it means, and says so when the
  AI quotes words that are not in the text. Nothing is sent. A fourth study (`study/second-reader`) counts what three models
  find with it: 17, 17 and 13 of 17 wrong rewrites, where the rules find 6.
- Does a program pick alerts by name? The command `warnproof names`, the function `checkAlertNames` and a box on `/rewrite`
  find names that the US National Weather Service no longer uses. A third study (`study/names`) counts how many public
  programs still wait for one.
- `/rewrite` opens with a real case from the first study: an AI moved a cold warning to the night before, so the danger was
  over in its words before the alert was sent. `/rewrite#day` shows what the page marks in it. Who comes with texts, or
  with the words of their desk in the address, has the two boxes at the top as before.
- A phone stores the test alerts only when the proof page is opened.
- The site opens on an invented alert, and says so.
