/** Did the warning survive the rewrite? Two texts side by side, and what became of each fact. */
import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import examples from '../../../data/rewrite/examples.json';
import {
  checkAlertNames,
  compareRewrite,
  explainFact,
  explainName,
  FACT_NAMES,
  type Fact,
  type InterfaceLanguage,
  languageName,
  NAMES_NOTES,
  OUTCOME_NAMES,
  REWRITE_NOTES,
  type RewriteReport,
  type Span,
} from '../../core/index.ts';
import { useLanguage, type Words } from '../i18n.ts';
import { PrinterMarks, Shell } from '../Shell.tsx';
import '../styles/base.css';
import '../styles/pages.css';
import '../styles/rewrite.css';
import { pieces, type Side } from './pieces.ts';
import { WORDS } from './rewrite-words.ts';

type W = (typeof WORDS)['en'];

const LANGUAGES = ['en', 'es', 'hi', 'fr', 'ht', 'pt', 'de', 'it', 'ru', 'vi', 'tl', 'ko', 'zh', 'ar'];
/** The hardest mark wins where the words of two facts overlap. */
const RANK = ['kept', 'ask', 'mend'] as const;
const weightOf = (fact: Fact): (typeof RANK)[number] => fact.weight ?? 'kept';

interface MarkedProps {
  report: RewriteReport;
  side: Side;
  open: number | undefined;
  name: string;
}
function Marked({ report, side, open, name }: MarkedProps) {
  const { text, language } = report[side];
  const parts = useMemo(() => pieces(text, report.facts, side), [report, side]);
  return (
    <section
      class="words"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a long text scrolls inside its box, and the keyboard has to get there.
      tabIndex={0}
      aria-label={name}
      lang={language === 'und' ? undefined : language}
      dir="auto"
    >
      {parts.map(({ from, words, of }) => {
        if (!of.length) return words;
        const weight = RANK[Math.max(...of.map((n) => RANK.indexOf(weightOf(report.facts[n] as Fact))))];
        return (
          <mark key={from} class={weight} data-open={open !== undefined && of.includes(open)}>
            {words}
          </mark>
        );
      })}
    </section>
  );
}

const flat = (text: string) => text.replace(/\s+/g, ' ');
/** The words of a fact with a little of the sentence around them. */
function Quote({ text, spans, language }: { text: string; spans: readonly Span[]; language: string }) {
  const shown = spans.slice(0, 3);
  return (
    <span class="quotes" lang={language === 'und' ? undefined : language} dir="auto">
      {shown.map((s) => {
        const before = flat(text.slice(Math.max(0, s.from - 34), s.from)).replace(/^\S*\s/, '');
        const after = flat(text.slice(s.to, s.to + 26)).replace(/\s\S*$/, '');
        return (
          <span key={s.from}>
            {s.from > 0 && '… '}
            {before}
            <mark data-open="true">{flat(s.text)}</mark>
            {after}
            {s.to < text.length && ' …'}
          </span>
        );
      })}
    </span>
  );
}

/** Where the example comes from: agency, date and the public archive that holds it. */
function Source({ w }: { w: W }) {
  const { event, agency, url } = examples.official;
  return (
    <p>
      {w.examplesAbout}{' '}
      <span lang="en">
        {event}, {agency}, 23 December 2026
      </span>{' '}
      (
      <a href={url} lang="en">
        Iowa Environmental Mesonet
      </a>
      ). {w.written}
    </p>
  );
}

interface ResultProps {
  example: boolean;
  report: RewriteReport;
  w: W;
  language: InterfaceLanguage;
  asked: string;
  onLanguage: (tag: string) => void;
  onChange: () => void;
}

