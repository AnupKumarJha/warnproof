/** The words of the rewrite page. What each finding says comes from the library. The Hindi is machine-drafted. */
import type { InterfaceLanguage } from '../../core/index.ts';

const en = {
  title: 'Did the warning survive the rewrite?',
  intro:
    'You shortened or translated an official alert, or an AI did it for you. Put both texts here. Rules compare the level, the hours, the places, the numbers, the advice and the phone numbers, and show you the differences they find. They miss some, and they mark some things that are fine.',
  short: 'A short text has to leave things out. That is a question here, not a fault.',
  official: 'The official alert',
  officialHint: 'CAP XML, or the published words',
  yours: 'What you are about to publish',
  yoursHint: 'Your post, bulletin, message or translation',
  private: 'Both texts stay on this device. Nothing is sent and nothing is kept.',
  file: 'Open a file',
  compare: 'Compare',
  first: 'Put a text in both boxes first.',
  examples: 'Or open an example',
  examplesAbout: 'The alert is real:',
  written: 'The six rewrites were written for this page. Nobody published them.',
  names: {
    kept: ['Everything kept', 'the end is given by another clock'],
    clock: ['The right hour on the wrong clock', '8 a.m. Eastern became 8 a.m. Central'],
    level: [
      'A watch became a warning',
      'an hour, a number and a place changed too, and a phone number was added',
    ],
    vague: ['Short and vague', 'nothing is false, and a lot is gone'],
    spanish: ['In Spanish', 'which word stands for which level'],
    hindi: ['In Hindi', 'one word for every level'],
  } as Record<string, [string, string]>,
  mend: (n: number) => `${n} to mend`,
  ask: (n: number) => `${n} to ask yourself`,
  kept: (n: number) => `${n} kept`,
  nothing: 'We found no fact in the official text that the rules can compare.',
  choose: 'Choose a line to see its words in both texts.',
  change: 'Change the texts',
  readAs: 'Your text is read as',
  other: 'another language',
  inOfficial: 'Official',
  inYours: 'Yours',
  silent: 'It is not there.',
  facts: 'What was compared',
  limitsTitle: 'What this cannot tell you',
  unread: 'The official alert could not be read:',
  spanishTitle: 'Spanish has no agreed words for the levels',
  spanish:
    'The US National Weather Service writes “aviso” for a Warning and “advertencia” for an Advisory. The alert templates of the FCC write “advertencia” for a Warning. So the page says which agency uses your word for what. It counts a word as changed only when neither of the two uses it for the level of the official text.',
  how: 'How well does it work?',
  howAbout:
    'The proof page shows what it noticed and what it missed on official alerts with one planted change, and on rewrites by six AI models.',
  lineTitle: 'Before you ask an AI for Spanish: one line that keeps the level',
  line: 'We asked six AI models to translate 35 US weather alerts into Spanish. In 112 of 210 translations the word no longer told a Warning from an Advisory. With one of these lines in the request it was 1 of 210, and 0 of 210.',
  lineService: 'The words of the US National Weather Service',
  lineSwapped:
    'Warning and Advisory the other way round. The alert templates of the FCC also call a Warning “advertencia”',
  lineCopy: 'Copy the line',
  lineCopied: 'Copied',
  lineChoose:
    'Decide on the words first, and keep to the ones your readers already get. The models follow the list, whatever it says.',
  lineHow: 'What we asked, counted and got wrong',
};
type Words = typeof en;

