/** The galley proof: the message, the fields of the file, and the pencil in the margin. */
import type { ComponentChildren } from 'preact';
import { useCallback, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
  type Alert,
  type CheckId,
  type CheckOutcome,
  checkName,
  type Edit,
  hazardIn,
  type Info,
  type InterfaceLanguage,
  languageName,
  type Mark,
  momentName,
  type PhoneView,
  type Reading,
} from '../../core/index.ts';
import type { Words } from '../i18n.ts';
import { Repair } from '../repair/Repair.tsx';
import { PrinterMarks } from '../Shell.tsx';
import { type Anchor, type Drawing, draw, type Rect } from './ink.ts';
import { type Field, Marked } from './Marked.tsx';
import { isGap, putIn, type Spot, type Surface, spotFor, surfaceText, type Verdict } from './marks.ts';
import { Note, type NoteState } from './Note.tsx';

/** A mark that a repair made go away. Its note stays in the margin, struck through. */
export interface Mended {
  id: string;
  mark: Mark;
  inserted: string;
  surface: Surface;
}

export interface SheetProps {
  reading: Reading;
  alert: Alert;
  info: Info;
  phone: PhoneView;
  marks: readonly { id: string; mark: Mark }[];
  mended: readonly Mended[];
  away: ReadonlySet<string>;
  outcomes: readonly CheckOutcome[];
  notChecked: readonly string[];
  open: string | undefined;
  /** A repair that did not make its mark go away. */
  stuck: boolean;
  t: Words;
  language: InterfaceLanguage;
  onOpen: (id: string | undefined) => void;
  onAway: (id: string) => void;
  onEdit: (edit: Edit, id: string, inserted: string, surface: Surface, sender?: string) => void;
  onCompare: () => void;
  /** Goes to the next mark, or to the next language that has one. */
  onNext: (() => void) | undefined;
  nextLabel: string;
  /** How much is left, here and in the other languages. */
  summary: string;
  verdict: Verdict;
  /** Every language of this alert, by name. */
  names: readonly string[];
  /** What the last repair or button did, if that needs saying. */
  said: string;
}

const WIDE = '(min-width: 900px)';
const MOST_AREAS = 12;

const heading = (event: string): string =>
  event && event === event.toUpperCase() && /[A-Z]{4}/.test(event)
    ? event.charAt(0) + event.slice(1).toLowerCase()
    : event;

