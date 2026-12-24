import { render } from 'preact';
import data from '../../../data/snapshot.json';
import type { CheckId, Weight } from '../../core/index.ts';
import { useLanguage } from '../i18n.ts';
import { PrinterMarks, Shell } from '../Shell.tsx';
import '../styles/base.css';
import '../styles/pages.css';

type Sample = (typeof data.samples)[number];
type Row = { en: string; hi: string; count: (s: Sample) => number | null; of?: (s: Sample) => number };

const marked =
  (check: CheckId, ...weights: Weight[]) =>
  (s: Sample): number =>
    weights.reduce((sum, w) => sum + s.marks[check][w], 0);
/** The US service publishes a list without the file structure and shapes, so these were not looked at there. */
const filesOnly =
  (count: (s: Sample) => number | null) =>
  (s: Sample): number | null =>
    s.validStructure === null ? null : count(s);

const ROWS: Row[] = [
  {
    en: 'The file passes the CAP 1.2 schema',
    hi: 'फ़ाइल CAP 1.2 के नियमों पर खरी है',
    count: (s) => s.validStructure,
  },
  {
    en: 'It also keeps the written rules of the standard that a program can check, such as -00:00 for UTC',
    hi: 'वह मानक के उन लिखित नियमों पर भी खरी है जिन्हें प्रोग्राम जाँच सकता है, जैसे UTC के लिए -00:00',
    count: (s) => s.keepsRules,
  },
  {
    en: 'In at least one language, we found nothing that tells a person what to do',
    hi: 'कम से कम एक भाषा में हमें ऐसा कुछ नहीं मिला जो बताए कि करना क्या है',
    count: marked('DO-1', 'mend'),
  },
  {
    en: 'What to do is in the file, but not in the words a phone would show',
    hi: 'क्या करना है, यह फ़ाइल में है पर फ़ोन पर दिखने वाले शब्दों में नहीं',
    count: marked('DO-2', 'ask'),
  },
  {
    en: 'The place is only a number of districts, a general word, or missing',
    hi: 'जगह की जगह सिर्फ़ ज़िलों की गिनती है, कोई आम शब्द है, या कुछ नहीं है',
    count: marked('WHERE-2', 'mend'),
  },
  {
    en: 'A height is given in metres in a field the standard reads as feet',
    hi: 'ऊँचाई मीटर में लिखी है, जबकि मानक उस खाने को फ़ुट मानता है',
    count: filesOnly(marked('WHERE-3', 'mend')),
  },
  {
    en: 'A sentence has a hole in it, or a blank that was never filled in',
    hi: 'वाक्य में कोई शब्द छूटा है, या ख़ाली जगह भरी नहीं गई',
    count: marked('WHERE-1', 'mend'),
  },
  {
    en: 'The file or the words on the phone do not say when it ends',
    hi: 'फ़ाइल या फ़ोन के शब्द नहीं बताते कि यह कब समाप्त होगी',
    count: marked('WHEN-1', 'mend', 'ask'),
  },
  {
    en: 'The hours or the clock time in the words and the end time in the file differ',
    hi: 'शब्दों में लिखे घंटे या समय और फ़ाइल का समाप्ति समय अलग हैं',
    count: marked('WHEN-2', 'ask'),
  },
  {
    en: 'The words on the phone do not say who sent them',
    hi: 'फ़ोन के शब्द नहीं बताते कि भेजने वाला कौन है',
    count: marked('WHO-1', 'ask', 'note'),
  },
  {
    en: 'The language label is wrong',
    hi: 'भाषा का कोड ग़लत है',
    count: marked('LANG-1', 'mend'),
  },
  {
    en: 'It is written in one language only',
    hi: 'यह सिर्फ़ एक भाषा में है',
    count: marked('LANG-3', 'note'),
  },
  {
    en: 'A few characters such as curly quotes cut the room per message from 160 to 70',
    hi: 'घुमावदार उद्धरण जैसे कुछ चिह्नों से हर संदेश में 160 की जगह 70 अक्षर आते हैं',
    count: marked('PHONE-1', 'ask'),
  },
  {
    en: 'The words for a phone fit in one text message. Each language of an alert is counted by itself',
    hi: 'फ़ोन के शब्द एक ही संदेश में आ जाते हैं। चेतावनी की हर भाषा अलग गिनी गई है',
    count: (s) => s.oneMessage,
    of: (s) => s.languageBlocks,
  },
];

