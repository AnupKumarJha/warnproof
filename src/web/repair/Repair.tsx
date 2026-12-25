/** The control that mends one mark. Which one is shown depends on what is wrong. */
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useState } from 'preact/hooks';
import {
  type Alert,
  countSms,
  type Edit,
  type Info,
  type InterfaceLanguage,
  inZone,
  isUtc,
  type Mark,
  momentName,
  offsetText,
  type PhoneView,
  plainSwaps,
  zoneName,
} from '../../core/index.ts';
import { isGap } from '../galley/marks.ts';
import type { Words } from '../i18n.ts';
import { type Advice, officialAdvice } from './advice.ts';
import {
  addSentence,
  clockOfEnd,
  endAfter,
  forDateBox,
  fromDateBox,
  OFFSETS,
  phoneWords,
  spanStart,
  untilInEnglish,
} from './edits.ts';

export interface RepairProps {
  mark: Mark;
  alert: Alert;
  info: Info;
  phone: PhoneView;
  plain: boolean;
  t: Words;
  language: InterfaceLanguage;
  /** What is being typed into a gap in the sentence, shared with the box that stands there. */
  typed: string;
  onGap: () => void;
  onEdit: (edit: Omit<Edit, 'info'> & { info?: number }, inserted: string, sender?: string) => void;
  onCompare: () => void;
}

interface AskProps {
  label: string;
  button: string;
  start?: string;
  hint?: string | undefined;
  long?: boolean;
  lang?: string | undefined;
  onUse: (value: string) => void;
}

/** A labelled box and the button that uses what is in it. */
function Ask({ label, button, start = '', hint, long, lang, onUse }: AskProps) {
  const [value, set] = useState(start);
  useEffect(() => set(start), [start]);
  const id = useId();
  const use = () => value.trim() && value.trim() !== start.trim() && onUse(value.trim());
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        use();
      }}
    >
      <label for={id}>
        <span>{label}</span>
        {hint && <small>{hint}</small>}
        {long ? (
          <textarea
            id={id}
            rows={3}
            value={value}
            lang={lang}
            dir="auto"
            onInput={(e) => set(e.currentTarget.value)}
          />
        ) : (
          <input id={id} value={value} lang={lang} dir="auto" onInput={(e) => set(e.currentTarget.value)} />
        )}
      </label>
      <button type="submit">{button}</button>
    </form>
  );
}

function Action({ info, phone, plain, t, onEdit }: RepairProps) {
  const [advice, setAdvice] = useState<Advice>();
  const [start, setStart] = useState(info.instruction);
  const event = info.event || phone.text;
  useEffect(() => {
    let wanted = true;
    officialAdvice(event, info.language).then((a) => {
      if (wanted) setAdvice(a);
    });
    return () => {
      wanted = false;
    };
  }, [event, info.language]);
  const use = (value: string) =>
    plain
      ? onEdit({ field: 'headline', value: addSentence(info.headline, value) }, value)
      : onEdit({ field: 'instruction', value }, value);
  return (
    <>
      <Ask
        label={t.todo}
        hint={t.doHint}
        button={t.useDo}
        start={start}
        long
        lang={info.language}
        onUse={use}
      />
      {advice && start !== advice.text && (
        <div class="advice">
          <p lang={info.language}>“{advice.text}”</p>
          <p>{advice.draft ? t.suggestedDraft : t.suggested}</p>
          <button type="button" onClick={() => setStart(advice.text)}>
            {t.useSuggested}
          </button>
        </div>
      )}
    </>
  );
}

interface FileEndProps {
  info: Info;
  t: Words;
  language: InterfaceLanguage;
  /** Puts the end into the words. Left out when the words are not where they could be replaced. */
  onUse?: ((until: string) => void) | undefined;
  /** The box for typing the words by hand. */
  children: ComponentChildren;
}

/** How far the clock of this device will be from UTC at that moment, in minutes. */
const deviceOffset = (time: string): number => -new Date(inZone(time, 0) ?? '').getTimezoneOffset();

