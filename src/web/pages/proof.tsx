import { render } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { groups } from '../../proof/checks.ts';
import {
  type Basis,
  basisOf,
  type Check,
  type Result,
  runCheck,
  summarise,
  totals,
} from '../../proof/harness.ts';
import { useLanguage } from '../i18n.ts';
import { PrinterMarks, Shell } from '../Shell.tsx';
import '../styles/base.css';
import '../styles/pages.css';

const EN = {
  title: 'Proof',
  intro: (b: Basis) =>
    `${b.published} of the ${b.total} lines below compare this tool with a value from somebody else’s publication: printed in it, or counted from it in the way the line says. ${b.own} use our own labels, sentences or reading, and say so beside the expected value. ${b.stored} of those show answers stored from an earlier version of the word lists, so your browser does not work them out again. Press the button and your own browser runs the tool and compares. Nothing you do here is kept or sent.`,
  own: { labels: 'our own labels', sentences: 'our own sentences', reading: 'our own reading' },
  stored: 'stored answers',
  run: (n: number) => `Run all ${n} checks`,
  again: 'Run them again',
  running: 'Running',
  ready: (n: number) => `${n} checks, none run yet`,
  total: (match: number, differs: number) => `${match} match, ${differs} differ`,
  failed: (n: number) => `, ${n} failed`,
  why: 'Lines that differ are ringed, and the reason is written beside them. We did not change the expected value to hide them.',
  expected: 'Expected',
  ours: 'Ours',
  source: 'Source',
  waiting: 'not run',
  match: 'match',
  differs: 'differs',
  fail: 'failed',
  within: 'allowed difference',
  english: '',
  thin: 'Where the evidence is thin',
  thinText: [
    'The check for “what to do” is measured against labels made by two language models. No emergency manager and no member of the public has labelled anything.',
    'We give no figure for finding actions in Hindi in real alerts. What you can check here are 18 official templates and 22 sentences of our own.',
    'Nobody has tested whether any of these marks helps a reader.',
    'The alphabet tables are proven as arithmetic, not as something a network will carry.',
  ],
  yes: 'yes',
  no: 'no',
};
const HI: typeof EN = {
  title: 'सबूत',
  intro: (b) =>
    `नीचे की ${b.total} पंक्तियों में से ${b.published} इस औज़ार को किसी और के छपे स्रोत के मान से मिलाती हैं: मान या तो उसमें छपा है, या उससे उस तरीक़े से गिना गया है जो पंक्ति में लिखा है। ${b.own} पंक्तियाँ हमारे अपने लेबल, वाक्यों या हमारी अपनी पढ़त पर टिकी हैं, और उन पर यही लिखा है। इनमें से ${b.stored} में शब्द-सूचियों के पुराने रूप के सहेजे हुए जवाब हैं, जिन्हें आपका ब्राउज़र दोबारा नहीं निकालता। बटन दबाइए, आपका अपना ब्राउज़र औज़ार चलाकर मिलाएगा। आप यहाँ जो करते हैं, वह न रखा जाता है, न कहीं भेजा जाता है।`,
  own: { labels: 'हमारे अपने लेबल', sentences: 'हमारे अपने वाक्य', reading: 'हमारी अपनी पढ़त' },
  stored: 'सहेजे हुए जवाब',
  run: (n) => `सभी ${n} जाँचें चलाएँ`,
  again: 'फिर से चलाएँ',
  running: 'चल रही हैं',
  ready: (n) => `${n} जाँचें, अभी कोई नहीं चली`,
  total: (match, differs) => `${match} मेल खाईं, ${differs} अलग हैं`,
  failed: (n) => `, ${n} विफल`,
  why: 'जो पंक्तियाँ अलग हैं उन पर घेरा है, और कारण पास में लिखा है। उन्हें छिपाने के लिए हमने अपेक्षित मान नहीं बदला।',
  expected: 'अपेक्षित',
  ours: 'हमारा',
  source: 'स्रोत',
  waiting: 'नहीं चली',
  match: 'मेल',
  differs: 'अलग',
  fail: 'विफल',
  within: 'मान्य अंतर',
  english: 'दावे अभी सिर्फ़ अंग्रेज़ी में हैं।',
  thin: 'जहाँ सबूत कमज़ोर है',
  thinText: [
    '“क्या करना है” वाली जाँच को दो भाषा मॉडलों के लगाए लेबल से परखा गया है। किसी आपदा अधिकारी या आम आदमी ने कोई लेबल नहीं लगाया।',
    'असली चेतावनियों में हिन्दी की काम की सलाह कितनी बार पहचानी जाती है, इसका कोई आँकड़ा हम नहीं देते। यहाँ 18 सरकारी नमूने और हमारे अपने 22 वाक्य जाँचे जा सकते हैं।',
    'किसी ने यह नहीं परखा कि इन निशानों से पढ़ने वाले को मदद मिलती है या नहीं।',
    'वर्ण तालिकाएँ हिसाब के तौर पर सही साबित हैं, इस तौर पर नहीं कि नेटवर्क उन्हें पहुँचाएगा।',
  ],
  yes: 'हाँ',
  no: 'नहीं',
};