const EN = {
  title: 'One night, 1,462 alerts',
  intro:
    'What three samples of public alerts looked like on one winter night, 24 December 2026, when the same 14 checks were run on each of them.',
  limits:
    'This is not a ranking and names nobody. Fog and avalanche notices dominate one sample. The marks come from the same rules as this site and have not been checked by hand on every alert. What was sent as a text message may differ from what is in the feed.',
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
  hindi: 'The same Hindi headlines in about half the messages',
  hindiText: (a: number, b: number, n: number) =>
    `The ${n} Hindi headlines in the national feed fill ${a} text messages. With the alphabet table that the text message standard has for Hindi, they would fill ${b}. Whether a network carries it has to be asked and tested first.`,
};
const HI: typeof EN = {
  title: 'एक रात, 1,462 चेतावनियाँ',
  intro: 'सर्दी की एक रात, 24 दिसंबर 2026 को सार्वजनिक चेतावनियों के तीन नमूने कैसे दिखे, जब सब पर यही 14 जाँचें चलाई गईं।',
  limits:
    'यह कोई रैंकिंग नहीं है और किसी का नाम नहीं लेती। एक नमूने में ज़्यादातर कोहरे और हिमस्खलन की चेतावनियाँ हैं। निशान इसी साइट के नियमों से आए हैं और हर चेतावनी को हाथ से नहीं जाँचा गया। जो संदेश सच में भेजा गया, वह फ़ीड से अलग हो सकता है।',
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
  hindi: 'वही हिन्दी शीर्षक, लगभग आधे संदेशों में',
  hindiText: (a, b, n) =>
    `राष्ट्रीय फ़ीड के ${n} हिन्दी शीर्षक आज ${a} संदेश लेते हैं। संदेश के मानक में हिन्दी के लिए जो वर्ण तालिका है, उससे ये ${b} में आ जाते। नेटवर्क इसे चलाता है या नहीं, यह पहले पूछना और परखना होगा।`,
};

function Snapshot() {
  const [language, t, switchLanguage] = useLanguage();
  const w = language === 'hi' ? HI : EN;
  const hindi = data.samples[0]?.hindi;
  return (
    <Shell page="snapshot" t={t} language={language} onLanguage={switchLanguage}>
      <main class="paper-page">
        <div class="sheet">
          <PrinterMarks />
          <h1 class="hazard long">{w.title}</h1>
          <div class="lede">
            <p>{w.intro}</p>
            <p>{w.limits}</p>
          </div>
          <table class="counts">
            <thead>
              <tr>
                <th scope="col">{w.found}</th>
                {data.samples.map((s) => (
                  <th scope="col" key={s.id}>
                    {w.names[s.id]?.[0]} <span class="soft">{w.names[s.id]?.[1]}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.en}>
                  <th scope="row">{row[language]}</th>
                  {data.samples.map((s) => {
                    const n = row.count(s);
                    const [count, of] = n === null ? [] : w.of(n, row.of?.(s) ?? s.alerts);
                    return (
                      <td key={s.id} data-label={w.names[s.id]?.[0]}>
                        {n === null ? (
                          <span class="soft">{w.untested}</span>
                        ) : (
                          <>
                            <b>{count}</b> <span class="soft">{of}</span>
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <section class="plain">
            <p>{w.other}</p>
            <h2>{w.feet}</h2>
            <p>{w.feetText}</p>
            {hindi && (
              <>
                <h2>{w.hindi}</h2>
                <p>{w.hindiText(hindi.messagesToday, hindi.messagesWithTables, hindi.blocks)}</p>
              </>
            )}
          </section>
        </div>
      </main>
    </Shell>
  );
}
render(<Snapshot />, document.getElementById('app') as HTMLElement);