/** A file in UTC does not know the local clock, so the person says what it is and sees the words before using them. */
function LocalEnd({
  time,
  english,
  t,
  language,
  onUse,
}: { time: string; english: boolean } & Omit<FileEndProps, 'info' | 'children'>) {
  const [chosen, choose] = useState('');
  const here = deviceOffset(time);
  const offset = chosen === '' ? undefined : Number(chosen);
  const local = offset === undefined ? undefined : inZone(time, offset);
  const until = english && offset !== undefined ? untilInEnglish(time, offset) : undefined;
  const name = (minutes: number) => (minutes ? `UTC${offsetText(minutes)}` : t.sameAsUtc);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (until) onUse?.(until);
      }}
    >
      <label>
        <span>{onUse ? t.hoursFile : t.localClock}</span>
        <small>{t.fileInUtc(momentName(time, language))}</small>
        <select value={chosen} onChange={(e) => choose(e.currentTarget.value)}>
          <option value="">{t.chooseClock}</option>
          {Number.isNaN(here) || <option value={here}>{t.thisDevice(name(here))}</option>}
          {OFFSETS.filter((minutes) => minutes !== here).map((minutes) => (
            <option value={minutes} key={minutes}>
              {name(minutes)}
            </option>
          ))}
        </select>
      </label>
      <p role="status">
        {local && (until && onUse ? t.hoursFileAbout(until) : t.localEnd(momentName(local, language)))}
      </p>
      {onUse && (
        <button type="submit" aria-disabled={!until}>
          {t.useUntil}
        </button>
      )}
    </form>
  );
}

/** "The file is right": its end goes into the words, by the clock of the people who read them. */
function FileEnd({ info, t, language, onUse, children }: FileEndProps) {
  const time = info.expires;
  const english = /^en/i.test(info.language);
  const use = english ? onUse : undefined;
  if (time && isUtc(time) && inZone(time, 0))
    return (
      <>
        <LocalEnd key={time} {...{ time, english, t, language }} onUse={use} />
        {!use && children}
      </>
    );
  const until = time && use && untilInEnglish(time);
  if (!until) return <>{children}</>;
  return (
    <button type="button" onClick={() => use(until)}>
      {t.hoursFile}
      <small>
        {t.hoursFileAbout(until)} ({zoneName(time)})
      </small>
    </button>
  );
}

function Hours({ mark, alert, info, phone, t, language, onEdit }: RepairProps) {
  const stated = Number(mark.values.stated);
  const end = endAfter(info, alert.sent, stated);
  const words = phoneWords(info, phone);
  const from = mark.field === words.field ? spanStart(words.value, mark.from) : -1;
  return (
    <>
      {end && (
        <button type="button" onClick={() => onEdit({ field: 'expires', value: end }, end)}>
          {t.hoursText(stated)}
          <small>{t.hoursTextAbout(momentName(end, language))}</small>
        </button>
      )}
      <FileEnd
        {...{ info, t, language }}
        onUse={
          from < 0
            ? undefined
            : (until) =>
                onEdit(
                  {
                    field: words.field,
                    value: words.value.slice(0, from) + until + words.value.slice(mark.to),
                  },
                  until,
                )
        }
      >
        <FieldText {...{ mark, info, phone, t, onEdit }} />
      </FileEnd>
    </>
  );
}

/** "until 23:00" or the end in the file: whichever is right replaces the other. */
function Clock({ mark, info, phone, t, language, onEdit }: RepairProps) {
  const { stated = '' } = mark.values;
  const text = mark.field === 'phone' ? phone.text : String(info[mark.field as 'headline'] ?? '');
  return (
    <>
      {stated && (
        <button
          type="button"
          onClick={() => onEdit({ field: 'expires', value: String(stated) }, String(stated))}
        >
          {t.wordsRight}
          <small>{t.hoursTextAbout(momentName(String(stated), language))}</small>
        </button>
      )}
      <FileEnd
        {...{ info, t, language }}
        onUse={(until) =>
          onEdit({ field: mark.field, value: text.slice(0, mark.from) + until + text.slice(mark.to) }, until)
        }
      >
        <FieldText {...{ mark, info, phone, t, onEdit }} />
      </FileEnd>
    </>
  );
}

/** Two languages, two ends: one of them goes into both. */
function Ends({ mark, alert, info, t, language, onEdit }: RepairProps) {
  // The same mark stands on both sheets, so "the other one" depends on which of them is open.
  const other = alert.infos[mark.info === info.index ? (mark.with ?? -1) : mark.info];
  const [here, there] = [info.expires, other?.expires];
  return (
    <>
      {other && there && (
        <button type="button" onClick={() => onEdit({ field: 'expires', value: there }, '')}>
          {t.bothEnd(momentName(there, language))}
        </button>
      )}
      {other && here && (
        <button
          type="button"
          onClick={() => onEdit({ info: other.index, field: 'expires', value: here }, here)}
        >
          {t.bothEnd(momentName(here, language))}
        </button>
      )}
    </>
  );
}

/** The words of the field the mark is in, which need not be the ones on the phone. */
function FieldText(props: Pick<RepairProps, 'mark' | 'info' | 'phone' | 't' | 'onEdit'>) {
  const { mark, info, t, onEdit } = props;
  if (mark.field !== 'description' && mark.field !== 'instruction') return <PhoneText {...props} />;
  const { field } = mark;
  return (
    <Ask
      label={t[field === 'instruction' ? 'todo' : 'description']}
      button={t.useWords}
      start={info[field]}
      long
      lang={info.language}
      onUse={(value) => onEdit({ field, value }, value)}
    />
  );
}

