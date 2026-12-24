import { render } from 'preact';
import data from '../../../data/snapshot.json';
import type { CheckId, Weight } from '../../core/index.ts';
import { useLanguage } from '../i18n.ts';
import { PrinterMarks, Shell } from '../Shell.tsx';
import '../styles/base.css';
import '../styles/pages.css';
import { EN, HI } from './snapshot-words.ts';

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
            <p>{w.whose}</p>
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
