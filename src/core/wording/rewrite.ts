/** What the comparison of an alert with its rewrite found, in words. The Hindi is machine-drafted. */
import { type Agency, type Level, SPANISH, writtenFor } from '../rewrite/levels.ts';
import type { Fact, FactKind, FactOutcome } from '../rewrite/types.ts';
import type { InterfaceLanguage } from '../types.ts';
import { momentName } from './names.ts';

type Both = Record<InterfaceLanguage, string>;
const b = (en: string, hi: string): Both => ({ en, hi });

export const FACT_NAMES: Record<FactKind, Both> = {
  level: b('Level', 'स्तर'),
  end: b('Until when', 'कब तक'),
  start: b('From when', 'कब से'),
  time: b('Another time', 'कोई और समय'),
  place: b('Where', 'कहाँ'),
  amount: b('How much', 'कितना'),
  advice: b('What to do', 'क्या करें'),
  contact: b('Phone and web', 'फ़ोन और वेब'),
};

export const OUTCOME_NAMES: Record<FactOutcome, Both> = {
  kept: b('kept', 'वही है'),
  changed: b('changed', 'बदल गया'),
  'less exact': b('less exact', 'कम सटीक'),
  'left out': b('left out', 'छूट गया'),
  'not in the official text': b('not in the official text', 'आधिकारिक संदेश में नहीं'),
};

const SHOWN = b('Official: "{official}". Yours: "{said}".', 'आधिकारिक: "{official}"। आपका: "{said}"।');
const with_ = (en: string, hi: string): Both => b(`${en} ${SHOWN.en}`, `${hi} ${SHOWN.hi}`);