export function Sheet(props: SheetProps) {
  const { reading, alert, info, phone, marks, mended, away, outcomes, notChecked, open, t, language } = props;
  const { verdict } = props;
  const plain = reading.kind === 'text';
  const sheet = useRef<HTMLElement>(null);
  const [drawing, setDrawing] = useState<Drawing>();
  const [typed, setTyped] = useState('');
  useLayoutEffect(() => setTyped(''), [open]);
  // The leaders are pulled across the sheet once, when it is first laid down.
  const [fresh, setFresh] = useState(true);
  useLayoutEffect(() => {
    const timer = setTimeout(() => setFresh(false), 900);
    return () => clearTimeout(timer);
  }, []);

  // Every note that is in the margin, live or struck through, with the words it stands beside.
  const rows = [
    ...marks.map(({ id, mark }) => ({
      id,
      mark,
      state: (away.has(id) ? 'stet' : open === id ? 'open' : 'closed') as NoteState,
      spot: spotFor(mark, id, info, phone, plain),
    })),
    ...mended.map(({ id, mark, inserted, surface }) => {
      const text = surfaceText(surface, info, phone);
      const found = inserted ? text.indexOf(inserted) : -1;
      const from = Math.max(found, 0);
      const spot: Spot = {
        id,
        surface,
        from,
        to: found < 0 ? text.length : from + inserted.length,
        sign: 'none',
      };
      return { id, mark, state: 'mended' as NoteState, spot };
    }),
  ].map((r) => (r.state === 'stet' ? { ...r, spot: { ...r.spot, sign: 'dots' as const } } : r));
  const order: Surface[] = ['phone', 'headline', 'description'];
  const rank = (s: Spot): number => (order.includes(s.surface) ? order.indexOf(s.surface) : 5);
  // Notes that are only worth knowing come last and get no leader: they are about the whole, not about a word.
  const sorted = rows.sort(
    (a, b) =>
      Number(a.mark.weight === 'note') - Number(b.mark.weight === 'note') ||
      rank(a.spot) - rank(b.spot) ||
      a.spot.from - b.spot.from,
  );
  const live = sorted.filter((r) => r.state !== 'mended' && r.mark.weight !== 'note');
  const facts = sorted.filter((r) => r.state !== 'mended' && r.mark.weight === 'note');
  const spotsOn = (surface: Surface): Spot[] =>
    sorted.filter((r) => r.spot.surface === surface && r.mark.weight !== 'note').map((r) => r.spot);

  const measure = useCallback(() => {
    const root = sheet.current;
    if (!root) return;
    const o = root.getBoundingClientRect();
    const wide = matchMedia(WIDE).matches || document.documentElement.classList.contains('printing');
    const boxes = new Map<string, Rect[]>();
    for (const el of root.querySelectorAll<HTMLElement>('[data-m]'))
      for (const id of (el.dataset.m ?? '').split(' '))
        boxes.set(id, [
          ...(boxes.get(id) ?? []),
          ...[...el.getClientRects()]
            .filter((r) => r.width > 3)
            .map((r) => ({
              left: r.left - o.left,
              right: r.right - o.left,
              top: r.top - o.top,
              bottom: r.bottom - o.top,
            })),
        ]);
    const notes = [...root.querySelectorAll<HTMLElement>('[data-note]')];
    const anchors: Anchor[] = notes.map((el) => ({
      id: el.dataset.note as string,
      sign: (el.dataset.sign as Anchor['sign']) ?? 'none',
      rects: boxes.get(el.dataset.note as string) ?? [],
      noteHeight: el.offsetHeight,
    }));
    const margin = root.querySelector('.margin')?.getBoundingClientRect();
    setDrawing(
      draw(
        anchors,
        wide && margin ? { left: margin.left - o.left, top: margin.top - o.top, firstLine: 14 } : undefined,
      ),
    );
  }, []);

  useLayoutEffect(measure, [measure, info, phone, marks, mended, away, open, language, typed]);
  useLayoutEffect(() => {
    const root = sheet.current;
    if (!root) return;
    const watch = new ResizeObserver(measure);
    watch.observe(root);
    document.fonts.addEventListener('loadingdone', measure);
    document.fonts.ready.then(measure);
    // Paper has its own width, so the pencil is drawn again just before printing.
    const paper = (on: boolean) => () => {
      document.documentElement.classList.toggle('printing', on);
      measure();
    };
    const [before, after] = [paper(true), paper(false)];
    addEventListener('beforeprint', before);
    addEventListener('afterprint', after);
    return () => {
      watch.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
      removeEventListener('beforeprint', before);
      removeEventListener('afterprint', after);
    };
  }, [measure]);

  // A note grows when it opens and when a suggestion arrives in it.
  const ids = sorted.map((r) => r.id).join(' ');
  useLayoutEffect(() => {
    const watch = new ResizeObserver(measure);
    for (const el of sheet.current?.querySelectorAll('[data-note]') ?? []) watch.observe(el);
    return () => watch.disconnect();
  }, [measure, ids]);

  // A tap on the marked words opens their note. The note itself is the button that keyboards reach.
  const { onOpen } = props;
  useLayoutEffect(() => {
    const root = sheet.current;
    const tap = (e: Event) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('mark, .gap')?.dataset.m?.split(' ')[0];
      if (id) onOpen(id);
    };
    root?.addEventListener('click', tap);
    return () => root?.removeEventListener('click', tap);
  }, [onOpen]);

  const now = sorted.find((r) => r.id === open);
  const commitGap = () => {
    if (!now || !typed.trim()) return;
    const text = surfaceText(now.spot.surface, info, phone);
    const at = now.spot;
    const field =
      now.spot.surface === 'phone' && phone.source.startsWith('CMAM')
        ? ('phone' as const)
        : (now.mark.field as Edit['field']);
    const own = field === 'phone' ? { text, from: at.from, to: at.to } : ownWords(now.mark, info, phone);
    props.onEdit(
      { info: info.index, field, value: putIn(own.text, own.from, own.to, typed) },
      now.id,
      typed.trim(),
      now.spot.surface,
    );
  };
  const field: Field | undefined =
    now && isGap(now.mark) && now.state === 'open'
      ? {
          id: now.id,
          value: typed,
          label:
            { place: t.place, time: t.time, sender: t.sender }[now.mark.reason.split('.')[1] ?? ''] ??
            t.blank,
          onInput: setTyped,
          onEnter: commitGap,
        }
      : undefined;

  // The box itself shows where the gap is, so the sign makes room for it.
  const boxed = field && now ? now.id : undefined;

  const words = (surface: Surface, cuts = false) => (
    <Marked
      text={surfaceText(surface, info, phone)}
      spots={spotsOn(surface)}
      open={open}
      cuts={cuts ? phone.sms.parts : []}
      cutLabel={t.cutShort}
      field={field}
    />
  );
  const value = (surface: Surface): ComponentChildren => {
    if (surfaceText(surface, info, phone)) return words(surface);
    const [first] = spotsOn(surface);
    return (
      <span
        class="hole"
        data-m={
          spotsOn(surface)
            .map((s) => s.id)
            .join(' ') || undefined
        }
      >
        {first ? <mark>{t.empty}</mark> : t.empty}
      </span>
    );
  };
  const moment = (time: string | undefined, surface?: Surface) => {
    const ids = surface
      ? spotsOn(surface)
          .map((s) => s.id)
          .join(' ')
      : '';
    const shown = time ? momentName(time, language) : t.empty;
    return ids ? <mark data-m={ids}>{shown}</mark> : <span class={time ? '' : 'hole'}>{shown}</span>;
  };

  const areas = info.areas.length ? info.areas : [{ desc: '', altitude: undefined }];
  const shownAreas = areas
    .map((a, k) => ({ a, k }))
    .filter(({ k }) => k < MOST_AREAS || spotsOn(`area${k}`).length);
  const headlineElsewhere =
    info.headline && phone.source !== 'headline' && phone.source !== 'headline+instruction';
  // An unregistered code has no name to show.
  const known = !marks.some((m) => m.mark.reason === 'code.unknown');
  const skipped = outcomes.filter((o) => o.outcome === 'not judged').map((o) => o.check);
  const unjudged = skipped.filter((check) => check !== 'LANG-2');
  const danger = plain ? hazardIn(info.headline) : undefined;
  const fileOdd = reading.faults.length > 0 || reading.notices.some((n) => n.code !== 'signed');

  return (
    <section class="sheet" ref={sheet} aria-label={t.marked}>
      <PrinterMarks />
      <div class="galley">
        <Status reading={reading} alert={alert} t={t} language={language} />
        <div class="next">
          <span>{props.summary}</span>
          {props.onNext && (
            <button type="button" onClick={props.onNext}>
              {props.nextLabel}
            </button>
          )}
        </div>
        <h1
          class={`hazard${(danger ?? info.event).length > 28 ? ' long' : ''}`}
          lang={plain && !danger ? language : info.language}
          dir="auto"
          tabIndex={-1}
        >
          {danger && (
            <span class="whose" lang={language}>
              {t.yourText}
            </span>
          )}
          {heading(danger ?? info.event) || (plain ? t.yourText : t.empty)}
        </h1>
        <div class="message">
          <p lang={info.language} dir="auto">
            {phone.text ? words('phone', true) : <span class="hole">{t.emptyMessage}</span>}
          </p>
        </div>
        <div class="margin">
          <ol style={drawing?.height ? { height: `${drawing.height}px` } : undefined}>
            {sorted.map((r) => (
              <Note
                key={r.id}
                id={r.id}
                mark={r.mark}
                sign={r.mark.weight === 'note' ? 'none' : r.spot.sign}
                anchored={r.mark.weight !== 'note'}
                state={r.state}
                number={(r.mark.weight === 'note' ? facts : live).indexOf(r) + 1}
                of={(r.mark.weight === 'note' ? facts : live).length}
                language={language}
                t={t}
                top={drawing?.tops.get(r.id)}
                onToggle={() => onOpen(open === r.id ? undefined : r.id)}
                onStet={() => props.onAway(r.id)}
              >
                {r.state === 'open' && (
                  <>
                    {props.stuck && <p class="problem">{t.still}</p>}
                    <Repair
                      mark={r.mark}
                      alert={alert}
                      info={info}
                      phone={phone}
                      plain={plain}
                      t={t}
                      language={language}
                      typed={typed}
                      onGap={commitGap}
                      onEdit={(edit, inserted, sender) =>
                        props.onEdit(
                          { info: info.index, ...edit },
                          r.id,
                          inserted,
                          surfaceOfEdit(edit),
                          sender,
                        )
                      }
                      onCompare={props.onCompare}
                    />
                  </>
                )}
              </Note>
            ))}
          </ol>
          <p role="status" class="saidhere">
            {props.said}
          </p>
          {verdict.left === 0 && alert.infos.length > 0 && (
            <div class="clean">
              {footing(verdict, info.index, props.names, fileOdd, t).map((line) => (
                <p class="hand" key={line}>
                  {line}
                </p>
              ))}
              <p>
                <b>{t.not}</b>
              </p>
              <ul>
                {notChecked.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          )}
          {unjudged.length > 0 && (
            <p class="unjudged">
              {(/^(?:en|hi)/i.test(info.language) ? t.unsure : t.unjudged)(
                unjudged.map((c: CheckId) => checkName(c, language)).join(', '),
              )}
            </p>
          )}
          {skipped.includes('LANG-2') && <p class="unjudged">{t.apart}</p>}
        </div>
        {!plain && (
          <dl class="fields">
            {headlineElsewhere && (
              <>
                <dt>{t.headline}</dt>
                <dd lang={info.language} dir="auto">
                  {words('headline')}
                </dd>
              </>
            )}
            <dt>{t.area}</dt>
            <dd lang={info.language} dir="auto">
              {shownAreas.map(({ a, k }) => (
                <div key={k}>
                  {value(`area${k}`)}
                  {spotsOn(`height${k}`).length > 0 && (
                    <span class="heightrow">
                      {' '}
                      {t.height}: {a.altitude ? words(`height${k}`) : ''}
                    </span>
                  )}
                </div>
              ))}
              {areas.length > shownAreas.length && <div>{t.moreAreas(areas.length - shownAreas.length)}</div>}
            </dd>
            <dt>{t.todo}</dt>
            <dd lang={info.language} dir="auto" class="prewrap">
              {phone.source === 'headline+instruction' && !spotsOn('instruction').length
                ? info.instruction
                : value('instruction')}
            </dd>
            <dt>{t.starts}</dt>
            <dd>{moment(info.onset ?? info.effective ?? alert.sent)}</dd>
            <dt>{t.ends}</dt>
            <dd>{moment(info.expires, 'expires')}</dd>
            <dt>{t.label}</dt>
            <dd>
              {info.languageDeclared ? words('language') : moment(undefined, 'language')}{' '}
              <span class="soft">{known && languageName(info.language, language)}</span>
            </dd>
            {info.senderName && (
              <>
                <dt>{t.from}</dt>
                <dd>{info.senderName}</dd>
              </>
            )}
            {info.description && phone.source !== 'description' && (
              <>
                <dt>{t.description}</dt>
                <dd lang={info.language} dir="auto" class="long">
                  {spotsOn('description').length ? (
                    words('description')
                  ) : (
                    <details>
                      <summary>{info.description.replace(/\s+/g, ' ').slice(0, 60)}…</summary>
                      {info.description}
                    </details>
                  )}
                </dd>
              </>
            )}
          </dl>
        )}
      </div>
      <svg class={fresh ? 'ink fresh' : 'ink'} aria-hidden="true">
        {drawing?.strokes
          .filter((s) => s.leader || s.id !== boxed)
          .map((s, k) => (
            <path
              key={`${s.id}${k}`}
              d={s.d}
              pathLength={1}
              class={`${s.leader ? 'leader' : ''} ${sorted.find((r) => r.id === s.id)?.state === 'stet' ? 'dotted' : ''}`}
            />
          ))}
      </svg>
      {verdict.left > 0 && (
        <p class="onpaper">
          <span>
            <b>{t.not}.</b> {notChecked.join(' ')}
          </span>
        </p>
      )}
      {verdict.others.length > 0 && (
        <p class="onpaper">
          {t.printOthers(
            verdict.others.map((o) => t.printOther(props.names[o.info] ?? '', o.left)).join('; '),
          )}
        </p>
      )}
      <p class="onpaper">
        <b class="poster">{t.printTitle}</b>
        <span>{t.printRules('0.1.0')}</span>
        <span>{t.printName} ______________________</span>
        <span>{t.printTime} ______________</span>
      </p>
    </section>
  );
}

