# What it cannot do, and how it could mislead

**Warnproof is a proofreader, not an approval.** It never says that a warning may go out. If minutes matter, send first
and correct in an update.

## Never checked

1. Whether the forecast is right.
2. Whether the place is right.
3. Whether the advice suits the danger.
4. Whether a translation is right.
5. Whether the message will be delivered.
6. Whether the sender is entitled to send it.
7. Whether people will understand it.

A digital signature is reported as present and is not verified. A result with no marks means only that fourteen
mechanical checks found nothing.

## Where it is weak

- **What the phone really shows.** It takes the United States phone text if the file has it, otherwise the headline.
  Your country's system may do something else. The tool names the field it used, and you can choose another.
- **Languages.** It judges "what to do" in English and Hindi only, and says `not judged` for the others. Gaps inside a
  sentence are also looked for in those two only.
- **It misses things.** Some real instructions are not recognised, some missing words are not found, and a vague place
  given as a country name or a code passes. The measured rates are in [VALIDATION.md](VALIDATION.md). The error rate of
  the "who" and "what" checks was not measured. The "who" check knows senders by a list of words such as authority,
  sheriff or आपदा प्रबंधन, so an office with an unusual name is asked "Who says so?" although it signed.
- **It marks things that are fine.** A mark is a question to the person who wrote the alert, who knows more than the
  tool does.
- **The labels behind the numbers** were made by language models, not by people.
- **National alphabet tables.** The saving is arithmetic from the standard. The standard says the locking table is meant
  for use once a national regulator asks for it, we have not sent a message this way, and a phone without the table
  would show wrong letters. Ask your provider and test on real phones before relying on it. It is never used in the
  main count.
- **The rules of CAP that no schema holds.** Checked: characters in the identifier and sender, `-00:00` for UTC, a closed
  polygon with four points or more, a circle with a radius, addresses for a private alert. Pointed out: an update or
  cancellation that names no earlier alert, a restricted alert without its restriction. Not checked: whether an
  identifier is unique, whether an earlier alert exists, whether codes such as SAME or UGC are real, whether a picture
  or link can be opened, and the hash and size of a file it carries.
- **Clock times.** "Until 23:00" is compared with the end in the file only if both are in the same time zone or the words
  name theirs. A file in UTC with words in local time is not compared, so a wrong local time in the words of such a file
  is not noticed. "Until tomorrow evening" is not read. A date in the past is asked about in the words only, not in the
  fields of an old file.
- **Files in UTC.** The end of such a file is never offered as words for the public until you say which clock the readers
  use. The tool converts by the difference from UTC that you choose and cannot tell if you chose the right one: check
  it against summer time and the place of the danger, not only against this device. `+00:00` is read as UTC too, so a
  sender whose own clock is on UTC is asked as well. When a file has another offset, the tool takes that to be the
  local clock.