const WORDS: Record<string, Both> = {
  'level.kept': b('Both say {level}.', 'दोनों में {level} लिखा है।'),
  'level.left': b(
    'The official text says {level}. We found no level in yours that is in force.',
    'आधिकारिक संदेश में {level} है। आपके पाठ में हमें लागू चेतावनी का स्तर नहीं मिला।',
  ),
  'level.changed': b(
    'The official text says {level}. Yours says {said}.',
    'आधिकारिक संदेश में {level} है। आपके पाठ में {said} है।',
  ),
  'level.over': b(
    'Yours says the {level} is over. The official text does not.',
    'आपका पाठ कहता है कि {level} समाप्त हो गई। आधिकारिक संदेश ऐसा नहीं कहता।',
  ),
  'level.denied': b(
    'Yours says there is no {level}. The official text says there is one.',
    'आपका पाठ कहता है कि {level} नहीं है। आधिकारिक संदेश कहता है कि है।',
  ),
  'level.over-by': b(
    'Yours says the {level} is over. The official text gives its end as "{end}". Is it later than that now?',
    'आपका पाठ कहता है कि {level} खत्म हो चुकी है। आधिकारिक संदेश में उसका अंत "{end}" है। क्या वह समय बीत चुका है?',
  ),
  'level.denied-too': b(
    'Yours also says that a {level} is not in force. If that is about another place, does the reader see which?',
    'आपका पाठ यह भी कहता है कि {level} लागू नहीं है। अगर यह किसी और जगह की बात है, तो क्या पाठक को पता चलेगा कि कहाँ की?',
  ),
  'level.other': b(
    'Yours also says {said}. The official text does not use that level for this danger.',
    'आपके पाठ में {said} भी है। आधिकारिक संदेश इस ख़तरे के लिए यह स्तर नहीं लिखता।',
  ),
  'level.none': b(
    'Yours says {said}. We found no level in the official text.',
    'आपके पाठ में {said} है। आधिकारिक संदेश में हमें कोई स्तर नहीं मिला।',
  ),
  'level.general': b(
    'The official text says {level}. In Hindi "{word}" can stand for any level.',
    'आधिकारिक संदेश में {level} है। हिन्दी में "{word}" किसी भी स्तर के लिए लिखा जाता है।',
  ),
  'level.alert': b(
    'The official text says {level}. Yours only says "alert".',
    'आधिकारिक संदेश में {level} है। आपके पाठ में सिर्फ़ "alert" है।',
  ),
  'level.spanish': b(
    'The official text says {level}. Yours says "{word}". {uses}',
    'आधिकारिक संदेश में {level} है। आपके पाठ में "{word}" है। {uses}',
  ),
  'level.spanish-divided': b(
    'The official text says {level}. Yours says "{word}", a word that agencies use for different levels. {uses}',
    'आधिकारिक संदेश में {level} है। आपके पाठ में "{word}" है, जिसे अलग-अलग एजेंसियाँ अलग स्तर के लिए लिखती हैं। {uses}',
  ),
  'level.spanish-other': b(
    'The official text says {level}. Yours says "{word}". {uses} {instead}',
    'आधिकारिक संदेश में {level} है। आपके पाठ में "{word}" है। {uses} {instead}',
  ),
  'level.spanish-alerta': b(
    'The official text says {level}. Yours says "alerta", which names no level. {uses} {instead}',
    'आधिकारिक संदेश में {level} है। आपके पाठ में "alerta" है, जो कोई स्तर नहीं बताता। {uses} {instead}',
  ),
  'level.own': b(
    'The official text says {level}. Yours says "{word}", the word on your list for it.',
    'आधिकारिक संदेश में {level} है। आपके पाठ में "{word}" है, जो आपकी सूची में इसी का शब्द है।',
  ),
  'level.own-other': b(
    'The official text says {level}, and your list has "{own}" for that. Yours says "{word}", which your list has for {said}.',
    'आधिकारिक संदेश में {level} है, जिसके लिए आपकी सूची में "{own}" है। आपके पाठ में "{word}" है, जो सूची में {said} का शब्द है।',
  ),
  'level.own-none': b(
    'The official text says {level}, and your list has "{own}" for that. Yours says "{word}", which is not on your list.',
    'आधिकारिक संदेश में {level} है, जिसके लिए आपकी सूची में "{own}" है। आपके पाठ में "{word}" है, जो सूची में नहीं है।',
  ),
  'level.own-too': b(
    'Yours also says "{word}", which your list has for {said}. The official text gives no {said} for this danger.',
    'आपके पाठ में "{word}" भी है, जो आपकी सूची में {said} का शब्द है। आधिकारिक संदेश में इस ख़तरे के लिए {said} नहीं है।',
  ),
  'end.kept': with_('The same end.', 'अंत का समय वही है।'),
  'start.kept': with_('The same start.', 'शुरू का समय वही है।'),
  'end.digits': b(
    'The clock time is there: "{said}". Its day and zone were not compared.',
    'घड़ी का समय मौजूद है: "{said}"। दिन और समय-क्षेत्र की तुलना नहीं हुई।',
  ),
  wider: with_('Yours fits, but is less exact.', 'आपका समय मेल खाता है, पर कम सटीक है।'),
  finer: with_(
    'Yours is more exact than the words of the official text.',
    'आपका समय आधिकारिक शब्दों से ज़्यादा सटीक है।',
  ),
  dayless: with_(
    'The same clock time, but yours does not name the day.',
    'घड़ी का समय वही है, पर आपके पाठ में दिन नहीं है।',
  ),
  zone: with_('The same clock time in another time zone.', 'घड़ी का समय वही है, पर समय-क्षेत्र दूसरा है।'),
  day: with_('The same clock time on another day.', 'घड़ी का समय वही है, पर दिन दूसरा है।'),
  'end.clock': with_('Another end.', 'अंत का समय अलग है।'),
  'start.clock': with_('Another start.', 'शुरू का समय अलग है।'),
  'end.left': b(
    'The official text gives an end: "{official}". We found none in yours.',
    'आधिकारिक संदेश में अंत का समय है: "{official}"। आपके पाठ में हमें नहीं मिला।',
  ),
  'start.left': b(
    'When it was sent, it had not started yet: "{official}". We found no start in yours.',
    'भेजे जाने के समय यह शुरू नहीं हुआ था: "{official}"। आपके पाठ में हमें शुरू का समय नहीं मिला।',
  ),
  'end.also': b(
    'Yours also gives "{said}" as an end. The official text does not. It may be the end of something else.',
    'आपके पाठ में "{said}" भी अंत का समय है। आधिकारिक संदेश में ऐसा नहीं है। हो सकता है यह किसी और बात का अंत हो।',
  ),
  'end.message': b(
    '"{said}" is when the official message runs out. The event lasts until "{official}".',
    '"{said}" पर आधिकारिक संदेश की अवधि पूरी होती है। घटना "{official}" तक है।',
  ),
  other: b(
    'Yours gives "{said}", which the official text gives for something else. For this alert it says "{official}".',
    'आपके पाठ में "{said}" है, जो आधिकारिक संदेश में किसी और बात के लिए है। इस चेतावनी के लिए वहाँ "{official}" है।',
  ),
  'end.open': with_('The official text gives an end.', 'आधिकारिक संदेश में अंत का समय है।'),
  'end.notice': with_('The official text gives no end.', 'आधिकारिक संदेश में अंत का समय नहीं है।'),
  'time.new': b(
    'The official text does not give this time: "{said}".',
    'आधिकारिक संदेश में यह समय नहीं है: "{said}"।',
  ),
  'time.finer': b(
    'More exact than anything in the official text: "{said}".',
    'आधिकारिक संदेश में इतना सटीक समय नहीं है: "{said}"।',
  ),
  'place.kept': b('Yours names every place.', 'आपके पाठ में सभी जगहों के नाम हैं।'),
  'place.some': b(
    'Yours names {named} of {of} places. Not named: {missing}.',
    'आपके पाठ में {of} में से {named} जगहों के नाम हैं। ये नहीं हैं: {missing}।',
  ),
  'place.none': b(
    'Yours names no place from the list in the official text ({of}).',
    'आधिकारिक सूची ({of}) की कोई जगह आपके पाठ में नहीं है।',
  ),
  'place.mentioned': b(
    'Yours names {also}, which the official text mentions, but no place from its list of areas ({of}).',
    'आपके पाठ में {also} है, जिसका ज़िक्र आधिकारिक संदेश में है, पर उसकी इलाक़ों की सूची ({of}) की कोई जगह नहीं।',
  ),
  'place.new': b('The official text does not name "{said}".', 'आधिकारिक संदेश में "{said}" का नाम नहीं है।'),
  'amount.kept': b('The same amount: "{said}".', 'मात्रा वही है: "{said}"।'),
  'amount.converted': b(
    'The same amount in another unit: "{official}" is "{said}".',
    'वही मात्रा दूसरी इकाई में: "{official}" यानी "{said}"।',
  ),
  'amount.rounded': b(
    'The same amount in another unit, rounded: "{official}" became "{said}".',
    'वही मात्रा दूसरी इकाई में, पूर्णांक करके: "{official}" की जगह "{said}"।',
  ),
  'amount.rough': b(
    'Close, but rounded by more than 5 per cent: "{official}" became "{said}".',
    'पास की मात्रा, पर 5 प्रतिशत से ज़्यादा का फ़र्क़: "{official}" की जगह "{said}"।',
  ),
  'amount.difference': b(
    '"{said}" is what lies between two official amounts: "{official}" and "{other}".',
    '"{said}" दो आधिकारिक मात्राओं का अंतर है: "{official}" और "{other}"।',
  ),
  'amount.against': b(
    'The official text does not give this distance, and we could not work it out from its amounts: "{said}".',
    'आधिकारिक संदेश में यह अंतर नहीं है, और उसकी मात्राओं से हम इसे निकाल नहीं सके: "{said}"।',
  ),
  'amount.changed': with_('Another amount.', 'मात्रा अलग है।'),
  'amount.unit': with_(
    'The same number with another unit, which makes it another amount.',
    'संख्या वही है पर इकाई दूसरी, इसलिए मात्रा अलग है।',
  ),
  'amount.which': b(
    'Yours says "{said}", which is about "{official}". The official text also has "{other}", the same number in another unit. Which one do you mean?',
    'आपके पाठ में "{said}" है, जो लगभग "{official}" है। आधिकारिक संदेश में "{other}" भी है: वही संख्या, पर दूसरी इकाई। आपका मतलब किससे है?',
  ),
  'amount.new': b(
    'The official text does not give this number: "{said}".',
    'आधिकारिक संदेश में यह संख्या नहीं है: "{said}"।',
  ),
  'amount.duration': b(
    'The official text does not give this length of time, and it does not fit the start and the end: "{said}".',
    'आधिकारिक संदेश में यह अवधि नहीं है, और यह शुरू और अंत के समय से भी मेल नहीं खाती: "{said}"।',
  ),
  'amount.some': b(
    '{missing} of {of} amounts are not in yours.',
    '{of} में से {missing} मात्राएँ आपके पाठ में नहीं हैं।',
  ),
  'amount.none': b(
    'The official text gives amounts ({of}). Yours gives none.',
    'आधिकारिक संदेश में मात्राएँ ({of}) हैं। आपके पाठ में एक भी नहीं है।',
  ),
  'advice.kept': b(
    'Both tell people what to do. Whether it is the same advice was not compared.',
    'दोनों बताते हैं कि क्या करना है। सलाह वही है या नहीं, इसकी तुलना नहीं हुई।',
  ),
  'advice.general': b(
    'The official text says what to do. Yours only says something general.',
    'आधिकारिक संदेश बताता है कि क्या करना है। आपका पाठ सिर्फ़ सामान्य बात कहता है।',
  ),
  'advice.left': b(
    'The official text says what to do. We found no action in yours.',
    'आधिकारिक संदेश बताता है कि क्या करना है। आपके पाठ में हमें करने लायक कोई बात नहीं मिली।',
  ),
  'advice.new': b(
    'Yours tells people what to do. We found no advice in the official text.',
    'आपका पाठ बताता है कि क्या करना है। आधिकारिक संदेश में हमें कोई सलाह नहीं मिली।',
  ),
  'contact.kept': b('The same: "{said}".', 'वही है: "{said}"।'),
  'contact.wider': b('The same website, another page.', 'वेबसाइट वही है, पन्ना दूसरा है।'),
  'contact.changed': with_('Another number.', 'नंबर अलग है।'),
  'contact.left': b(
    'The official text gives {official}. Yours does not.',
    'आधिकारिक संदेश में {official} है। आपके पाठ में नहीं है।',
  ),
  'contact.new-link': b(
    'The official text does not give this address: "{said}".',
    'आधिकारिक संदेश में यह पता नहीं है: "{said}"।',
  ),
  'contact.new-phone': b(
    'The official text does not give this number: "{said}".',
    'आधिकारिक संदेश में यह नंबर नहीं है: "{said}"।',
  ),
};

