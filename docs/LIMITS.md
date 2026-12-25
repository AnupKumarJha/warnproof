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
    Hindi it does not compare places. The Spanish and Hindi rules were tried on 18 official templates and a few examples only.
  - It does not know what a number measures. If a wave height is swapped for another height in the same alert, it may say nothing.
  - It says whether there is advice at all, never whether it is the same advice.
  - A place made of common words, such as "Northwest Valley", can be replaced or invented without a mark.
  - An alert that speaks of a second alert, or gives other hours for other areas, can hide a wrong level or hour, and can
    also be marked for nothing.
  - "Left out" is a question. A short text has to leave things out.
  - How often it is wrong on rewrites by people or by AI models is not known from the tests in
    [VALIDATION.md](VALIDATION.md): those were planted by a program.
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
| A real agency is recognised in the opening example | The opening example is invented and says so. A real alert, made anonymous, stood there until 25 December 2026 and is still in the history of the repository. A test looks through every version of it for the two traces that would lead to its sender  |
| An agency is shamed with the counts                | They are counts of marks, not errors, and not a ranking. Only the US National Weather Service is named, because its alerts are in the public domain                                                                                                     |

## Privacy

The library and command line make no network request and store nothing. What you paste on the site stays in
your browser: the open tab keeps it, so that a reload does not lose your work, until you close the tab or press "Clear it
now". On a shared computer, press it. The site has no server that receives text, no cookies and no visitor counting.
