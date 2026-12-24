/** A plain keypad phone with a small screen, because that is where most messages end up. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PhoneView } from '../../core/index.ts';
import type { Words } from '../i18n.ts';
import { fontFor, HEIGHT, lastTop, layOut, type Page, paint, WIDTH } from './screen.ts';

const KEYS = [
  ['1', ''],
  ['2', 'abc'],
  ['3', 'def'],
  ['4', 'ghi'],
  ['5', 'jkl'],
  ['6', 'mno'],
  ['7', 'pqrs'],
  ['8', 'tuv'],
  ['9', 'wxyz'],
  ['*', ''],
  ['0', ''],
  ['#', ''],
] as const;

export function Keypad({ phone, t }: { phone: PhoneView; t: Words }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [page, setPage] = useState<Page>();
  const [top, setTop] = useState(0);
  const { text, parts } = phone.sms;

  useEffect(() => {
    let wanted = true;
    const { font } = fontFor(text);
    // The letters have to be there before they are turned into pixels.
    Promise.all([document.fonts.load(font, text || 'a'), document.fonts.load('600 11px Anek', '1/2')])
      .catch(() => [])
      .then(() => {
        const g = canvas.current?.getContext('2d', { willReadFrequently: true });
        if (!wanted || !g) return;
        setTop(0);
        setPage(layOut(g, text, text ? parts : []));
      });
    return () => {
      wanted = false;
    };
  }, [text, parts]);

  useEffect(() => {
    const g = canvas.current?.getContext('2d', { willReadFrequently: true });
    if (g && page) paint(g, page, top, parts.length);
  }, [page, top, parts.length]);

  const end = page ? lastTop(page) : 0;
  const move = (by: number) => setTop((now) => Math.max(0, Math.min(end, now + by)));
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    move(e.key === 'ArrowDown' ? 1 : -1);
  };

  return (
    <div class="handset">
      <div class="ear" />
      <div class="glass">
        <canvas
          ref={canvas}
          width={WIDTH}
          height={HEIGHT}
          role="img"
          aria-label={`${t.screenLabel}: ${text}`}
        />
      </div>
      <div class="rocker">
        <i />
        <span>
          <button
            type="button"
            aria-label={t.up}
            aria-disabled={top === 0}
            onClick={() => move(-1)}
            onKeyDown={onKeyDown}
          >
            <svg viewBox="0 0 20 12" aria-hidden="true">
              <path d="M3 9l7-6 7 6" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={t.down}
            aria-disabled={top >= end}
            onClick={() => move(1)}
            onKeyDown={onKeyDown}
          >
            <svg viewBox="0 0 20 12" aria-hidden="true">
              <path d="M3 3l7 6 7-6" />
            </svg>
          </button>
        </span>
        <i />
      </div>
      <div class="keys" aria-hidden="true">
        {KEYS.map(([digit, small]) => (
          <span key={digit}>
            {digit}
            <small>{small}</small>
          </span>
        ))}
      </div>
    </div>
  );
}
