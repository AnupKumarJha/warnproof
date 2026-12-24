import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import {
  checkName,
  explain,
  type InterfaceLanguage,
  momentName,
  notChecked,
  ruleFor,
} from '../../core/index.ts';
import { useLanguage, type Words } from '../i18n.ts';
import { PrinterMarks, Shell } from '../Shell.tsx';
import { runExamples, type Shot } from './examples.ts';
import '../styles/base.css';
import '../styles/pages.css';

const EN = {
  title: 'The 14 checks',
  intro:
    'Each check looks for one thing that has gone wrong in real warnings. It marks the words, says why, and shows the rule. The examples below were written for this page and are run through the checks as it opens.',
  weights:
    'A mark is one of three kinds. To mend: a reader cannot act, or the file contradicts itself. A question: a person has to decide. Worth knowing: a fact, nothing more. No message gets a score.',
  written: 'As written',
  mended: 'Mended',
  beside: 'The other language',
  fact: 'This one is a fact, not a fault. There is nothing to mend if everyone in the area reads the language.',
  judge: 'What the checks cannot know',
  judgeAbout:
    'What the danger is, what to do and gaps in a sentence are judged in English and Hindi only. In other languages the sheet says “not judged”.',
  wrong:
    'The check for “what to do” is the only judgement here, and it can be wrong. On 71 sealed US alerts it found the action in 45 of the 46 that had one. The word lists were widened after that test, so a new set is needed to score them afresh. The labels were made by two language models, not by people. The proof page shows it.',
  software: 'Put it in your own software',
  softwareAbout:
    'The checks are a small library with no network, no clock and no page. An authoring tool can call it while someone types and show each note beside the field it is about.',
  fields: {
    phone: 'on the phone',
    area: 'area field',
    expires: 'end time',
    language: 'language label',
    instruction: 'instruction field',
    altitude: 'height field, in feet',
  },
};
const HI: typeof EN = {
  title: '14 जाँचें',
  intro:
    'हर जाँच एक ऐसी कमी ढूँढती है जो असली चेतावनियों में हुई है। वह शब्दों पर निशान लगाती है, कारण बताती है और नियम दिखाती है। नीचे के उदाहरण इसी पन्ने के लिए लिखे गए हैं और पन्ना खुलते ही जाँचे जाते हैं।',
  weights:
    'निशान तीन तरह के हैं। सुधारना है: पढ़ने वाला कुछ कर नहीं सकता, या फ़ाइल अपनी ही बात काटती है। सवाल: फ़ैसला किसी इंसान को करना है। जानने लायक़ बात: सिर्फ़ जानकारी। किसी संदेश को अंक नहीं दिए जाते।',
  written: 'जैसा लिखा है',
  mended: 'सुधारने के बाद',
  beside: 'दूसरी भाषा',
  fact: 'यह जानकारी है, ग़लती नहीं। अगर इलाक़े में सब लोग यह भाषा पढ़ते हैं, तो कुछ सुधारना नहीं है।',
  judge: 'जाँचें क्या नहीं जान सकतीं',
  judgeAbout:
    'ख़तरा क्या है, क्या करना है और वाक्य में ख़ाली जगह, ये सिर्फ़ अंग्रेज़ी और हिन्दी में जाँचे जाते हैं। बाक़ी भाषाओं में लिखा आता है कि जाँच नहीं हुई।',
  wrong:
    '“क्या करना है” वाली जाँच ही यहाँ अकेला अंदाज़ा है, और वह ग़लत हो सकती है। अमेरिका की 71 अलग रखी गई चेतावनियों में जिन 46 में काम की सलाह थी, उनमें से 45 में इसने उसे पाया। उस जाँच के बाद शब्द सूचियाँ बढ़ाई गई हैं, इसलिए उन्हें फिर से नापने के लिए नई चेतावनियाँ चाहिए। ये लेबल दो भाषा मॉडलों ने लगाए थे, लोगों ने नहीं। सबूत वाले पन्ने पर यह दिखता है।',
  software: 'इसे अपने सॉफ़्टवेयर में लगाएँ',
  softwareAbout:
    'ये जाँचें एक छोटी लाइब्रेरी हैं, जिसे न नेटवर्क चाहिए, न घड़ी, न वेब पन्ना। चेतावनी लिखने वाला सॉफ़्टवेयर इसे लिखते समय चला सकता है और हर टिप्पणी उसी खाने के पास दिखा सकता है।',
  fields: {
    phone: 'फ़ोन पर',
    area: 'इलाक़े का खाना',
    expires: 'समाप्ति का समय',
    language: 'भाषा का कोड',
    instruction: 'निर्देश का खाना',
    altitude: 'ऊँचाई का खाना, फ़ुट में',
  },
};