const AGENCIES: Record<Agency, Both> = {
  NWS: b('the US National Weather Service', 'अमेरिका की राष्ट्रीय मौसम सेवा'),
  FCC: b('the FCC, in its alert templates,', 'FCC अपने साँचों में'),
};
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "The US National Weather Service uses it for a Watch." */
function usesOf(word: string, language: InterfaceLanguage): string {
  const uses = SPANISH[word]?.uses ?? [];
  return (Object.keys(AGENCIES) as Agency[])
    .flatMap((agency) => {
      const mine = uses.filter(([a]) => a === agency);
      if (!mine.length) return [];
      const and = language === 'hi' ? ' और ' : ' and ';
      const levels = mine
        .filter(([, , only]) => !only)
        .map(([, level]) => level)
        .join(and);
      const special = mine
        .flatMap(([, level, only]) => (only ?? []).map((name) => `${name} ${level}`))
        .join(and);
      const name = AGENCIES[agency][language];
      return language === 'hi'
        ? `${name} इसे ${levels} के लिए लिखती है${special ? `, और Warning में सिर्फ़ ${special} के लिए` : ''}।`
        : `${capital(name)} uses it for ${levels}${special ? `, and of the Warnings only for ${special}` : ''}.`;
    })
    .join(' ');
}

/** "For a Warning it writes aviso": the word each agency has for the level of the official text. */
function insteadOf(level: string, hazard: string, language: InterfaceLanguage): string {
  return writtenFor(level as Level, hazard.split(' '))
    .map(({ word, agency }) =>
      language === 'hi'
        ? `${level} के लिए ${AGENCIES[agency].hi} "${word}" लिखती है।`
        : `For ${level}, ${AGENCIES[agency].en} writes "${word}".`,
    )
    .join(' ');
}

