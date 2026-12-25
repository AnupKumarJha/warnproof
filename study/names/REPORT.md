# Do programs know today's alert names?

25 December 2026. On 4 March 2025 the US National Weather Service [renamed](https://www.weather.gov/news/250310-heat-hazard) "Excessive Heat Warning" to "Extreme Heat Warning", and the Watch with it. Five
names for wind chill and hard freeze had [changed](https://www.weather.gov/news/243009-cold-hazard-simplification) on 1 October 2024. The Service's alert feed gives the name as plain words. A program that waits for the exact old words no longer
sees the alert, and nothing breaks: there is no error, only silence. We looked at how many public programs this has happened to.

## What came out

We found 138 public programs that read the feed and hold the old name. Almost 22 months after the change:

|                          |              |
| ------------------------ | ------------ |
| know the new name        | 80           |
| **do not know it**       | **58**, 42%  |

What the 58 do with an "Extreme Heat Warning", going by their code:

|                                                                                         |        |
| --------------------------------------------------------------------------------------- | ------ |
| **leave it out**: it is filtered away and nobody is told                                | **14** |
| show it, but with a lower or a default rank, colour, icon or sound                      | 23     |
| treat it as before, for example because they look only for the word "Warning"            | 9      |
| cannot be told from the lines we looked at                                              | 12     |

## What to do if you keep such a program

- **Let it check itself.** The Service lists every name it can send at https://api.weather.gov/alerts/types . A program can compare its own list with that one when it starts, and complain. That is better than any tool, because it also notices the next change.
- **Do not drop an alert because its name is new to you.** The programs that went on as before look at a part of the name, such as "heat", or at the severity that the feed gives, and not at the whole name only.
- **Look once now.** `npx github:AnupKumarJha/warnproof names yourprogram.py`, or the box on https://warnproof.vercel.app/rewrite , finds old names whose new name is missing, and names the Service does not have.

## How we counted

The [rule](RULE.md) was written before any file was opened.

- **Search.** GitHub code search for `"Excessive Heat Warning" "api.weather.gov"` on 25 December 2026. It announced 292 files and gave 279, from 211 repositories.
- **Left out:** 72 data and text files, 44 tests, samples and built files, 5 copies of the same file, and 17 second files of a repository. Of the 141 left, 3 had not been touched since before the change. That leaves 138.
- **"Knows the new name"** means that the words "extreme heat", in any spelling, stand in the file (65) or in another program file of the same repository (15). We kept to this rule, and it errs both ways. In at least 8 of the 80 the words
  mean something else, such as "Extreme heat can stress plants". And 2 of the 58 do handle the new name, by a pattern or by putting the old word back; they are among the nine.
- **What the 58 do** was read by two AI models of two makers, `gemini-4-hydrogen` and `claude-sonnet-5-6`, from the lines around every use of the old name. They agreed on 53. The other 5 count as "cannot be told". Claude, which wrote this report, then went through the 14 that leave the warning out and found the reading right each time.

`rows.csv` has one row for each program, sorted, so that no program can be recognised by its place. `python3 -I count.py` counts it again. The programs `1-search.py` to `4-read.mjs` repeat the whole thing; the search will give other files on another day.

## How the command does on the same files

Of the 73 files that hold only the old name, it marks all 73. Of the 65 that hold both, it leaves 55 alone and marks 10. Eight of these ten hold "extreme heat" in another sense and are marked rightly. Two look for "extreme heat" as a part of the name and are marked for nothing.
The command was written after the count, on these very files, so this is no test of how it does on others.

## What it does not show

- **Most are small projects of one person.** We do not know which of them are running, or whether anybody relies on them.
- The search finds only programs that hold the old name and the address of the feed in one file, and only public ones on GitHub. It says nothing about the systems of newsrooms, agencies or companies.
- No program was run. "Leaves it out" is what the code says.
- We looked at one of the seven names.
- The people who keep these programs have not been told yet. We name none of them.
- **No person has checked any of this.** The study was planned, run and written by Claude, an AI model, under the direction of the maintainer, Anup Kumar Jha. A Claude model is one of the two readers.