const hi: Words = {
  title: 'क्या चेतावनी बदलने के बाद भी वही रही?',
  intro:
    'आपने किसी आधिकारिक चेतावनी को छोटा किया या उसका अनुवाद किया, या AI ने किया। दोनों पाठ यहाँ रखें। नियम स्तर, समय, जगहों, संख्याओं, सलाह और फ़ोन नंबरों की तुलना करते हैं और जो अंतर उन्हें मिलते हैं उन्हें दिखाते हैं। कुछ अंतर उनसे छूट जाते हैं, और कुछ ठीक बातों पर भी निशान लग जाता है।',
  short: 'छोटे पाठ में कुछ न कुछ छूटेगा ही। यहाँ वह सवाल है, ग़लती नहीं।',
  official: 'आधिकारिक चेतावनी',
  officialHint: 'CAP XML, या एजेंसी के प्रकाशित शब्द',
  yours: 'जो आप प्रकाशित करने वाले हैं',
  yoursHint: 'आपकी पोस्ट, बुलेटिन, संदेश या अनुवाद',
  private: 'दोनों पाठ इसी उपकरण पर रहते हैं। कुछ भेजा या रखा नहीं जाता।',
  file: 'फ़ाइल खोलें',
  compare: 'तुलना करें',
  first: 'पहले दोनों ख़ानों में पाठ रखें।',
  examples: 'या कोई उदाहरण खोलें',
  examplesAbout: 'चेतावनी असली है:',
  written: 'छहों पाठ इसी पन्ने के लिए लिखे गए हैं। इन्हें किसी ने प्रकाशित नहीं किया।',
  names: {
    kept: ['सब कुछ वही', 'अंत का समय दूसरी घड़ी से लिखा है'],
    clock: ['घंटा सही, घड़ी ग़लत', 'ईस्टर्न के 8 बजे सेंट्रल के 8 बजे हो गए'],
    level: ['Watch की जगह Warning', 'एक घंटा, एक संख्या और एक जगह भी बदली, और एक फ़ोन नंबर जोड़ा गया'],
    vague: ['छोटा और अस्पष्ट', 'कुछ ग़लत नहीं, पर बहुत कुछ छूटा'],
    spanish: ['स्पेनी में', 'कौन सा शब्द किस स्तर के लिए है'],
    hindi: ['हिन्दी में', 'हर स्तर के लिए एक ही शब्द'],
  },
  mend: (n) => `${n} सुधारने हैं`,
  ask: (n) => `${n} ख़ुद से पूछने हैं`,
  kept: (n) => `${n} वही हैं`,
  nothing: 'आधिकारिक पाठ में हमें ऐसी कोई बात नहीं मिली जिसकी नियम तुलना कर सकें।',
  choose: 'किसी पंक्ति को चुनें और दोनों पाठों में उसके शब्द देखें।',
  change: 'पाठ बदलें',
  readAs: 'आपका पाठ इस भाषा में पढ़ा गया',
  other: 'कोई और भाषा',
  inOfficial: 'आधिकारिक',
  inYours: 'आपका',
  silent: 'यहाँ नहीं है।',
  facts: 'किन बातों की तुलना हुई',
  limitsTitle: 'यह क्या नहीं बता सकता',
  unread: 'आधिकारिक चेतावनी पढ़ी नहीं जा सकी:',
  spanishTitle: 'स्पेनी में स्तरों के लिए कोई एक तय शब्द नहीं है',
  spanish:
    'अमेरिका की राष्ट्रीय मौसम सेवा Warning के लिए “aviso” और Advisory के लिए “advertencia” लिखती है। FCC के साँचे Warning के लिए “advertencia” लिखते हैं। इसलिए यह पन्ना बताता है कि कौन सी एजेंसी आपके शब्द को किसके लिए लिखती है। शब्द को बदला हुआ तभी गिना जाता है जब दोनों में से कोई भी उसे आधिकारिक पाठ वाले स्तर के लिए नहीं लिखती।',
  how: 'यह कितना ठीक काम करता है?',
  howAbout:
    'सबूत वाला पन्ना दिखाता है कि आधिकारिक चेतावनियों में एक-एक बदलाव डालने पर, और छह AI मॉडलों के लिखे पाठों पर, इसने क्या पकड़ा और क्या छोड़ा।',
  lineTitle: 'AI से स्पेनी अनुवाद माँगने से पहले: एक पंक्ति जो स्तर बचाती है',
  line: 'हमने छह AI मॉडलों से 35 अमेरिकी मौसम चेतावनियों का स्पेनी अनुवाद माँगा। 210 में से 112 अनुवादों में शब्द से पता नहीं चलता था कि चेतावनी Warning है या Advisory। अनुरोध में इनमें से एक पंक्ति जोड़ने पर ऐसे अनुवाद 210 में 1 और 210 में 0 रह गए।',
  lineService: 'अमेरिकी राष्ट्रीय मौसम सेवा के शब्द',
  lineSwapped: 'Warning और Advisory के शब्द उलटे। FCC के साँचे भी Warning को “advertencia” लिखते हैं',
  lineCopy: 'पंक्ति कॉपी करें',
  lineCopied: 'कॉपी हो गई',
  lineChoose:
    'पहले शब्द तय करें, और वही रखें जो आपके पाठकों को पहले से मिलते हैं। मॉडल सूची को मानते हैं, चाहे उसमें जो भी लिखा हो।',
  lineHow: 'हमने क्या पूछा, कैसे गिना और कहाँ ग़लत निकले',
};

export const WORDS: Record<InterfaceLanguage, Words> = { en, hi };
