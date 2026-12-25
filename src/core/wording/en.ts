/** Everything the tool says about a mark, in English. {names} are filled from the mark's values. */

/** note: the pencil note. detail: the evidence. why: what it does to the person receiving it. repair: what to do. */
export interface Entry {
  note: string;
  detail: string;
  why: string;
  repair: string;
}

const NO_PLACE =
  'A person in one village and a person in the next both read this and neither knows if it is about them.';
const NO_ACTION = 'The reader is told to be afraid and not told what to do.';
const NO_END = 'Without an end, people either wait too long or stop believing the next warning.';
const MACHINES =
  'Phones and maps choose who gets the warning from this field. If it cannot be read, people are missed.';

export const en = {
  'sender.unsigned': {
    note: 'Who says so?',
    detail: 'The phone text does not say who sent it. The file says "{sender}".',
    why: 'People act on a warning when they know who it comes from. Without a name it looks like any forwarded message.',
    repair: 'Put the name of your office in the words themselves, first if you can.',
  },
  'sender.none': {
    note: 'Who says so?',
    detail: 'The phone text does not say who sent it, and nothing else does.',
    why: 'People act on a warning when they know who it comes from. Without a name it looks like any forwarded message.',
    repair: 'Put the name of your office in the words themselves, first if you can.',
  },
  'hazard.none': {
    note: 'What is the danger?',
    detail: 'We found no word for a danger in the phone text.',
    why: 'A colour or a code means nothing to someone who has not been taught it.',
    repair: 'Name the danger in everyday words: flood, fog, strong wind.',
  },
  'gap.place': {
    note: 'Where? The place is missing after "{word}".',
    detail: 'The sentence runs on as if a name had been there.',
    why: NO_PLACE,
    repair: 'Type the place in the gap.',
  },
  'gap.time': {
    note: 'Until when? The time is missing after "{word}".',
    detail: 'The sentence runs on as if a time had been there.',
    why: NO_END,
    repair: 'Type the time in the gap.',
  },
  'gap.list': {
    note: 'A name is missing from this list.',
    detail: 'There are two commas with nothing between them after "{word}".',
    why: 'The people of the missing place are not warned, and nobody will notice.',
    repair: 'Type the missing name, or take out the extra comma.',
  },
  'slot.place': {
    note: 'Where? "{shown}" was never filled in.',
    detail: 'The blank from the template is still there.',
    why: NO_PLACE,
    repair: 'Type the place over the blank.',
  },
  'slot.time': {
    note: 'Until when? "{shown}" was never filled in.',
    detail: 'The blank from the template is still there.',
    why: NO_END,
    repair: 'Type the time over the blank.',
  },
  'slot.sender': {
    note: 'Who? "{shown}" was never filled in.',
    detail: 'The blank from the template is still there.',
    why: 'A warning with an empty name looks like a test or a fraud.',
    repair: 'Type the name of your office over the blank.',
  },
  'slot.link': {
    note: 'Which link? "{shown}" was never filled in.',
    detail: 'The blank from the template is still there.',
    why: 'The reader is sent somewhere that does not exist.',
    repair: 'Type the link, or take the blank out.',
  },
  'slot.other': {
    note: 'What goes here? "{shown}" was never filled in.',
    detail: 'The blank from the template is still there.',
    why: 'A leftover blank makes the whole warning look like a mistake.',
    repair: 'Type what belongs there, or take the blank out.',
  },
  'area.missing': {
    note: 'Where? The file has no area.',
    detail: 'The phone text names no place either.',
    why: NO_PLACE,
    repair: 'Name the places, for example the districts, separated by commas.',
  },
  'area.empty': {
    note: 'Where? The area field is empty.',
    detail: 'The phone text names no place either.',
    why: NO_PLACE,
    repair: 'Name the places, for example the districts, separated by commas.',
  },
  'area.count': {
    note: 'Which {n}? Name them.',
    detail: 'The area field says "{area}".',
    why: 'A number of places does not tell anyone whether theirs is one of them.',
    repair: 'Name the places, for example the districts, separated by commas.',
  },
  'area.generic': {
    note: 'Which places? Name them.',
    detail: 'The area field says "{area}".',
    why: NO_PLACE,
    repair: 'Name the places, for example the districts, separated by commas.',
  },
  'area.only-in-text': {
    note: 'The words name a place, the area field does not.',
    detail: 'The area field says "{area}".',
    why: 'Apps, signs and radio stations often show the area field and not your sentence.',
    repair: 'Put the same places in the area field.',
  },
  'text.only-in-area': {
    note: 'The phone text does not say where.',
    detail: 'The area field says "{area}".',
    why: 'Someone who sees only the text message will not know whether it is about them.',
    repair: 'Put the main place names in the words themselves.',
  },
  'text.no-place': {
    note: 'Where? We found no place name.',
    detail: 'Nothing after "in", "near" or "over" looks like the name of a place.',
    why: NO_PLACE,
    repair: 'Name the places in the text.',
  },
  'shape.pair': {
    note: 'The map cannot read this shape.',
    detail: '"{value}" is not a latitude and longitude such as 25.61,85.14.',
    why: MACHINES,
    repair: 'Write every point as latitude, a comma, longitude, with a space between points.',
  },
  'shape.points': {
    note: 'The shape has {value} points and needs at least 4.',
    detail: 'The first and the last must be the same, so a triangle takes four.',
    why: MACHINES,
    repair: 'Export the shape again from your map.',
  },
  'shape.open': {
    note: 'The shape is open.',
    detail: 'The last point is not the same as the first, {value}.',
    why: MACHINES,
    repair: 'Repeat the first point at the end.',
  },
  'shape.same': {
    note: 'The shape encloses nothing.',
    detail: 'It has only {value} different places in it, and a shape needs three.',
    why: MACHINES,
    repair: 'Export the shape again from your map.',
  },
  'circle.form': {
    note: 'The map cannot read this circle.',
    detail: '"{value}" is not a centre and a radius such as 25.61,85.14 30.',
    why: MACHINES,
    repair: 'Write latitude, a comma, longitude, a space and the radius in kilometres.',
  },
  'circle.earth': {
    note: 'The centre of this circle is not on Earth.',
    detail:
      '"{value}" goes past 90 degrees north or south, or 180 east or west. The two numbers may be swapped.',
    why: MACHINES,
    repair: 'Write latitude first, then longitude.',
  },
  'shape.earth': {
    note: 'This point is not on Earth.',
    detail:
      '"{value}" goes past 90 degrees north or south, or 180 east or west. The two numbers may be swapped.',
    why: MACHINES,
    repair: 'Write latitude first, then longitude.',
  },
  'height.feet': {
    note: '{n} in this field means {n} feet, which is {m} metres.',
    detail: 'The words say {n} metres.',
    why: 'Software that follows the standard will warn people at the wrong height on the mountain.',
    repair: 'Write {feet}, which is {n} metres in feet.',
  },
  'shape.none': {
    note: 'No shape and no code for the area.',
    detail: 'Software cannot put this alert on a map or choose phones by place.',
    why: 'The alert may reach nobody, or everybody.',
    repair: 'Add a polygon, a circle or a place code if your system has one.',
  },
  'end.missing': {
    note: 'Until when? The file gives no end time.',
    detail: 'Each system will then choose its own.',
    why: NO_END,
    repair: 'Set the time the warning ends. You can extend it with an update.',
  },
  'end.before-sent': {
    note: 'It ends before it was sent.',
    detail: 'The end is {ends}. It was sent at {than}.',
    why: 'Many systems drop an alert that is already over, so nobody would get it.',
    repair: 'Correct the end time.',
  },
  'end.before-start': {
    note: 'It ends before it starts.',
    detail: 'The end is {ends}. The start is {than}.',
    why: 'Many systems drop an alert that is already over, so nobody would get it.',
    repair: 'Correct the end time or the start time.',
  },
  'time.none': {
    note: 'Until when? The phone text gives no time.',
    detail: 'We found no hour, day or date in it. "Now" says how fast to act, not how long it lasts.',
    why: 'A text message can arrive hours late. Without a time the reader cannot tell if it still counts.',
    repair: 'Say when it starts or ends in the words themselves.',
  },
  'time.impossible': {
    note: '"{quote}" is not a time that exists.',
    detail: 'We looked at the hour, the minute and the day of the month.',
    why: NO_END,
    repair: 'Correct the time in the words.',
  },
  'date.past': {
    note: '"{quote}" is already over. Is it right?',
    detail: 'It is the latest date in the text, and the clock of this device is past it.',
    why: 'An old date in a new warning is often left from the last one. Readers take it for old news.',
    repair: 'Correct the date in the words.',
  },
  'clock.differ': {
    note: 'The words and the file end at different times.',
    detail: 'The text says "{quote}". The file ends at {ends}.',
    why: 'Someone who trusts the earlier of the two may go out while the danger is still there.',
    repair: 'Change the words or the end time so that they agree.',
  },
  'hours.differ': {
    note: '{stated} hours, or {file}?',
    detail: 'The text says "{quote}". The file ends at {ends}, {file} hours after it starts.',
    why: 'Someone who goes out after {stated} hours may be going out into it.',
    repair: 'Change the words or the end time so that they agree.',
  },
  'do.none': {
    note: 'What should I do? We found no instruction.',
    detail: 'We looked in the headline, the description and the instruction.',
    why: NO_ACTION,
    repair: 'Say one thing a person can do now. Put the most important first.',
  },
  'do.not-needed': {
    note: 'The words say this is not needed. Is that what you mean?',
    detail: 'The text says "{quote}". We found nothing else to do.',
    why: 'A warning that names no action leaves people to guess.',
    repair: 'If people should act, say what to do now. If not, this is fine as it stands.',
  },
  'do.said-none': {
    note: 'The file says no action is needed. Is that right?',
    detail: 'The response type is "None", the severity is "{severity}", and we found no instruction.',
    why: 'Systems may show this as nothing to worry about.',
    repair: 'If people should act, say what to do now and change the response type in your own system.',
  },
  'do.general': {
    note: '"{quote}" is not something a person can do. What exactly?',
    detail: 'We found general advice and nothing specific.',
    why: NO_ACTION,
    repair: 'Say one thing a person can do now. Put the most important first.',
  },
  'do.unread': {
    note: 'What should I do? The instruction field is empty.',
    detail: 'Warnproof cannot judge the other words in this language.',
    why: NO_ACTION,
    repair: 'Ask a speaker whether the words say what to do. If not, add it.',
  },
  'do.absent': {
    note: 'What to do is in the file but not on the phone.',
    detail: 'The file says "{quote}".',
    why: 'Someone who sees only the text message gets the fear without the advice.',
    repair: 'Move the most important action into the headline.',
  },
  'do.late': {
    note: 'What to do starts in message {k} of {n}.',
    detail: 'Messages can arrive out of order, or not at all.',
    why: 'Some readers stop after the first message, and some phones show only that one.',
    repair: 'Put the action right after the name of the sender.',
  },
  'code.unknown': {
    note: '"{code}" is not a language code.',
    detail: 'The letters are {script}. The usual code is "{suggest}".',
    why: 'Phones and speech software pick the language by this code. With a wrong one, people may not be shown it at all.',
    repair: 'Use a code from the official list, such as "{suggest}".',
  },
  'code.script': {
    note: 'The label says "{code}", the letters say otherwise.',
    detail: 'Most letters are {script}. The usual code is "{suggest}".',
    why: 'Phones and speech software pick the language by this code. With a wrong one, people may not be shown it at all.',
    repair: 'Correct the code, or put the right text under it.',
  },
  'code.not-english': {
    note: 'Is this English?',
    detail:
      'The label says "{code}", but the words do not read like English, so the word checks were left out.',
    why: 'Phones and speech software pick the language by this code.',
    repair: 'If it is another language, correct the code.',
  },
  'instruction.script': {
    note: 'The instruction is in {script} letters.',
    detail: 'The rest of this block is labelled "{code}".',
    why: 'The one line that says what to do may be the one line this reader cannot read.',
    repair: 'Put the instruction in the language of the block.',
  },
  'numbers.differ': {
    note: 'These numbers differ between the languages: {list}. Is that right?',
    detail: 'Only in {a}: {onlyA}. Only in {b}: {onlyB}.',
    why: 'Neighbours who read different languages may act at different times.',
    repair: 'Compare the two side by side. A different way of writing the time can be the reason.',
  },
  'ends.differ': {
    note: '{a} ends at {endA}, {b} at {endB}.',
    detail: 'Both seem to be the same warning.',
    why: 'Neighbours who read different languages will act at different times.',
    repair: 'Give both languages the same end time.',
  },
  'slots.differ': {
    note: 'A blank is in one language and not in the other: {kinds}.',
    detail: 'We compared {a} with {b}.',
    why: 'One group of readers will miss something the other group is told.',
    repair: 'Compare the two templates and add the missing blank.',
  },
  'do.one-language': {
    note: 'Only {language} says what to do.',
    detail: 'We found no instruction in the other language.',
    why: 'Whether a person is told how to stay safe depends on the language they read.',
    repair: 'Say the same action in both.',
  },
  'block.empty': {
    note: 'Nothing is written in {language}.',
    detail: 'The block is there, and its headline, description and instruction are empty.',
    why: 'Readers of this language get an empty message.',
    repair: 'Write it, or take the empty block out.',
  },
  'language.single': {
    note: 'One language only.',
    detail: 'Everything in this file is in {language}.',
    why: 'People who do not read it have to find someone who does.',
    repair: 'Nothing to repair if everyone in the area reads it.',
  },
  'chars.forcing': {
    note: '{chars} cuts the room per message from 160 to 70.',
    detail: 'Characters outside the plain phone alphabet: {codes}.',
    why: 'The message becomes longer, slower and dearer to send, and more of it can get lost.',
    repair: 'Swap curly quotes and long dashes for plain ones. Never change the letters of a word.',
  },
  'length.broadcast': {
    note: 'Too long for a cell broadcast.',
    detail: 'It needs {pages} pages and older networks carry 15.',
    why: 'The end of the message will be cut off, and nobody will know what was in it.',
    repair: 'Shorten it. Keep who, where, what to do and until when.',
  },
  'length.messages': {
    note: 'This takes {n} messages.',
    detail: 'They can arrive out of order, or not at all.',
    why: 'On a busy network every extra message is another chance to lose one.',
    repair: 'Shorten it, or make sure the first message makes sense alone.',
  },
  'length.headline': {
    note: 'The headline has {n} characters.',
    detail: 'CAP calls {target} "a useful target limit".',
    why: 'Some screens show the start of the headline and nothing else.',
    repair: 'Move the details to the description.',
  },
} satisfies Record<string, Entry>;

export type Reason = keyof typeof en;

export const notCheckedEn: readonly string[] = [
  'Whether the forecast is right.',
  'Whether the place is right.',
  'Whether the advice suits the danger.',
  'Whether a translation is right.',
  'Whether the message will be delivered.',
  'Whether the sender is entitled to send it.',
  'Whether people will understand it.',
];
