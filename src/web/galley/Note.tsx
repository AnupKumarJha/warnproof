/** One pencil note in the margin. It opens in place to show why, the rule and the repair. */
import type { ComponentChildren } from 'preact';
import { type Explanation, explain, type InterfaceLanguage, type Mark } from '../../core/index.ts';
import type { Words } from '../i18n.ts';
import type { Sign } from './ink.ts';

export type NoteState = 'open' | 'closed' | 'stet' | 'mended';

const SIGNS: Partial<Record<Sign, string>> = {
  caret: 'M5 20L12 5L19 20',
  ring: 'M18 4C4 0 1 8 2 13C3 24 24 24 24 12C24 5 16 3 11 4',
  wave: 'M1 20q6 5 12 0t12 0',
  line: 'M2 20L24 19',
};

export function SignMark({ sign }: { sign: Sign }) {
  const d = SIGNS[sign];
  return (
    <svg class="sign" viewBox="0 0 26 26" aria-hidden="true">
      {d && <path d={d} />}
    </svg>
  );
}

interface Props {
  id: string;
  mark: Mark;
  sign: Sign;
  state: NoteState;
  number: number;
  of: number;
  language: InterfaceLanguage;
  t: Words;
  top?: number | undefined;
  /** False for a note about the whole message, which gets no leader. */
  anchored: boolean;
  onToggle: () => void;
  onStet: () => void;
  children?: ComponentChildren;
}

export function Note({
  id,
  mark,
  sign,
  state,
  number,
  of,
  language,
  t,
  top,
  anchored,
  onToggle,
  onStet,
  children,
}: Props) {
  const said: Explanation = explain(mark, language);
  const gone = state === 'stet' || state === 'mended';
  return (
    <li
      class={`note ${state}`}
      data-note={id}
      data-sign={anchored ? sign : 'none'}
      style={top === undefined ? undefined : { top: `${top}px` }}
    >
      <SignMark sign={gone ? 'none' : sign} />
      <button
        type="button"
        class="say"
        id={`note-${id}`}
        aria-expanded={gone ? undefined : state === 'open'}
        onClick={state === 'stet' ? onStet : state === 'mended' ? undefined : onToggle}
        disabled={state === 'mended'}
        title={state === 'stet' ? t.undoFine : undefined}
      >
        <span class="vh">
          {state === 'mended' ? `${t.mended}. ` : `${t.markOf(number, of, t[mark.weight])} `}
        </span>
        <span class="words">{said.note}</span>
        {gone && (
          <span class="after" aria-hidden={state === 'mended'}>
            {' '}
            {state === 'stet' ? t.stet : t.mended}
          </span>
        )}
        {state === 'stet' && <span class="vh">. {t.undoFine}</span>}
      </button>
      {state === 'open' && (
        <div class="unfold">
          <p class="detail">
            <b>
              {t[mark.weight]}
              {language === 'hi' ? ':' : '.'}
            </b>{' '}
            {said.detail}
          </p>
          <div class="repair">
            {children}
            <button type="button" class="quiet" onClick={onStet}>
              {t.fine}
            </button>
          </div>
          <p>
            <b>{t.why}</b> {said.why}
          </p>
          {said.rule.url && (
            <p class="rule">
              <b>{t.rule}</b> <q lang="en">{said.rule.text}</q>{' '}
              <a href={`./rules#${mark.check}`}>
                <span lang="en">{said.rule.where}</span>
              </a>
            </p>
          )}
        </div>
      )}
    </li>
  );
}
