/** The tool: one alert on the stone, repaired one mark at a time. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  type Alert,
  applyEdits,
  concerns,
  DRAFT_LINE,
  draftCap,
  draftText,
  type Edit,
  explain,
  type Info,
  type InterfaceLanguage,
  languageName,
  type Mark,
  marksOn,
  notChecked,
  type PhoneSource,
  proofreadAlert,
  type Reading,
  readAlert,
  verdictOn,
} from '../core/index.ts';
import { Entry } from './Entry.tsx';
import { type ExampleId, exampleText, landslide } from './examples.ts';
import { Compare } from './galley/Compare.tsx';
import { markIds, type Surface } from './galley/marks.ts';
import { type Mended, Sheet } from './galley/Sheet.tsx';
import { useLanguage, type Words } from './i18n.ts';
import { forget, keep, kept } from './keep.ts';
import { Phone } from './phone/Phone.tsx';
import { withTwins } from './repair/edits.ts';
import { PrinterMarks, Shell } from './Shell.tsx';

interface Step {
  alert: Alert;
  mended: Mended[];
  /** The office a person typed as the sender. */
  sender?: string | undefined;
}

interface Doc {
  reading: Reading & { alert: Alert };
  origin: ExampleId | 'own';
}

/**
 * What the last button did, with the sheet it was pressed on. The words are made when the page is drawn and only while
 * that very sheet is still up, so they cannot outlive the alert, the repair or the language they are about.
 */
interface Told {
  step: Step;
  block: number;
  words: (t: Words, names: readonly string[]) => string;
}

/** The sheet on which marks were last mended, put away or brought back. Its count is then read out. */
interface Recount {
  step: Step;
  block: number;
  away: ReadonlySet<string>;
}

/** What is put away in this tab, so that a reload does not lose somebody's work. */
interface Work {
  doc: Doc;
  steps: Step[];
  away: string[];
  draft: string;
}

const EXAMPLES: readonly string[] = ['landslide', 'flood', 'hindi'];