function Result({ example, report, w, language, asked, onLanguage, onChange }: ResultProps) {
  const { facts, official, rewrite } = report;
  const notes = REWRITE_NOTES[language];
  const [open, setOpen] = useState<number>();
  const texts = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(undefined), [report]);

  // Beside the list, each text scrolls to the chosen words. The page itself stays where the reader is.
  useEffect(() => {
    if (open === undefined) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const box of texts.current?.querySelectorAll<HTMLElement>('.words') ?? []) {
      const mark = box.querySelector<HTMLElement>('[data-open="true"]');
      if (!mark || box.scrollHeight <= box.clientHeight) continue;
      const top = mark.offsetTop - box.offsetTop - box.clientHeight / 3;
      box.scrollTo({ top, behavior: calm ? 'auto' : 'smooth' });
    }
  }, [open]);

  const count = (weight: string) => facts.filter((f) => weightOf(f) === weight).length;
  const tag = rewrite.language;
  const choices = LANGUAGES.includes(tag) || tag === 'und' ? LANGUAGES : [...LANGUAGES, tag];
  return (
    <>
      <h1 class="tallies" tabIndex={-1}>
        {facts.length === 0 ? (
          w.nothing
        ) : (
          <>
            <b class={count('mend') ? 'some' : ''}>{w.mend(count('mend'))}</b>{' '}
            <span>{w.ask(count('ask'))}</span> <span>{w.kept(count('kept'))}</span>
          </>
        )}
      </h1>
      <div class="lede">
        {report.reach === 'digits' && <p class="pencil">{notes.digits(languageName(tag, language))}</p>}
        <p>
          {notes.short} {facts.length > 0 && w.choose}
        </p>
      </div>
      <div class="buttons after">
        <button type="button" onClick={onChange}>
          {w.change}
        </button>
        <label class="readas">
          {w.readAs}{' '}
          <select value={asked || tag} onChange={(e) => onLanguage(e.currentTarget.value)}>
            {choices.map((l) => (
              <option value={l} key={l}>
                {languageName(l, language)}
              </option>
            ))}
            <option value="und">{w.other}</option>
          </select>
        </label>
      </div>
      <div class="result">
        <ol class="facts" aria-label={w.facts}>
          {facts.map((fact, k) => (
            <li
              key={`${fact.reason}${fact.rewrite[0]?.from}${fact.official[0]?.from}`}
              class={weightOf(fact)}
            >
              <button
                type="button"
                class="fact"
                aria-expanded={open === k}
                onClick={() => setOpen(open === k ? undefined : k)}
              >
                <span class="kind">{FACT_NAMES[fact.kind][language]}</span>
                <span class="outcome">{OUTCOME_NAMES[fact.outcome][language]}</span>
                <span class="says">{explainFact(fact, language)}</span>
              </button>
              {open === k && (
                <dl class="both">
                  {(
                    [
                      ['official', w.inOfficial, official],
                      ['rewrite', w.inYours, rewrite],
                    ] as const
                  ).map(([side, name, { text, language: lang }]) => (
                    <div key={side}>
                      <dt>{name}</dt>
                      <dd>
                        {fact[side].length ? (
                          <Quote text={text} spans={fact[side]} language={lang} />
                        ) : (
                          <span class="soft">{w.silent}</span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          ))}
        </ol>
        <div class="texts" ref={texts}>
          <section>
            <h2>{w.yours}</h2>
            <Marked report={report} side="rewrite" open={open} name={w.yours} />
          </section>
          <section>
            <h2>{w.official}</h2>
            <Marked report={report} side="official" open={open} name={w.official} />
          </section>
          {example && (
            <div class="caption">
              <Source w={w} />
            </div>
          )}
        </div>
      </div>
      {rewrite.notes.length > 0 && (
        <div class="aside">
          <p>{notes.aside(rewrite.notes.length)}</p>
          <ul lang={tag === 'und' ? undefined : tag}>
            {rewrite.notes.slice(0, 6).map((n) => (
              <li key={n.from}>{flat(n.text)}</li>
            ))}
          </ul>
        </div>
      )}
      {report.reach === 'full' && report.notJudged.length > 0 && (
        <p class="unjudged">
          {notes.notJudged(report.notJudged.map((k) => FACT_NAMES[k][language]).join(', '))}
        </p>
      )}
    </>
  );
}

const STUDY = 'https://github.com/AnupKumarJha/warnproof/blob/main/study/word-list/REPORT.md';
const askWith = (warning: string, advisory: string) =>
  `Always use these words for the level of an alert: Warning = ${warning}, Watch = vigilancia, Advisory = ${advisory}.`;

/** The sentence that kept the level in study/word-list, word for word, in its two forms. */
function OneLine({ w, t }: { w: W; t: Words }) {
  const [copied, setCopied] = useState('');
  const [failed, setFailed] = useState(false);
  return (
    <section class="plain oneline">
      <h2>{w.lineTitle}</h2>
      <p>{w.line}</p>
      <ul>
        {(
          [
            [w.lineService, askWith('aviso', 'advertencia')],
            [w.lineSwapped, askWith('advertencia', 'aviso')],
          ] as const
        ).map(([about, line]) => (
          <li key={line}>
            <span class="soft">{about}</span>
            <q lang="en">{line}</q>
            <button
              type="button"
              onClick={() =>
                navigator.clipboard.writeText(line).then(
                  () => {
                    setCopied(line);
                    setFailed(false);
                  },
                  () => setFailed(true),
                )
              }
            >
              {copied === line ? w.lineCopied : w.lineCopy}
            </button>
          </li>
        ))}
      </ul>
      <p class={failed ? '' : 'vh'} role="status">
        {failed ? t.copyFailed : copied && w.lineCopied}
      </p>
      <p>
        {w.lineChoose} <a href={STUDY}>{w.lineHow}</a>
      </p>
    </section>
  );
}

const NAMES_STUDY = 'https://github.com/AnupKumarJha/warnproof/blob/main/study/names/REPORT.md';
const NAMES_EXAMPLE = `Tornado Warning
Excessive Heat Warning
Heat Warning
Wind Chill Advisory
Flood Watch`;

/** The names of US alerts in a list or a program: which of them does the Service still send? */
function Names({ w, language }: { w: W; language: InterfaceLanguage }) {
  const [text, setText] = useState('');
  const report = useMemo(() => checkAlertNames(text), [text]);
  const count = (weight: string | undefined) => report.names.filter((n) => n.weight === weight).length;
  const notes = NAMES_NOTES[language];
  return (
    <section class="plain names">
      <h2>{w.namesTitle}</h2>
      <p>
        {w.namesAbout} <a href={NAMES_STUDY}>{w.namesHow}</a>
      </p>
      <div class="box">
        <label for="names">{w.namesBox}</label>
        <textarea
          id="names"
          rows={6}
          spellcheck={false}
          value={text}
          aria-describedby="names-private"
          onInput={(e) => setText(e.currentTarget.value)}
        />
        <div class="buttons">
          <label class="button">
            <input
              type="file"
              class="vh"
              aria-label={`${w.file}: ${w.namesBox}`}
              onChange={async (e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (file) setText(await file.text());
              }}
            />
            {w.file}
          </label>
          <button type="button" onClick={() => setText(NAMES_EXAMPLE)}>
            {w.namesExample}
          </button>
          <span id="names-private" class="soft">
            {w.namesPrivate}
          </span>
        </div>
      </div>
      <p role="status" class="count">
        {text.trim() &&
          (report.names.length
            ? `${w.mend(count('mend'))}, ${w.ask(count('ask'))}, ${w.namesUsed(count(undefined))}`
            : notes.none)}
      </p>
      <ul>
        {report.names
          .filter((n) => n.state !== 'today')
          .map((n) => (
            <li key={n.name} class={n.weight ?? 'kept'}>
              <strong lang="en">{n.name}</strong>{' '}
              <span class="soft">{w.namesLines(n.lines.slice(0, 5).join(', '))}</span>
              <br />
              {explainName(n, language)}
            </li>
          ))}
      </ul>
      {text.trim() && <p class="soft">{notes.limits}</p>}
    </section>
  );
}

type Texts = [official: string, rewrite: string];
/** What the browser keeps for its Back button: whether the result was on the screen. The texts are never put there. */
interface Kept {
  shown: boolean;
}

interface EntryProps {
  w: W;
  texts: Texts;
  problem: string;
  onTexts: (texts: Texts) => void;
  onCompare: (official: string, rewrite: string) => void;
  onExample: (id: string) => void;
}

function Entry({ w, texts, problem, onTexts, onCompare, onExample }: EntryProps) {
  const boxes = [useRef<HTMLTextAreaElement>(null), useRef<HTMLTextAreaElement>(null)] as const;
  const ready = texts.every((x) => x.trim());
  const put = (k: 0 | 1, value: string) => onTexts(k ? [texts[0], value] : [value, texts[1]]);
  return (
    <>
      <h1 class="hazard long">{w.title}</h1>
      <div class="lede">
        <p>{w.intro}</p>
        <p>{w.short}</p>
      </div>
      <form
        class="two"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) onCompare(...texts);
          else boxes[texts[0].trim() ? 1 : 0].current?.focus();
        }}
      >
        {(
          [
            [0, 'official', w.official, w.officialHint],
            [1, 'yours', w.yours, w.yoursHint],
          ] as const
        ).map(([k, id, name, hint]) => (
          <div key={id} class="box">
            <label for={id}>{name}</label>
            <p id={`${id}-hint`} class="soft">
              {hint}
            </p>
            {k === 0 && problem && (
              <p class="problem" role="alert">
                {w.unread} <span lang="en">{problem}</span>
              </p>
            )}
            <textarea
              id={id}
              ref={boxes[k]}
              rows={11}
              spellcheck={false}
              dir="auto"
              value={texts[k]}
              aria-describedby={`${id}-hint`}
              onInput={(e) => put(k, e.currentTarget.value)}
            />
            <label class="button">
              <input
                type="file"
                class="vh"
                aria-label={`${w.file}: ${name}`}
                accept=".cap,.xml,.txt,application/cap+xml,application/xml,text/xml,text/plain"
                onChange={async (e) => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = '';
                  if (file) put(k, await file.text());
                }}
              />
              {w.file}
            </label>
          </div>
        ))}
        <div class="buttons go">
          <button type="submit" class="main" aria-disabled={!ready} aria-describedby="needed">
            {w.compare}
          </button>
          <span id="needed">{ready ? w.private : `${w.first} ${w.private}`}</span>
        </div>
      </form>
      <section class="plain cases">
        <h2>{w.examples}</h2>
        <Source w={w} />
        <ul>
          {examples.rewrites.map(({ id }) => (
            <li key={id}>
              <button type="button" onClick={() => onExample(id)}>
                {w.names[id]?.[0]}
              </button>
              <span class="soft">{w.names[id]?.[1]}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

const exampleOf = (id: string): Texts | undefined => {
  const found = examples.rewrites.find((r) => r.id === id);
  return found && [examples.official.text, found.text];
};

const isExample = ([official, rewrite]: Texts) =>
  official === examples.official.text && examples.rewrites.some((r) => r.text === rewrite);

function Rewrite() {
  const [language, t, switchLanguage]: [InterfaceLanguage, Words, () => void] = useLanguage();
  const w = WORDS[language];
  const [texts, setTexts] = useState<Texts>(() => exampleOf(location.hash.slice(1)) ?? ['', '']);
  const [shown, setShown] = useState(() => exampleOf(location.hash.slice(1)) !== undefined);
  const [asked, setAsked] = useState('');
  const [problem, setProblem] = useState('');
  const moved = useRef(false);
  const report = useMemo(
    () => (shown ? compareRewrite(texts[0], texts[1], asked ? { language: asked } : {}) : undefined),
    [shown, texts, asked],
  );

  const compare = (official: string, rewrite: string) => {
    const { official: read } = compareRewrite(official, rewrite);
    setTexts([official, rewrite]);
    setAsked('');
    setProblem(read.text ? '' : (read.faults[0]?.message ?? ''));
    setShown(read.text !== '');
    moved.current = read.text !== '';
    // The address loses its "#level": a reload would open that example and not these texts.
    if (read.text) history.pushState({ shown: true } satisfies Kept, '', location.pathname + location.search);
  };

  // Back leads from the result to the two boxes, with both texts still in them, and Forward to the result.
  const latest = useRef({ shown, texts });
  latest.current = { shown, texts };
  useEffect(() => {
    history.replaceState({ shown } satisfies Kept, '');
    const onPop = ({ state }: PopStateEvent) => {
      // An address with another "#example" was typed or chosen.
      const example = state ? undefined : exampleOf(location.hash.slice(1));
      const full = latest.current.texts.every((x) => x.trim());
      const next = Boolean(example) || (Boolean((state as Kept | null)?.shown) && full);
      if (!example && next === latest.current.shown) return;
      if (example) setTexts(example);
      setProblem('');
      moved.current = true;
      setShown(next);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  // The button that was pressed is gone, so the keyboard is taken to what took its place.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    scrollTo({ top: 0 });
    document.querySelector<HTMLElement>(shown ? '.tallies' : '#yours')?.focus({ preventScroll: true });
  }, [shown, texts]);

  return (
    <Shell page="rewrite" t={t} language={language} onLanguage={switchLanguage}>
      <main class="paper-page">
        <div class="sheet">
          <PrinterMarks />
          {report ? (
            <Result
              example={isExample(texts)}
              report={report}
              w={w}
              language={language}
              asked={asked}
              onLanguage={setAsked}
              onChange={() => {
                moved.current = true;
                setShown(false);
                history.pushState({ shown: false } satisfies Kept, '', location.pathname + location.search);
              }}
            />
          ) : (
            <Entry
              w={w}
              texts={texts}
              problem={problem}
              onTexts={setTexts}
              onCompare={compare}
              onExample={(id) => {
                const both = exampleOf(id);
                if (both) compare(...both);
              }}
            />
          )}
          <OneLine w={w} t={t} />
          <Names w={w} language={language} />
          <section class="plain">
            <h2>{w.limitsTitle}</h2>
            <p>{REWRITE_NOTES[language].limits}</p>
            <h2>{w.spanishTitle}</h2>
            <p>{w.spanish}</p>
            <h2>{w.how}</h2>
            <p>
              {w.howAbout} <a href="./proof">{t.proof}</a>
            </p>
          </section>
        </div>
      </main>
    </Shell>
  );
}
render(<Rewrite />, document.getElementById('app') as HTMLElement);
