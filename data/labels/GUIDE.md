# Labelling guide (fixed 24 December 2026, before any wording rule was written)

You are reading public warnings the way a member of the public would: once, on a phone, without looking anything up.
Each item shows EVENT, AREA, HEADLINE, DESCRIPTION and INSTRUCTION. Any of them may be empty. Judge the item as a whole.
Answer three questions. Judge only what is written, not what you know about the hazard.

1. ACTION: does the text tell an ordinary reader at least one specific thing to do, or not to do, that protects people?
   - yes: a person could act on it without reading another document. Examples of the kind of thing: go indoors, move to
     higher ground, do not drive through water, drive slowly, stay off the sea, wear warm layers, keep away from slopes,
     do not go out unless it is necessary, take a named kit.
   - no: nothing to do is stated; or the reader is only sent elsewhere or told something general, such as "follow the
     guidelines", "take necessary precautions", "be alert", "stay tuned", "monitor the forecast", or only given a number to
     call or a link; or the text only describes what the weather or officials will do.
   - If one specific action is present among general ones, answer yes.
2. HOLE: is there a spot in a sentence where a word or value was clearly meant to appear and does not? For example a place name
   missing after "over", an unfilled placeholder such as [LOCATION] or XX, or the word null. An empty field is not a hole.
   A normal abbreviation, a bullet or a bracketed level is not a hole.
3. PLACE: after reading everything, including AREA, can the reader tell which places are meant?
   - named: at least one town, district, county, coast, river, zone or named region smaller than the whole country is given.
   - vague: only a count ("4 districts of ..."), only "your area" or "some places", only the whole state or country, or nothing.

Return one JSON object per item: {"n": <item number>, "action": "yes"|"no", "action_words": "<shortest exact quote that made you
say yes, else empty>", "hole": "yes"|"no", "place": "named"|"vague"}.