/** The clock of this device, written the way CAP wants it. */
function nowInCap(): string {
  const d = new Date();
  const two = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const zone = -d.getTimezoneOffset();
  const date = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const time = `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
  return `${date}T${time}${zone > 0 ? '+' : '-'}${two(zone / 60)}:${two(zone % 60)}`;
}

function save(name: string, type: string, content: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** A tab says the language. When the code is wrong it says both the likely language and what the file has. */
function tabName(info: Info, marks: readonly Mark[], t: Words, language: InterfaceLanguage): string {
  const wrong = marks.find((m) => m.info === info.index && m.check === 'LANG-1' && m.values.suggest);
  return wrong
    ? `${languageName(String(wrong.values.suggest), language)} (${t.fileSays(info.language)})`
    : languageName(info.language, language);
}

export function App() {
  const [language, t, switchLanguage] = useLanguage();
  const [before] = useState(() => (location.hash ? undefined : kept<Work>()));
  const [doc, setDoc] = useState<Doc>(
    () => before?.doc ?? { reading: readAlert(landslide) as Doc['reading'], origin: 'landslide' },
  );
  const [steps, setSteps] = useState<Step[]>(
    () => before?.steps ?? [{ alert: doc.reading.alert, mended: [] }],
  );
  const [view, setView] = useState<'sheet' | 'entry' | 'side'>('sheet');
  const [block, setBlock] = useState(0);
  const [source, setSource] = useState<PhoneSource>('auto');
  const [away, setAway] = useState<ReadonlySet<string>>(() => new Set(before?.away));
  const [open, setOpen] = useState<string>();
  const [stuck, setStuck] = useState(false);
  const [told, setTold] = useState<Told>();
  const [recount, setRecount] = useState<Recount>();
  const [problem, setProblem] = useState('');
  const [draft, setDraft] = useState(before?.draft ?? '');
  const [now] = useState(nowInCap);
  const focusNote = useRef(false);
  const focusResult = useRef(false);

  const step = steps[steps.length - 1] as Step;
  const plain = doc.reading.kind === 'text';
  const check = (alert: Alert, sender = step.sender) =>
    proofreadAlert(alert, { phone: source, now, kind: doc.reading.kind, ...(sender ? { sender } : {}) });
  const proof = useMemo(() => check(step.alert), [step, source, doc]);
  const ids = useMemo(() => markIds(proof.marks), [proof.marks]);
  const info = step.alert.infos[block];
  const phone = proof.phones[block];
  const marks = useMemo(
    () => marksOn(proof.marks, block).map((mark) => ({ id: ids.get(mark) as string, mark })),
    [proof.marks, ids, block],
  );
  const mended = useMemo(() => step.mended.filter((m) => concerns(m.mark, block)), [step.mended, block]);
  const outcomes = useMemo(() => proof.outcomes.filter((o) => o.info === block), [proof.outcomes, block]);
  const leftIn = (k: number) =>
    marksOn(proof.marks, k).filter((m) => m.weight !== 'note' && !away.has(ids.get(m) as string)).length;
  const left = leftIn(block);
  const toKnow = marks.filter((m) => m.mark.weight === 'note' && !away.has(m.id)).length;
  const own = doc.origin === 'own';

  useEffect(() => {
    if (own) keep({ doc, steps, away: [...away], draft } satisfies Work);
  }, [own, doc, steps, away, draft]);

  const show = useCallback((id: string | undefined) => {
    setOpen(id);
    setStuck(false);
  }, []);

  const load = (reading: Reading, origin: Doc['origin']): boolean => {
    if (!reading.alert) return false;
    setDoc({ reading: reading as Doc['reading'], origin });
    setSteps([{ alert: reading.alert, mended: [] }]);
    setBlock(0);
    setSource('auto');
    setAway(new Set());
    show(undefined);
    setProblem('');
    setView('sheet');
    scrollTo({ top: 0 });
    return true;
  };

  const readOwn = (input: string | Uint8Array, tag?: string) => {
    const reading = readAlert(input, tag ? { language: tag } : {});
    setDraft(typeof input === 'string' ? input : '');
    if (load(reading, 'own')) {
      focusResult.current = true;
      return;
    }
    setProblem(reading.faults[0]?.message ?? '');
    setView('entry');
  };

  // The button that was pressed is gone, so the keyboard is taken to the result.
  useEffect(() => {
    if (view !== 'sheet' || !focusResult.current) return;
    focusResult.current = false;
    document.querySelector<HTMLElement>('.sheet h1')?.focus({ preventScroll: true });
  }, [view, doc, block]);

  const clear = () => {
    forget();
    setDraft('');
    load(readAlert(landslide), 'landslide');
    focusResult.current = true;
  };

  const openExample = async (id: ExampleId) => {
    load(readAlert(await exampleText(id)), id);
  };

  useEffect(() => {
    const asked = location.hash.slice(1);
    if (asked !== 'landslide' && EXAMPLES.includes(asked)) openExample(asked as ExampleId);
  }, []);

  // A file can be dropped anywhere on the page.
  const drop = useRef(readOwn);
  drop.current = readOwn;
  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault();
    const dropped = async (e: DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer?.files[0];
      if (file) drop.current(new Uint8Array(await file.arrayBuffer()));
      else if (e.dataTransfer?.getData('text')) drop.current(e.dataTransfer.getData('text'));
    };
    addEventListener('dragover', over);
    addEventListener('drop', dropped);
    return () => {
      removeEventListener('dragover', over);
      removeEventListener('drop', dropped);
    };
  }, []);

  /** The next mark somebody has to decide about, in order of weight, starting after the open one. */
  const following = (list: readonly { id: string; mark: Mark }[], after: string | undefined, gone = away) => {
    const waiting = list.filter((m) => m.mark.weight !== 'note' && !gone.has(m.id));
    const at = list.findIndex((m) => m.id === after);
    return (waiting.find((m) => list.indexOf(m) > at) ?? waiting[0])?.id;
  };
  const goTo = (id: string | undefined) => {
    focusNote.current = true;
    show(id);
  };

  useEffect(() => {
    if (!open || !focusNote.current) return;
    focusNote.current = false;
    const note = document.querySelector<HTMLElement>(`[data-note="${CSS.escape(open)}"]`);
    const target =
      document.querySelector<HTMLElement>('.slot input') ??
      note?.querySelector<HTMLElement>('.repair input, .repair textarea, .repair button') ??
      note?.querySelector<HTMLElement>('button');
    target?.focus({ preventScroll: true });
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    (matchMedia('(min-width: 900px)').matches ? note : (note ?? target))?.scrollIntoView({
      block: 'center',
      behavior: calm ? 'auto' : 'smooth',
    });
  }, [open]);

  const edit = (change: Edit, id: string, inserted: string, surface: Surface, sender = step.sender) => {
    const changes = withTwins(step.alert, change);
    const alert = applyEdits(step.alert, changes);
    const after = check(alert, sender);
    const twins = changes.slice(1).map((c) => c.info);
    const newIds = markIds(after.marks);
    const there = new Set(newIds.values());
    const mark = marks.find((m) => m.id === id)?.mark;
    // A note is struck through only when its own repair settled that question, not when it turned into another one.
    const settled =
      mark && !after.marks.some((m) => m.info === mark.info && m.check === mark.check)
        ? [{ id, mark, inserted, surface }]
        : [];
    const others = step.mended.filter((m) => !there.has(m.id));
    const next: Step = { alert, mended: [...others, ...settled], sender };
    setSteps([...steps, next]);
    setRecount({ step: next, block, away });
    if (twins.length)
      setTold({
        step: next,
        block,
        words: (t, names) => t.alsoChanged(twins.map((k) => names[k]).join(', ')),
      });
    const list = marksOn(after.marks, block).map((mark) => ({ id: newIds.get(mark) as string, mark }));
    if (there.has(id)) setStuck(true);
    else goTo(following(list, undefined));
  };

  const putAway = (id: string) => {
    const now = new Set(away);
    if (now.has(id)) now.delete(id);
    else now.add(id);
    setAway(now);
    setRecount({ step, block, away: now });
    if (now.has(id)) goTo(following(marks, id, now));
  };

  const undo = () => {
    const back = steps.slice(0, -1);
    setSteps(back);
    setRecount({ step: back[back.length - 1] as Step, block, away });
    show(undefined);
  };

  /** Pasted text goes back whole, every language of it. From a file, one language at a time is copied. */
  const words = () =>
    plain
      ? `${DRAFT_LINE}\n\n${step.alert.infos.map((i) => i.headline).join('\n\n')}\n`
      : draftText(step.alert, block);
  const copy = () =>
    navigator.clipboard.writeText(words()).then(
      () => setTold({ step, block, words: (t) => t.copied }),
      () => setTold({ step, block, words: (t) => t.copyFailed }),
    );
  const download = () =>
    plain
      ? save('warnproof-draft.txt', 'text/plain;charset=utf-8', words())
      : save('warnproof-draft.cap', 'application/cap+xml', draftCap(step.alert, { sent: nowInCap() }));

  const names = step.alert.infos.map((i) => tabName(i, proof.marks, t, language));
  const said = told?.step === step && told.block === block ? told.words(t, names) : '';
  const counted =
    view === 'sheet' && recount?.step === step && recount.block === block && recount.away === away
      ? t.marksLeft(left)
      : '';
  const differ = proof.marks
    .filter((m) => m.reason === 'numbers.differ')
    .map(({ values: v }) => `${v.a}: ${v.onlyA || '–'}   ${v.b}: ${v.onlyB || '–'}`);
  const verdict = verdictOn(proof, block, (m) => away.has(ids.get(m) as string));
  // With nothing left here, the next thing to look at is in another language of the same alert.
  const elsewhere = left === 0 ? verdict.others.find((o) => o.left > 0) : undefined;
  const turnTo = (k: number) => {
    setView('sheet');
    setBlock(k);
    show(undefined);
  };
  const onward = () => {
    if (!elsewhere) return goTo(following(marks, open));
    turnTo(elsewhere.info);
    focusResult.current = true;
    scrollTo({ top: 0 });
  };
  // The tabs carry every count. Here the other languages are named only when this one has nothing left to show.
  const waiting = verdict.others.filter((o) => left === 0 && o.left > 0);
  const summary = [
    t.left(left, toKnow),
    ...waiting.map((o) => t.inLanguage(o.left, names[o.info] as string)),
  ].join(`${t.fullStop} `);
  const nextLabel = elsewhere ? t.goTo(names[elsewhere.info] as string) : t.next;
  const apart = proof.outcomes.some((o) => o.check === 'LANG-2' && o.outcome === 'not judged');
  const unlike = proof.marks
    .filter((m) => m.check === 'LANG-2' && m.reason !== 'numbers.differ')
    .map((m) => explain(m, language).note);
  const origin = { landslide: t.inventedNote, flood: t.floodNote, hindi: t.hindiNote, own: '' }[doc.origin];

  return (
    <Shell
      page="index"
      t={t}
      language={language}
      onLanguage={switchLanguage}
      action={
        <button type="button" class="main" disabled={view === 'entry'} onClick={() => setView('entry')}>
          {t.own}
        </button>
      }
    >
      <main class="stone">
        <div class={view === 'entry' ? 'left wide' : 'left'}>
          {view !== 'entry' && step.alert.infos.length > 1 && (
            <fieldset class="tabs">
              <legend class="vh">{t.languages}</legend>
              {names.map((name, k) => (
                <button
                  type="button"
                  key={step.alert.infos[k]?.index}
                  aria-pressed={view === 'sheet' && block === k}
                  onClick={() => turnTo(k)}
                >
                  {name}
                  {leftIn(k) > 0 && <span class="count">, {t.countLeft(leftIn(k))}</span>}
                </button>
              ))}
              <button type="button" aria-pressed={view === 'side'} onClick={() => setView('side')}>
                {t.side}
              </button>
            </fieldset>
          )}
          {view === 'entry' ? (
            <section class="sheet" aria-label={t.own}>
              <PrinterMarks />
              <Entry
                t={t}
                language={language}
                start={draft}
                problem={problem}
                onRead={readOwn}
                onExample={openExample}
                onBack={() => {
                  setProblem('');
                  setView('sheet');
                }}
              />
            </section>
          ) : view === 'side' ? (
            <section class="sheet" aria-label={t.side}>
              <PrinterMarks crosses={false} />
              <Compare
                infos={step.alert.infos}
                phones={proof.phones}
                names={names}
                differ={[...unlike, ...differ]}
                apart={apart}
                t={t}
                language={language}
              />
            </section>
          ) : info && phone ? (
            <Sheet
              reading={doc.reading}
              alert={step.alert}
              info={info}
              phone={phone}
              marks={marks}
              mended={mended}
              away={away}
              outcomes={outcomes}
              notChecked={notChecked(language)}
              open={open}
              stuck={stuck}
              t={t}
              language={language}
              onOpen={show}
              onAway={putAway}
              onEdit={edit}
              onCompare={() => setView('side')}
              onNext={left > 0 || elsewhere ? onward : undefined}
              summary={summary}
              nextLabel={nextLabel}
              verdict={verdict}
              names={names}
              said={said}
            />
          ) : (
            <section class="sheet" aria-label={t.marked}>
              <PrinterMarks />
              <h1 class="hazard">{t.noMessage}</h1>
              <p>{t.noMessageAbout}</p>
              <ul lang="en">
                {doc.reading.faults.slice(0, 5).map((f) => (
                  <li key={`${f.code}${f.path}`}>{f.message}</li>
                ))}
              </ul>
            </section>
          )}
          {view !== 'entry' && (
            <div class="below">
              <p class="standing">{t.standing}</p>
              {info && (
                <div class="export">
                  <p>{t.urgent}</p>
                  <div class="buttons">
                    <button type="button" onClick={copy}>
                      {t.copy}
                    </button>
                    <button type="button" onClick={download}>
                      {t.draft}
                    </button>
                    <button type="button" onClick={() => print()}>
                      {t.print}
                    </button>
                    {steps.length > 1 && (
                      <button type="button" onClick={undo}>
                        {t.undo}
                      </button>
                    )}
                  </div>
                  <p class="caption">{t.draftNote}</p>
                </div>
              )}
              <p role="status">{view === 'sheet' ? '' : said}</p>
              <p role="status" class="vh">
                {counted}
              </p>
              {own && (
                <p class="caption">
                  {t.keptHere}{' '}
                  <button type="button" class="link" onClick={clear}>
                    {t.clear}
                  </button>
                </p>
              )}
              {origin && (
                <p class="caption">
                  {origin}
                  <br />
                  <button
                    type="button"
                    class="link"
                    onClick={() => openExample(doc.origin === 'landslide' ? 'flood' : 'landslide')}
                  >
                    {doc.origin === 'landslide' ? t.seeFlood : t.seeInvented}
                  </button>
                </p>
              )}
              <p class="caption">
                <a href="./rewrite">{t.rewriteLink}</a>
              </p>
            </div>
          )}
        </div>
        {view !== 'entry' && info && phone && (
          <Phone
            phone={phone}
            info={info}
            source={source}
            onSource={setSource}
            plain={plain}
            t={t}
            language={language}
          />
        )}
      </main>
      {view === 'sheet' && info && (
        <div class="thumb">
          <span>{summary}</span>
          {(left > 0 || elsewhere) && (
            <button type="button" class="main" onClick={onward}>
              {nextLabel}
            </button>
          )}
        </div>
      )}
    </Shell>
  );
}