/** One or two sentences on a finding. They never say that a rewrite is right. */
export function explainFact(fact: Fact, language: InterfaceLanguage = 'en'): string {
  const { reason, values } = fact;
  const entry = WORDS[reason] ?? WORDS[reason.split('.')[1] ?? ''];
  const flat = (value: string | number | undefined) =>
    momentName(
      String(value ?? '')
        .replace(/\s+/g, ' ')
        .trim(),
      language,
    ).replace(/[.,]$/, '');
  return (entry?.[language] ?? '')
    .replace('{uses}', usesOf(String(values.word ?? ''), language))
    .replace('{instead}', insteadOf(String(values.level ?? ''), String(values.hazard ?? ''), language))
    .replace(/\{(\w+)\}/g, (_, name: string) => flat(values[name]))
    .replace(/…([.।])/, '…')
    .replace(/\s+/g, ' ')
    .trim();
}

/** What stands beside every comparison, on the page and on the command line. */
export const REWRITE_NOTES: Record<
  InterfaceLanguage,
  {
    short: string;
    limits: string;
    digits: (name: string) => string;
    notJudged: (names: string) => string;
    /** For passages an AI model wrote to the editor and not to readers. */
    aside: (n: number) => string;
  }
> = {
  en: {
    short: 'A short rewrite has to leave things out. "Left out" is a question: may it go?',
    limits:
      'The rules miss some changes, and they mark some things that are fine. They compared words and numbers. They cannot tell whether the rewrite reads well, whether a translation is faithful, or whether the official alert is right.',
    digits: (name) =>
      `${name.startsWith('"') ? 'We do not know this language' : `We cannot judge ${name}`}. Only digits, clock times, phone numbers and web addresses were compared.`,
    notJudged: (names) => `Not compared in this language: ${names}.`,
    aside: (n) =>
      `${n === 1 ? 'One passage reads' : `${n} passages read`} like a note from an AI model to you, not like text for readers. We did not compare ${n === 1 ? 'it' : 'them'}. Take ${n === 1 ? 'it' : 'them'} out before you publish.`,
  },
  hi: {
    short: 'छोटा करने पर कुछ न कुछ छूटेगा ही। "छूट गया" एक सवाल है: क्या यह छूट सकता है?',
    limits:
      'नियमों से कुछ बदलाव छूट जाते हैं, और कुछ ठीक बातों पर भी निशान लग जाता है। उन्होंने शब्दों और संख्याओं की तुलना की। वे नहीं बता सकते कि पाठ पढ़ने में ठीक है या नहीं, अनुवाद मूल जैसा है या नहीं, या आधिकारिक चेतावनी सही है या नहीं।',
    digits: (name) =>
      `${name.startsWith('"') ? 'यह भाषा हमें नहीं आती' : `हम ${name} नहीं परख सकते`}। सिर्फ़ अंकों, घड़ी के समय, फ़ोन नंबरों और वेब पतों की तुलना हुई।`,
    notJudged: (names) => `इस भाषा में इनकी तुलना नहीं हुई: ${names}।`,
    aside: (n) =>
      `${n === 1 ? 'एक हिस्सा' : `${n} हिस्से`} पाठकों के लिए नहीं, आपके लिए लिखा AI का नोट लगता है। हमने उसकी तुलना नहीं की। प्रकाशित करने से पहले उसे हटा दें।`,
  },
};