function PhoneText({ info, phone, t, onEdit }: Pick<RepairProps, 'info' | 'phone' | 't' | 'onEdit'>) {
  const words = phoneWords(info, phone);
  return (
    <Ask
      label={t.words}
      button={t.useWords}
      start={words.value}
      long
      lang={info.language}
      onUse={(value) => onEdit({ field: words.field, value }, value)}
    />
  );
}

function Swaps(props: RepairProps) {
  const { info, phone, t, onEdit } = props;
  const words = phoneWords(info, phone);
  const { text, swapped } = plainSwaps(words.value);
  const count = swapped.reduce((sum, s) => sum + s.count, 0);
  if (!count) return <PhoneText {...props} />;
  return (
    <button type="button" onClick={() => onEdit({ field: words.field, value: text }, '')}>
      {t.swap(count)}
      <small>{t.swapSaves(phone.sms.parts.length, countSms(plainSwaps(phone.text).text).parts.length)}</small>
    </button>
  );
}

export function Repair(props: RepairProps) {
  const { mark, alert, info, phone, t, typed, onGap, onEdit, onCompare } = props;
  const words = phoneWords(info, phone);
  if (isGap(mark)) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onGap();
        }}
      >
        <p>{t.typeAbove}</p>
        <button type="submit" aria-disabled={!typed.trim()}>
          {t.put}
        </button>
      </form>
    );
  }
  const area = mark.area ?? 0;
  switch (mark.reason) {
    case 'area.missing':
    case 'area.empty':
    case 'area.count':
    case 'area.generic':
    case 'area.only-in-text':
      return (
        <Ask
          label={t.area}
          hint={t.areaHint}
          button={t.useArea}
          onUse={(value) => onEdit({ field: 'area', area, value }, value)}
        />
      );
    case 'height.feet': {
      const { feet, n } = mark.values;
      return (
        <button
          type="button"
          onClick={() => onEdit({ field: 'altitude', area, value: String(feet) }, String(feet))}
        >
          {t.writeHeight(Number(feet), Number(n))}
        </button>
      );
    }
    case 'hours.differ':
      return <Hours {...props} />;
    case 'clock.differ':
      return <Clock {...props} />;
    case 'ends.differ':
      return <Ends {...props} />;
    case 'time.impossible':
    case 'date.past':
      return <FieldText {...props} />;
    case 'do.none':
    case 'do.general':
    case 'do.not-needed':
    case 'do.said-none':
    case 'do.unread':
      return <Action {...props} />;
    case 'do.absent': {
      const action = info.instruction && info.instruction.length <= 300 ? info.instruction : mark.quote;
      return (
        <>
          <button
            type="button"
            onClick={() => onEdit({ field: words.field, value: addSentence(words.value, action) }, action)}
          >
            {t.addToPhone}
          </button>
          <PhoneText {...props} />
        </>
      );
    }
    case 'sender.unsigned':
    case 'sender.none':
      return (
        <Ask
          label={t.sender}
          button={t.addSender}
          start={''}
          hint={info.senderName || undefined}
          onUse={(value) => onEdit({ field: words.field, value: `${value}: ${words.value}` }, value, value)}
        />
      );
    case 'code.unknown':
    case 'code.script': {
      const code = String(mark.values.suggest ?? '');
      return code ? (
        <button type="button" onClick={() => onEdit({ field: 'language', value: code }, code)}>
          {t.useCode(code)}
        </button>
      ) : null;
    }
    case 'chars.forcing':
      return <Swaps {...props} />;
    case 'end.missing':
    case 'end.before-sent':
    case 'end.before-start': {
      const like = clockOfEnd(info, alert.sent);
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const value = String(new FormData(e.currentTarget).get('end') ?? '');
            if (value) onEdit({ field: 'expires', value: fromDateBox(value, like) }, value);
          }}
        >
          <label>
            <span>{t.endsAt(zoneName(like))}</span>
            {isUtc(like) && <small>{t.endsAtUtc}</small>}
            <input type="datetime-local" name="end" defaultValue={forDateBox(like)} />
          </label>
          <button type="submit">{t.useEnd}</button>
        </form>
      );
    }
    case 'slots.differ':
    case 'numbers.differ':
    case 'do.one-language':
      return (
        <button type="button" onClick={onCompare}>
          {t.compare}
        </button>
      );
    case 'hazard.none':
    case 'time.none':
    case 'text.no-place':
    case 'text.only-in-area':
    case 'do.late':
    case 'block.empty':
    case 'length.messages':
    case 'length.broadcast':
      return <PhoneText {...props} />;
    default:
      return null;
  }
}
