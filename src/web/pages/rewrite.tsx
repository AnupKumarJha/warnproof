/** Did the warning survive the rewrite? Two texts side by side, and what became of each fact. */
import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import examples from '../../../data/rewrite/examples.json';
import {
  askForShort,
  askForSpanish,
  askSecondReader,
  checkAlertNames,
  compareRewrite,
  explainFact,
  explainName,
  FACT_NAMES,
  type Fact,
  findQuote,
  hasWords,
  type InterfaceLanguage,
  type LevelWords,
  languageName,
  levelLine,
  levelWords,
  NAMES_NOTES,
  OUTCOME_NAMES,
  REWRITE_NOTES,
  type RewriteReport,
  readSecondReader,
  SPANISH_WORDS,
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

/** One alert with the texts that were made of it: six written for the page, and one that an AI wrote in study/rewrites. */
const SETS = [examples, examples.real];
type ExampleSet = (typeof SETS)[number];

/** Where the example comes from: agency, date and the public archive that holds it. */
function Source({ w, set }: { w: W; set: ExampleSet }) {
  const { event, agency, url } = set.official;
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
      ). {set === examples.real ? w.realWritten : w.written}
    </p>
  );
}

/** Copies a text and says so, or says that the browser did not allow it. The words are for the ear alone, unless they say what to do next. */
function useCopy(t: Words, done: string, seen = false) {
  const [copied, setCopied] = useState('');
  const [failed, setFailed] = useState(false);
  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(text);
        setFailed(false);
      },
      () => setFailed(true),
    );
  const said = (
    <p class={failed || seen ? '' : 'vh'} role="status">
      {failed ? t.copyFailed : copied && done}
    </p>
  );
  return { copied, copy, said };
}

const SECOND = 'https://github.com/AnupKumarJha/warnproof/blob/main/study/second-reader/REPORT.md';

/** The question of study/second-reader with both texts in it. The page does not send it anywhere. */
function SecondReader({ report, w, t }: { report: RewriteReport; w: W; t: Words }) {
  const question = useMemo(() => askSecondReader(report.official.text, report.rewrite.text), [report]);
  const { copied, copy, said } = useCopy(t, w.lineCopied);
  return (
    <section class="second">
      <h2 id="second" tabIndex={-1}>
        {w.secondTitle}
      </h2>
      <p>
        {w.second} <a href={SECOND}>{w.secondHow}</a>
      </p>
      <div class="buttons">
        <button type="button" onClick={() => copy(question)}>
          {copied === question ? w.lineCopied : w.secondCopy}
        </button>
        <span class="soft">{w.secondPrivate}</span>
      </div>
      {said}
      <details>
        <summary>{w.secondRead}</summary>
        <pre lang="en" dir="auto">
          {question}
        </pre>
      </details>
      <SecondAnswer key={question} report={report} w={w} />
    </section>
  );
}

/** From the top of the result to the question for a second AI, for the eye and for the keyboard. */
function toSecond() {
  const title = document.getElementById('second');
  title?.scrollIntoView({ block: 'start' });
  title?.focus({ preventScroll: true });
}

