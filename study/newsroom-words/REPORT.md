# Which Spanish words do US newsrooms use for Warning, Watch and Advisory?

25 December 2026. The US National Weather Service writes "aviso" for a Warning, "vigilancia" for a Watch and "advertencia" for an Advisory. The alert templates of the FCC write "advertencia" for most Warnings. We looked up what newsrooms write that publish in Spanish for readers in the United States,
Puerto Rico included. The [rule](RULE.md) and what we expected were time-stamped before the first search.

## What came out

18 newsrooms, 127 pages from 2012 to 2026, 270 places where a Spanish word is tied to a level: the page explains the level, or the English word stands beside it.

| Level    | Newsrooms that name it | Words, and how many newsrooms use them                    | More than one word |
| -------- | ---------------------- | --------------------------------------------------------- | ------------------ |
| Warning  | 18                     | **advertencia 15, aviso 12**, alerta 5                    | 11 of 18           |
| Watch    | 18                     | vigilancia 15, alerta 10, advertencia 4, aviso 3          | 10 of 18           |
| Advisory | 8                      | aviso 6, advertencia 5                                    | 3 of 8             |

- **11 of 18 newsrooms use one and the same word for two levels**, on different pages or on the same one. Two use one word for all three.
- Three of 18 use only the Service's words.
- By page it looks calmer: 68 pages call a Warning "aviso", 51 "advertencia", 6 "alerta". Only 3 of 127 use one word for two levels on the page itself. The mix comes from the next article, the next author or the next text taken over from somebody else.

**One day in Puerto Rico.** On 29 July 2026 at 11:30 in the morning the Service's office in San Juan [raised a Heat Advisory to an Extreme Heat Warning](https://mesonet.agron.iastate.edu/api/1/nwstext/202607291530-TJSJ-WWCA72-NPWSJU) for the cities and coasts of the main island. On Culebra, Vieques and the US Virgin Islands the Advisory stayed. One newsroom wrote that it went from "advertencia" to
"aviso". Another wrote that it went up to "advertencia", and that the "aviso" stayed for the islands. Each is right by the usage of one agency. Who reads both sees the danger rise and fall in the same hour.

## What follows

- **There is no right word that a tool could enforce.** It can only hold a newsroom to the words that this newsroom has chosen. [The page](https://warnproof.vercel.app/rewrite) and `warnproof rewrite --words` do that.
- **Choose three words and write them down once**, for the authors, for the translation program and for the AI. [One sentence with the three words](../word-list/REPORT.md) makes AI models keep to them.
- **Say beside the word what it means**: "aviso: tome medidas ahora".

## How it was done

Ten questions to a web search, then the same ten in each of four groups of Spanish-language news sites that were written down first: 50 searches, 522 links, 331 different addresses. 209 of them were Spanish pages of 40 sites. 176 opened. Of the other 33, 12 answered "too many requests", 9 showed a bot check, 9 refused and 3 were gone;
none was opened by another way. Claude read the pages. Then `gemini-4-hydrogen`, a model of another maker, got the pages' own sentences without Claude's answers. Of the 180 pages that it got, a few of them with no more than a title, the two saw the same on 147. The other 33 were read again. Three
principles decided: two thresholds side by side tell which is the lesser danger; "raised from X to Y" tells the order of the two words; a word used in passing for alerts in general does not count.

| We expected                                           | It was       |
| ----------------------------------------------------- | ------------ |
| about half say "aviso" for a Warning                  | 12 of 18     |
| a third or more say "advertencia" for a Warning       | 15 of 18     |
| at least three in four say "vigilancia" for a Watch   | 15 of 18     |
| at least one in five has more than one word for one level | 11 of 18 for a Warning |

## What it does not show

- **What a search brings up is no sample**, and a page is not a newsroom's daily habit. One newsroom has 46 of the 127 pages. Without the two that have most, 10 of 16 use one word for two levels.
- **Fourteen years lie between the first and the last page.** Of the pages since 2024 alone, 5 of 12 newsrooms use one word for two levels. Part of the mix is change over the years.
- That one word stands for two levels was not in the rule. We counted it because it struck us while reading.
- Five pages of one newsroom explain "advertencia" with "when floods can occur", which reads like a Watch. We counted it as an Advisory, because the same newsroom puts it beside the English "Flood Advisory". Counted the other way it would be 12 of 18, and 2 of 18 with only the Service's words.
- Newsrooms take over texts from each other and from agencies, so 127 pages are not 127 decisions. Stations of one network count as one newsroom.
- **No person has checked any of this.** The pages were read by two AI models. The study was planned, run and written by Claude, an AI model, under the direction of the maintainer, Anup Kumar Jha.

**No newsroom is named here.** There is no right word, and nobody should look bad for having chosen one. `ties.csv` has a letter for each. The list of pages is not public; its fingerprints, with an outside time stamp, are in `private.sha256`, so that it can be shown to somebody who wants to check the count.

`node count.mjs` counts again from `ties.csv`.