const all = groups.flatMap((g) => g.checks);
const basis = basisOf(groups);
const PACE = 45;

function Value({
  value,
  unit,
  w,
}: {
  value: Check['expected'] | undefined;
  unit?: string | undefined;
  w: typeof EN;
}) {
  if (value === undefined) return <>?</>;
  const shown = typeof value === 'boolean' ? (value ? w.yes : w.no) : String(value);
  return (
    <span lang="en">
      {shown}
      {unit ? ` ${unit}` : ''}
    </span>
  );
}

function Proof() {
  const [language, t, switchLanguage] = useLanguage();
  const w = language === 'hi' ? HI : EN;
  const [results, setResults] = useState<ReadonlyMap<string, Result>>(new Map());
  const [running, setRunning] = useState(false);
  const [now, setNow] = useState<Check>();
  const busy = useRef(false);

  const run = async () => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    const done = new Map<string, Result>();
    setResults(new Map());
    delete document.documentElement.dataset.proof;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const check of all) {
      setNow(check);
      done.set(check.id, await runCheck(check));
      setResults(new Map(done));
      // Slow enough to see each one land. The checks themselves take far less.
      await new Promise((next) => setTimeout(next, calm ? 0 : PACE));
    }
    document.documentElement.dataset.proof = JSON.stringify(totals([...done.values()]));
    setNow(undefined);
    setRunning(false);
    busy.current = false;
  };

  const sum = summarise([...results.values()]);
  const bad = sum.fail + sum.error;
  const finished = !running && results.size > 0;
  return (
    <Shell page="proof" t={t} language={language} onLanguage={switchLanguage}>
      <main class="paper-page">
        <div class="sheet">
          <PrinterMarks />
          <h1 class="hazard">{w.title}</h1>
          <div class="lede">
            <p>{w.intro(basis)}</p>
            {w.english && <p>{w.english}</p>}
          </div>
          <div class="tally">
            <div class="buttons">
              <button type="button" class="main" onClick={run} aria-disabled={running}>
                {running ? w.running : finished ? w.again : w.run(all.length)}
              </button>
              <p class="total" role={finished ? 'status' : undefined}>
                {results.size ? w.total(sum.match, sum.differs) : w.ready(all.length)}
                {bad > 0 && w.failed(bad)}
              </p>
            </div>
            <ol class="forme" aria-hidden="true">
              {all.map((c) => (
                <li key={c.id} class={results.get(c.id)?.verdict ?? ''} />
              ))}
            </ol>
            <p class="now" lang="en">
              {now?.claim ?? ' '}
            </p>
          </div>
          <p class="lede">{w.why}</p>
          {groups.map((g) => (
            <section key={g.id} class="group" lang="en">
              <h2>{g.title}</h2>
              <p>{g.about}</p>
              <table class="claims">
                <thead lang={language}>
                  <tr>
                    <td />
                    <th scope="col">{w.expected}</th>
                    <th scope="col">{w.ours}</th>
                    <th scope="col">{w.source}</th>
                  </tr>
                </thead>
                <tbody>
                  {g.checks.map((c) => {
                    const r = results.get(c.id);
                    const words = !r
                      ? w.waiting
                      : r.verdict === 'match'
                        ? w.match
                        : r.verdict === 'differs'
                          ? w.differs
                          : w.fail;
                    return (
                      <tr key={c.id} id={c.id} class={r?.verdict ?? 'waiting'}>
                        <th scope="row">
                          {c.claim}
                          {r && r.verdict !== 'match' && (
                            <span class="pencil">{r.error ?? c.knownDifference ?? w.fail}</span>
                          )}
                          {c.tolerance ? (
                            <small>
                              <span lang={language}>{w.within}</span> {c.tolerance}: {c.toleranceReason}
                            </small>
                          ) : null}
                        </th>
                        <td data-label={w.expected}>
                          <Value value={c.expected} unit={c.unit} w={w} />
                          {c.source.own && (
                            <small class="ours" lang={language}>
                              {w.own[c.source.own]}
                              {c.stored ? `, ${w.stored}` : ''}
                            </small>
                          )}
                        </td>
                        <td data-label={w.ours}>
                          {r ? (
                            <b>
                              <Value value={r.actual} unit={c.unit} w={w} />
                            </b>
                          ) : null}{' '}
                          <small lang={language}>{words}</small>
                        </td>
                        <td data-label={w.source}>
                          <a href={c.source.url}>{c.source.title}</a> <small>{c.source.where}</small>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          ))}
          <section class="plain">
            <h2>{w.thin}</h2>
            <ul>
              {w.thinText.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </Shell>
  );
}
render(<Proof />, document.getElementById('app') as HTMLElement);