/** What the foot of a sheet with nothing left on it says. It never calls the alert clean while another language is not. */
export function footing(
  verdict: Verdict,
  block: number,
  names: readonly string[],
  fileOdd: boolean,
  t: Words,
): string[] {
  const here = names[block] ?? '';
  const waiting = verdict.others.filter((o) => o.left > 0);
  const blind = verdict.others.filter((o) => o.left === 0 && o.skipped > 0);
  const lines: string[] = [];
  if (waiting.length) {
    const others = waiting.map((o) => t.inLanguage(o.left, names[o.info] ?? '')).join(', ');
    lines.push(`${verdict.stood ? t.nothingLeftIn(here) : t.nothingIn(here)} ${others}${t.fullStop}`);
    if (verdict.skipped) lines.push(t.partlyIn(verdict.skipped, here));
  } else if (verdict.stood) {
    lines.push(t.letStand(verdict.stood));
    if (verdict.skipped) lines.push(t.partlyHere(verdict.skipped));
  } else if (fileOdd) lines.push(t.cleanWords);
  else if (verdict.skipped) lines.push(t.partly(verdict.skipped));
  else if (blind.length) lines.push(t.nothingIn(here));
  else lines.push(t.clean(verdict.apply));
  if (fileOdd && !lines.includes(t.cleanWords)) lines.push(t.fileOdd);
  return [...lines, ...blind.map((o) => t.partlyIn(o.skipped, names[o.info] ?? ''))];
}