const LIBRARY = `// npm install github:AnupKumarJha/warnproof
import { explain, proofread } from 'warnproof';

const proof = proofread(xml);
for (const mark of proof.marks)
  if (mark.weight === 'mend') showBeside(mark.field, explain(mark, 'hi').note);`;
const COMMAND = `# Python, through the command line
result = subprocess.run(
    ["npx", "github:AnupKumarJha/warnproof", "--json", "-"],
    input=xml, capture_output=True, text=True)`;

/** The marked words with their sign, drawn with borders and underlines because nothing has to be connected here. */
function Signed({ shot }: { shot: Shot }) {
  const { mark, bad, shown } = shot;
  if (!mark || shot.check === 'LANG-3' || shot.check === 'PHONE-2') return <>{bad}</>;
  if (shown === 'area' || shown === 'altitude') return <mark class="wave">{bad}</mark>;
  if (shown === 'instruction' || shot.check === 'LANG-2') return <mark class="line">{bad}</mark>;
  if (shown !== 'phone') return <mark class="ring">{bad}</mark>;
  const caret = (
    <svg class="caret" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 21L12 6L20 21" />
    </svg>
  );
  if (mark.from === mark.to)
    return (
      <>
        {bad} {caret}
      </>
    );
  return (
    <>
      {bad.slice(0, mark.from)}
      <mark class="ring">{bad.slice(mark.from, mark.to)}</mark>
      {bad.slice(mark.to)}
    </>
  );
}

const shots = runExamples();

function Check({
  shot,
  w,
  t,
  language,
}: {
  shot: Shot;
  w: typeof EN;
  t: Words;
  language: InterfaceLanguage;
}) {
  const { check, mark } = shot;
  const said = mark && explain(mark, language);
  const rule = said?.rule ?? ruleFor(check, '');
  const time = (words: string) => (shot.shown === 'expires' ? momentName(words, language) : words);
  const lang = shot.beside ? 'hi' : shot.check === 'LANG-1' ? undefined : 'en';
  return (
    <li id={check} class="check">
      <h2>
        {checkName(check, language)} <span class="soft">{check}</span>
      </h2>
      <div class="pair">
        <div>
          {shot.beside && (
            <p class="example beside">
              <span class="soft">{w.beside}</span>
              <span lang="en">{shot.beside}</span>
            </p>
          )}
          <p class="example">
            <span class="soft">
              {w.written}, {w.fields[shot.shown]}
            </span>
            <span lang={lang}>
              {shot.shown === 'expires' ? <mark class="ring">{time(shot.bad)}</mark> : <Signed shot={shot} />}
            </span>
          </p>
          {said && <p class="pencil">{said.note}</p>}
          {check === 'LANG-3' ? (
            <p>{w.fact}</p>
          ) : (
            <p class="example">
              <span class="soft">{w.mended}</span>
              <span lang={lang}>{time(shot.good)}</span>
            </p>
          )}
        </div>
        <div class="reason">
          {said && (
            <p>
              <b>{t.why}</b> {said.why}
            </p>
          )}
          {rule.url && (
            <p>
              <b>{t.rule}</b> <q lang="en">{rule.text}</q>{' '}
              <a href={rule.url} lang="en">
                {rule.where}
              </a>
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

function Rules() {
  const [language, t, switchLanguage] = useLanguage();
  const w = language === 'hi' ? HI : EN;
  // The list is drawn after the page has opened, so a link to one check has to be followed again.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  return (
    <Shell page="rules" t={t} language={language} onLanguage={switchLanguage}>
      <main class="paper-page">
        <div class="sheet">
          <PrinterMarks />
          <h1 class="hazard">{w.title}</h1>
          <div class="lede">
            <p>{w.intro}</p>
            <p>{w.weights}</p>
          </div>
          <ol class="checks">
            {shots.map((shot) => (
              <Check key={shot.check} shot={shot} w={w} t={t} language={language} />
            ))}
          </ol>
          <section class="plain">
            <h2>{w.judge}</h2>
            <p>{w.judgeAbout}</p>
            <p>{w.wrong}</p>
            <h3>{t.not}</h3>
            <ul>
              {notChecked(language).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <h2>{w.software}</h2>
            <p>{w.softwareAbout}</p>
            {[LIBRARY, COMMAND].map((code) => (
              // biome-ignore lint/a11y/noNoninteractiveTabindex: code that scrolls sideways must be reachable by keyboard
              <pre key={code} tabIndex={0} lang="en">
                {code}
              </pre>
            ))}
          </section>
        </div>
      </main>
    </Shell>
  );
}
render(<Rules />, document.getElementById('app') as HTMLElement);