/** What the second AI answered: each point beside the words it means, or a word of doubt when it quotes what is not there. */
function SecondAnswer({ report, w }: { report: RewriteReport; w: W }) {
  const [answer, setAnswer] = useState('');
  const { count, faults } = useMemo(() => readSecondReader(answer), [answer]);
  const said = !answer.trim()
    ? ''
    : count === 0
      ? w.secondNone
      : faults.length
        ? w.secondSome(faults.length)
        : w.secondForm;
  return (
    <div class="box answer">
      <label for="answer">{w.secondAnswer}</label>
      <p id="answer-hint" class="soft">
        {w.secondAnswerHint}
      </p>
      <textarea
        id="answer"
        rows={4}
        spellcheck={false}
        dir="auto"
        value={answer}
        aria-describedby="answer-hint"
        onInput={(e) => setAnswer(e.currentTarget.value)}
      />
      <p role="status" class="count">
        {said}
      </p>
      {count !== 0 && faults.length > 0 && (
        <ol>
          {faults.map((fault, k) => (
            <li key={k}>
              <p dir="auto">{fault.why}</p>
              <dl class="both">
                {(
                  [
                    ['rewrite', w.inYours],
                    ['official', w.inOfficial],
                  ] as const
                ).map(([side, name]) => {
                  const { text, language } = report[side];
                  const quoted = hasWords(fault[side]);
                  const found = findQuote(text, fault[side]);
                  return (
                    <div key={side}>
                      <dt>{name}</dt>
                      <dd>
                        {found ? (
                          <Quote text={text} spans={[found]} language={language} />
                        ) : (
                          <span class="soft" dir="auto">
                            {quoted ? fault[side] : w.silent}
                          </span>
                        )}
                        {side === 'rewrite' && quoted && !found && <p class="pencil">{w.secondNotThere}</p>}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

interface ResultProps {
  example: ExampleSet | undefined;
  report: RewriteReport;
  w: W;
  t: Words;
  language: InterfaceLanguage;
  asked: string;
  /** The words of the desk, or nothing. */
  list: string;
  onLanguage: (tag: string) => void;
  onChange: () => void;
}

function Result({ example, report, w, t, language, asked, list, onLanguage, onChange }: ResultProps) {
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
        <p>
          {w.overlook}{' '}
          <button type="button" class="link" onClick={toSecond}>
            {w.secondTitle}
          </button>
        </p>
        {list && facts.some((f) => f.reason.startsWith('level.own')) && <p>{w.lineHeld(listed(list))}</p>}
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
              <Source w={w} set={example} />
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
      <SecondReader report={report} w={w} t={t} />
    </>
  );
}

const STUDY = 'https://github.com/AnupKumarJha/warnproof/blob/main/study/word-list/REPORT.md';
/** "¿Aviso o alerta?", Trujillo-Falcón and others, 2022. */
const SURVEY = 'https://doi.org/10.1175/BAMS-D-22-0050.1';
const NEWSROOMS = 'https://github.com/AnupKumarJha/warnproof/blob/main/study/newsroom-words/REPORT.md';
/** "Warning = aviso, Watch = vigilancia, Advisory = advertencia", from the three words with commas between them. */
const listed = (list: string) => {
  const words = list.split(',');
  return ['Warning', 'Watch', 'Advisory'].map((level, k) => `${level} = ${words[k]}`).join(', ');
};
/** The page only offers lists that the library can use. */
const wordsOf = (list: string) => levelWords(list) as LevelWords;
/** The sentence that kept the level in study/word-list. */
const askWith = (list: string) => levelLine(wordsOf(list));
/** The whole request of that study, with the alert under it. */
const requestWith = (list: string, official: string) => askForSpanish(official, wordsOf(list));
/** The two lists of that study, in the order Warning, Watch, Advisory: the words of the Service, and the other way round. */
const MEASURED = ['aviso,vigilancia,advertencia', 'advertencia,vigilancia,aviso'];

interface RequestsProps {
  w: W;
  t: Words;
  /** The words of the desk, or nothing. */
  list: string;
  official: string;
}
/** For a desk that has the alert and no text yet: the whole request to its own AI. */
function Requests({ w, t, list, official }: RequestsProps) {
  const { copy, said } = useCopy(t, w.askCopied, true);
  const words = list || (MEASURED[0] as string);
  return (
    <div class="requests">
      <p>{w.askTitle}</p>
      <div class="buttons">
        <button type="button" onClick={() => copy(askForShort(official))}>
          {w.askShort}
        </button>
        <button type="button" onClick={() => copy(requestWith(words, official))}>
          {w.askSpanish} <span lang="es">{words.replaceAll(',', ', ')}</span>
        </button>
      </div>
      {said}
    </div>
  );
}

interface OneLineProps {
  w: W;
  t: Words;
  /** The words of the desk, or nothing. */
  list: string;
  /** The words of the official alert in the first box, or nothing. */
  official: string;
  onList: (list: string) => void;
}

/** The line for the request to an AI, and the words of the desk that Spanish texts on this page are held to. */
function OneLine({ w, t, list, official, onList }: OneLineProps) {
  const { copied, copy, said } = useCopy(t, w.lineCopied);
  const [other, setOther] = useState(
    list && !MEASURED.includes(list) ? list : 'alerta,vigilancia,advertencia',
  );
  const line = (words: string) => (
    <div class={list === words ? 'line used' : 'line'}>
      <q lang="en">{askWith(words)}</q>
      <div class="buttons">
        <button type="button" onClick={() => copy(askWith(words))}>
          {copied === askWith(words) ? w.lineCopied : w.lineCopy}
        </button>
        {official && (
          <button type="button" onClick={() => copy(requestWith(words, official))}>
            {copied === requestWith(words, official) ? w.lineCopied : w.lineWhole}
          </button>
        )}
        <button type="button" aria-pressed={list === words} onClick={() => onList(words)}>
          {list === words ? w.lineUsed : w.lineUse}
        </button>
      </div>
    </div>
  );
  return (
    <section class="plain oneline">
      <h2>{w.lineTitle}</h2>
      <p>{w.line}</p>
      <ul>
        {MEASURED.map((words, k) => (
          <li key={words}>
            <span class="soft">{k ? w.lineSwapped : w.lineService}</span>
            {line(words)}
          </li>
        ))}
        <li>
          <details open={list !== '' && list === other}>
            <summary>{w.lineOther}</summary>
            <p>
              {w.lineProposed} <a href={SURVEY}>{w.lineSurvey}</a>
            </p>
            <div class="three">
              {other.split(',').map((word, k) => {
                const level = ['Warning', 'Watch', 'Advisory'][k] as string;
                return (
                  <label key={level}>
                    <span lang="en">{level}</span>
                    <select
                      lang="es"
                      value={word}
                      onChange={(e) => {
                        const { value } = e.currentTarget;
                        const next = other
                          .split(',')
                          .map((old, n) => (n === k ? value : old))
                          .join(',');
                        setOther(next);
                        if (list === other) onList(levelWords(next) ? next : '');
                      }}
                    >
                      {SPANISH_WORDS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
            {levelWords(other) ? line(other) : <p class="pencil">{w.lineSame}</p>}
          </details>
        </li>
      </ul>
      {said}
      <div role="status">
        {list && (
          <p class="held">
            {w.lineKept}{' '}
            <button type="button" onClick={() => onList('')}>
              {w.lineStop}
            </button>
          </p>
        )}
      </div>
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

const CASE_STUDY = 'https://github.com/AnupKumarJha/warnproof/blob/main/study/rewrites/REPORT.md';
const HOUR = 3_600_000;
/** The figure begins at noon of the day before the alert and ends at noon of the day after it: 48 hours. */
const NOON = Date.parse('2026-12-22T12:00:00-07:00');
const across = (time: string) => `${((Date.parse(time) - NOON) / HOUR / 48) * 100}%`;
const stretch = ({ onset, ends }: { onset: string; ends: string }) => ({
  left: across(onset),
  right: `calc(100% - ${across(ends)})`,
});

/** What went wrong once: a real alert, and the hours that an AI gave its danger. */
function Case({ w, onOpen }: { w: W; onOpen: (id: string) => void }) {
  const { official, rewrites } = examples.real;
  const wrong = rewrites[0] as (typeof rewrites)[number];
  return (
    <section class="case">
      <h2>{w.caseTitle}</h2>
      <p>{w.caseAbout}</p>
      <figure>
        <p>
          <i class="bar-official" aria-hidden="true" /> {w.caseAlert}{' '}
          <q lang="en">From 5 PM this afternoon to 8 AM MST Thursday</q>
        </p>
        <div class="days" aria-hidden="true">
          {w.caseDays.map((day) => (
            <span key={day}>{day}</span>
          ))}
          <i class="bar-official" style={stretch(official)} />
          <i class="bar-wrong" style={stretch(wrong)} />
          <b style={{ left: across(official.sent) }}>{w.caseNow}</b>
        </div>
        <p>
          <i class="bar-wrong" aria-hidden="true" /> {w.caseAi}{' '}
          <q lang="en">from 5 p.m. Tuesday until 8 a.m. Wednesday</q>
        </p>
      </figure>
      <div class="buttons">
        <button type="button" onClick={() => onOpen(wrong.id)}>
          {w.caseOpen}
        </button>
        <span class="soft">
          {w.caseNobody} <a href={CASE_STUDY}>{w.caseStudy}</a>
        </span>
      </div>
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
  t: Words;
  texts: Texts;
  /** The words of the official alert in the first box, or nothing. */
  official: string;
  /** The words of the desk, or nothing. */
  list: string;
  problem: string;
  onTexts: (texts: Texts) => void;
  onCompare: (official: string, rewrite: string) => void;
  onExample: (id: string) => void;
}

function Entry({ w, t, texts, official, list, problem, onTexts, onCompare, onExample }: EntryProps) {
  // Who comes with texts, or with the words of their desk, knows what the page is for and gets the boxes first.
  const [isNew] = useState(() => !list && !texts.some((x) => x.trim()));
  const boxes = [useRef<HTMLTextAreaElement>(null), useRef<HTMLTextAreaElement>(null)] as const;
  const ready = texts.every((x) => x.trim());
  const put = (k: 0 | 1, value: string) => onTexts(k ? [texts[0], value] : [value, texts[1]]);
  return (
    <>
      <h1 class="hazard long">{w.title}</h1>
      {isNew && <Case w={w} onOpen={onExample} />}
      <div class="lede">
        <p>{w.intro}</p>
        <p>{w.short}</p>
        <p>
          <a href="./newsroom.mp4">{w.film}</a>
        </p>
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
            {k === 1 && official && <Requests w={w} t={t} list={list} official={official} />}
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
        <Source w={w} set={examples} />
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
  for (const { official, rewrites } of SETS) {
    const found = rewrites.find((r) => r.id === id);
    if (found) return [official.text, found.text];
  }
};

const setOf = ([official, rewrite]: Texts) =>
  SETS.find((s) => s.official.text === official && s.rewrites.some((r) => r.text === rewrite));

/** "?words=advertencia,vigilancia,aviso" in the address: the words of the desk that sent this link or kept this bookmark. */
const startingList = () => {
  const words = levelWords(new URLSearchParams(location.search).get('words') ?? '');
  return words ? [words.Warning, words.Watch, words.Advisory].join(',') : '';
};
/** The address with these words in it, or without any. */
function withList(list: string): string {
  const others = new URLSearchParams(location.search);
  others.delete('words');
  const query = [others.toString(), list && `words=${list}`].filter(Boolean).join('&');
  return location.pathname + (query && `?${query}`) + location.hash;
}

function Rewrite() {
  const [language, t, switchLanguage]: [InterfaceLanguage, Words, () => void] = useLanguage();
  const w = WORDS[language];
  const [texts, setTexts] = useState<Texts>(() => exampleOf(location.hash.slice(1)) ?? ['', '']);
  const [shown, setShown] = useState(() => exampleOf(location.hash.slice(1)) !== undefined);
  const [asked, setAsked] = useState('');
  const [list, setList] = useState(startingList);
  const [problem, setProblem] = useState('');
  const moved = useRef(false);
  const report = useMemo(() => {
    const words = levelWords(list);
    const options = { ...(asked ? { language: asked } : {}), ...(words ? { words } : {}) };
    return shown ? compareRewrite(texts[0], texts[1], options) : undefined;
  }, [shown, texts, asked, list]);

  /** The alert as it can be read, also when the box holds a CAP file. */
  const official = useMemo(
    () => (texts[0].trim() ? compareRewrite(texts[0], '').official.text : ''),
    [texts[0]],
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
              example={setOf(texts)}
              report={report}
              w={w}
              t={t}
              language={language}
              asked={asked}
              list={list}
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
              t={t}
              texts={texts}
              official={official}
              list={list}
              problem={problem}
              onTexts={setTexts}
              onCompare={compare}
              onExample={(id) => {
                const both = exampleOf(id);
                if (both) compare(...both);
              }}
            />
          )}
          <OneLine
            w={w}
            t={t}
            list={list}
            official={official}
            onList={(next) => {
              setList(next);
              history.replaceState(history.state, '', withList(next));
            }}
          />
          <Names w={w} language={language} />
          <section class="plain">
            <h2>{w.limitsTitle}</h2>
            <p>{REWRITE_NOTES[language].limits}</p>
            <h2>{w.spanishTitle}</h2>
            <p>
              {w.spanish} <a href={NEWSROOMS}>{w.namesHow}</a>
            </p>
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