- **"Did the rewrite keep it?"** compares words and numbers, not meaning. A line that says "kept" is not a judgement on the
  sentence around it.
  - It reads English, Spanish and Hindi. For other languages it compares digits, links and phone numbers and says so. In
    Hindi it does not compare places, and in Spanish it does not notice a place that the alert does not give. The Hindi rules
    were tried on 18 official templates and a few examples only.
  - It knows the common ways to say that there is no alert ("no watch is in effect", "has not issued", "is not under"). A
    rare way, a question or irony passes as "kept", and an ordinary sentence with "not" can be marked for nothing.
  - A day counts for the hours in its own sentence. "Friday will be windy. The advisory is up from 7 a.m. to 4 p.m." shows
    a question about the end and no wrong day.
  - "Starts Friday at 8 a.m. and ends at 1 p.m." leaves the day of the end as a question, also when it is right.
  - Hours that the alert gives for another place or time zone are asked about and not marked.
  - It does not know what a number measures. If a wave height is swapped for another height in the same alert, it may say nothing.
  - A sum is not a changed amount. "2.5 feet above flood stage" is kept when two official heights lie that far apart, and is
    at most a question when they do not. The rules cannot tell which two heights were meant.
  - A number that fits another official number is only asked about: "45 mph" for "45 knots", where the alert also gives 40 knots.
  - It says whether there is advice at all, never whether it is the same advice. Advice turned into its opposite is not noticed.
  - It does not compare how sure or how severe something is: "possible" and "certain", "minor" and "major" flooding.
  - A warning for another danger of the same family passes as long as the level is the same: a gale warning that became a
    storm warning, a winter storm warning that became a blizzard warning.
  - It does not notice that a rewrite says an alert still runs when the official text says it was replaced.
  - A direction or a side is not compared: "south of" and "north of", "north-facing" and "south-facing".
  - A place made of common words, such as "Northwest Valley", can be replaced or invented without a mark. In a line like a
    headline, where every word has a capital, a name is only looked for after a small word such as "for" or beside "county".
  - A true name that the official text does not give, such as "Lake Superior", is marked as new. It is new, and may be right.
  - An alert that speaks of a second alert, or gives other hours for other areas, can hide a wrong level or hour, and can
    also be marked for nothing.
  - "Left out" is a question. A short text has to leave things out.
  - **It is wrong in both directions.** On 40 English rewrites written by hand it marked 34 of 40 slips, and it marked 2 of
    the 40 that had none. In Spanish it marked 19 of 20 slips and, on the first run, 1 of 20 right texts. They were written by the AI model
    that wrote the rules. On 480 texts that six AI models wrote it first marked 113 of 463 right ones and noticed 8 of 17 wrong ones; it has been
    mended since, and still overlooks 11 of those 17. A second AI, asked with the question on the page, noticed 13 to 17 of them. How often it is wrong on the rewrites of newsrooms and agencies is not
    known. See [VALIDATION.md](VALIDATION.md).
  - Your own Spanish words for the levels can only be some of the seven it looks for: aviso, advertencia, vigilancia, comunicado,
    perspectiva, emergencia and alerta. They count for Warning, Watch and Advisory. "Boletín" or "alarma" is not found.
  - "Today" is taken from the day the alert was sent. A text that means the day on which it is read may be right and marked, or wrong and not.
  - What an AI writes to the editor around its text ("Here is the rewrite", "52 words", "Before publishing") is set apart by its wording. A note in other words
    is compared like the text, and a sentence for readers that sounds like a note is not.
- **Alert names in a program** (`warnproof names`) are compared as words, and only the names of the US National Weather Service.
  - It does not run the program. One that looks for "heat" or "warning" inside a name may catch the new name all the same, and is
    marked for nothing. One that holds the new name in a remark only passes.
  - The list is of 25 December 2026. A name that the Service adds or drops later is not known. The Service's own list is at
    https://api.weather.gov/alerts/types .
  - "The feed has no alert with this name" is a question. The name may belong to another country or another system.
- **Names that look like a place.** An office called "Regional Warning Office" in the headline is read as a named place, so
  "Which 4? Name them" is not asked.
- **Vague times pass.** "When it ends" asks "Until when?" only if the phone text has no clock time, date, day or length of
  time at all. "Today", "tonight", "tomorrow", "this week", "on Sunday", आज, कल, शाम or रात are enough for it, and so is
  a start with no end, such as "from 6 pm". "Now", "immediately", तुरंत and तत्काल are not: they say how fast to act.
- **Two languages.** Numbers, blanks and end times are compared, and only when both blocks seem to be about the same
  place and danger. Otherwise it says that it did not compare them.
- **Advice taken back.** "No action is required" is asked about when nothing else tells people what to do. A sentence
  that tells one group to act and another not to can be read wrongly.
- **Formats.** CAP 1.2 and plain text. CAP 1.0 and 1.1 are named, not checked. National profiles are not checked.
- **Size.** Files over 8 MB, and texts over 20,000 characters, are refused.
- **Hindi wording** in the tool is machine-drafted and awaits a native reviewer.

## Misuse to guard against

| Risk                                               | What the tool does about it                                                                                                                                                                                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A clean result is read as "send it"                | The best it says is "No problems found by the 11 checks that apply here", with the real count, followed by what was not checked. Where a language could not be judged, the site and the command line both say how many checks could not be made instead |
| A forged alert is polished here                    | It cannot send. The only status it writes is `Draft`, and the draft's headline says so                                                                                                                                                                  |
| A wrong translation is trusted                     | It never translates and never calls two versions equal                                                                                                                                                                                                  |
| A real agency is recognised in the opening example | The opening example is invented and says so                                                                                                                                                                                                             |
| An agency is shamed with the counts                | They are counts of marks, not errors, and not a ranking. Only the US National Weather Service is named, because its alerts are in the public domain                                                                                                     |

## Privacy

The library and command line make no network request and store nothing. What you paste on the site stays in
your browser: the open tab keeps it, so that a reload does not lose your work, until you close the tab or press "Clear it
now". On a shared computer, press it. The site has no server that receives text, no cookies and no visitor counting.
