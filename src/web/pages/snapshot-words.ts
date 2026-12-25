/**
 * The words of the snapshot page. They live apart from the page so that a test can hold what it says about naming
 * against the names at the top of its own table.
 */
/** The 18 official Hindi templates with their blanks filled in, in text messages. tests/phone.test.ts counts them again. */
export const OFFICIAL_HINDI = { warnings: 18, today: 97, withTable: 51 };

export const EN = {
  title: 'One night, 1,462 alerts',
  intro:
    'What three samples of public alerts looked like on one winter night, 24 December 2026, when the same 14 checks were run on each of them.',
  whose:
    'This is not a ranking, and a mark is not an error: some of these notices may need no action. The national feed and the countries in the world sample are not named. The US National Weather Service is named because its alerts are in the public domain and anyone can look them up.',
  limits:
    'Fog and avalanche notices dominate one sample. The marks come from the same rules as this site and have not been checked by hand on every alert. What was sent as a text message may differ from what is in the feed.',
  names: {
    'one-national-feed': ['One national feed', '100 alerts'],
    'world-sample': ['A world sample', '391 alerts, 115 country codes, at most 3 from one feed'],
    'us-nws': ['US National Weather Service', '971 alerts'],
  } as Record<string, string[]>,
  found: 'What we found',
  of: (n: number, of: number) => [String(n), `of ${of}`],
  untested: 'not tested',
  other:
    'In 65 more alerts of the world sample, the instruction is empty in a language the checks cannot judge, or it says that nothing needs doing.',
  feet: 'Metres in a field for feet',
  feetText:
    'In the national feed, 28 alerts carry a height, and all 28 give the same number as metres in the words. CAP defines the field in feet. Software that follows the standard reads 2,600 m as 2,600 ft, which is 792 m, and warns people at the wrong height on the mountain.',
  hindi: 'The same Hindi warnings in about half the messages',
  hindiText: (n: typeof OFFICIAL_HINDI) =>
    `This is not from the three samples. The ${n.warnings} official Hindi warning templates of the US Federal Communications Commission, with their blanks filled in, take ${n.today} text messages. With the alphabet table that the text message standard has for Hindi, they would take ${n.withTable}. Whether a network carries it has to be asked and tested first.`,
};

export const HI: typeof EN = {
  title: 'एक रात, 1,462 चेतावनियाँ',
  intro: 'सर्दी की एक रात, 24 दिसंबर 2026 को सार्वजनिक चेतावनियों के तीन नमूने कैसे दिखे, जब सब पर यही 14 जाँचें चलाई गईं।',
  whose:
    'यह कोई रैंकिंग नहीं है, और निशान का मतलब ग़लती नहीं है: हो सकता है कि इनमें से कुछ सूचनाओं में कुछ करने की ज़रूरत ही न हो। राष्ट्रीय फ़ीड का और दुनिया भर के नमूने के देशों का नाम यहाँ नहीं दिया गया है। अमेरिका की मौसम सेवा का नाम इसलिए दिया गया है कि उसकी चेतावनियाँ सार्वजनिक संपत्ति हैं और कोई भी उन्हें देख सकता है।',
  limits:
    'एक नमूने में ज़्यादातर कोहरे और हिमस्खलन की चेतावनियाँ हैं। निशान इसी साइट के नियमों से आए हैं और हर चेतावनी को हाथ से नहीं जाँचा गया। जो संदेश सच में भेजा गया, वह फ़ीड से अलग हो सकता है।',
  names: {
    'one-national-feed': ['एक राष्ट्रीय फ़ीड', '100 चेतावनियाँ'],
    'world-sample': ['दुनिया भर का नमूना', '391 चेतावनियाँ, 115 देश कोड, एक फ़ीड से ज़्यादा से ज़्यादा 3'],
    'us-nws': ['अमेरिका की मौसम सेवा', '971 चेतावनियाँ'],
  },
  found: 'क्या मिला',
  of: (n, of) => [String(n), `/ ${of}`],
  untested: 'जाँचा नहीं',
  other:
    'दुनिया भर के नमूने की 65 और चेतावनियों में या तो निर्देश ऐसी भाषा में ख़ाली है जिसे ये जाँचें नहीं पढ़ सकतीं, या लिखा है कि कुछ करने की ज़रूरत नहीं।',
  feet: 'फ़ुट के खाने में मीटर',
  feetText:
    'राष्ट्रीय फ़ीड की 28 चेतावनियों में ऊँचाई लिखी है, और सभी 28 में वही संख्या शब्दों में मीटर बताई गई है। CAP में यह खाना फ़ुट का है। मानक पर चलने वाला सॉफ़्टवेयर 2,600 मीटर को 2,600 फ़ुट यानी 792 मीटर पढ़ेगा और पहाड़ पर ग़लत ऊँचाई के लोगों को चेतावनी देगा।',
  hindi: 'वही हिन्दी चेतावनियाँ, लगभग आधे संदेशों में',
  hindiText: (n) =>
    `यह आँकड़ा ऊपर की चेतावनियों का नहीं है। अमेरिका के संघीय संचार आयोग (FCC) के ${n.warnings} आधिकारिक हिन्दी चेतावनी-साँचे, ख़ाली जगहें भरने के बाद, ${n.today} संदेश लेते हैं। संदेश के मानक में हिन्दी के लिए जो वर्ण तालिका है, उससे ये ${n.withTable} में आ जाते। नेटवर्क इसे चलाता है या नहीं, यह पहले पूछना और परखना होगा।`,
};