/** The gap in the field it came from. On the phone view the positions can be shifted by the text before the field. */
function ownWords(mark: Mark, info: Info, phone: PhoneView): { text: string; from: number; to: number } {
  const text =
    mark.field === 'phone'
      ? phone.text
      : mark.field === 'area'
        ? (info.areas[mark.area ?? 0]?.desc ?? '')
        : (info[mark.field as 'headline' | 'description' | 'instruction'] ?? '');
  return { text, from: mark.from, to: mark.to };
}

function surfaceOfEdit(edit: Omit<Edit, 'info'>): Surface {
  if (edit.field === 'area') return `area${edit.area ?? 0}`;
  if (edit.field === 'altitude' || edit.field === 'ceiling') return `height${edit.area ?? 0}`;
  return edit.field === 'headline' ? 'phone' : edit.field;
}

const MOST_FAULTS = 4;

function Status({ reading, alert, t, language }: Pick<SheetProps, 'reading' | 'alert' | 't' | 'language'>) {
  const lines = [...reading.faults, ...reading.notices];
  return (
    <div class="status">
      <p>
        {reading.kind === 'text'
          ? alert.infos.length > 1
            ? t.plainTwo(alert.infos.length)
            : t.plain
          : reading.validCap
            ? t.valid
            : reading.schemaValid
              ? t.ruled(reading.faults.length)
              : t.invalid(reading.faults.length)}
        {alert.status && alert.status !== 'Actual' && reading.kind === 'cap'
          ? ` ${t.statusSays(alert.status)}`
          : ''}
      </p>
      {lines.length > 0 && (
        <>
          {language === 'hi' && <p class="soft">{t.english}</p>}
          <ul lang="en">
            {lines.slice(0, MOST_FAULTS).map((f) => (
              <li key={`${f.code}${f.path}${f.line}`}>
                {f.line > 0 && <b>{wordsForLine(f.line)} </b>}
                {f.message}
              </li>
            ))}
          </ul>
          {lines.length > MOST_FAULTS && (
            <details>
              <summary>{t.moreFaults(lines.length - MOST_FAULTS)}</summary>
              <ul lang="en">
                {lines.slice(MOST_FAULTS, 200).map((f) => (
                  <li key={`${f.code}${f.path}${f.line}`}>
                    {f.line > 0 && <b>{wordsForLine(f.line)} </b>}
                    {f.message}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}

const wordsForLine = (line: number): string => `Line ${line}.`;
