/** Draws a message the way a 120 by 160 pixel screen would: every pixel fully on or fully off. */
import type { Part } from '../../core/index.ts';

export const WIDTH = 120;
export const HEIGHT = 160;
const TOP = 16;
const INK = [0x1a, 0x23, 0x13] as const;
const GLASS = [0xb8, 0xc9, 0xa3] as const;

type Row = { text: string; part: number } | { cut: true; part: number };

export interface Page {
  rows: Row[];
  rtl: boolean;
  font: string;
  lineHeight: number;
  /** Pixels darker than this are switched on. */
  threshold: number;
}

const DEVANAGARI = /[\u0900-\u097f]/;
const RIGHT_TO_LEFT = /[\u0590-\u08ff]/;
const ASCII = /^[\x20-\x7e]*$/;
const CUT_HEIGHT = 7;

export function fontFor(text: string): Pick<Page, 'font' | 'lineHeight' | 'threshold'> {
  if (DEVANAGARI.test(text)) return { font: '500 14px Anek, sans-serif', lineHeight: 18, threshold: 160 };
  // biome-ignore lint/suspicious/noControlCharactersInRegex: the whole of Latin-1 counts as Latin
  if (/^[\u0000-\u024f\u2000-\u206f\u20a0-\u20bf]*$/.test(text))
    return { font: '500 13px Anek, sans-serif', lineHeight: 15, threshold: 150 };
  return { font: '14px system-ui, sans-serif', lineHeight: 18, threshold: 150 };
}

type Pen = CanvasRenderingContext2D;

/** Whole pixels per letter, so that equal letters look equal, and one width for all digits. */
function advance(g: Pen, letter: string): number {
  return Math.max(2, Math.round(g.measureText(/\d/.test(letter) ? '0' : letter).width));
}

function widthOf(g: Pen, text: string): number {
  if (!ASCII.test(text)) return g.measureText(text).width;
  let sum = 0;
  for (const letter of text) sum += advance(g, letter);
  return sum;
}

const letters = (text: string): string[] => {
  const cut = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  return Array.from(cut.segment(text), (s) => s.segment);
};

/** Breaks each message into lines. A word wider than the screen is broken between letters. */
export function layOut(g: Pen, text: string, parts: readonly Part[]): Page {
  const look = fontFor(text);
  g.font = look.font;
  const room = WIDTH - 6;
  const rows: Row[] = [];
  parts.forEach((p, k) => {
    if (k > 0) rows.push({ cut: true, part: k });
    for (const paragraph of text.slice(p.from, p.to).split('\n')) {
      let line = '';
      for (const word of paragraph.split(/( +)/)) {
        if (widthOf(g, line + word) <= room) {
          line += word;
          continue;
        }
        if (line.trim()) rows.push({ text: line, part: k });
        line = '';
        for (const letter of letters(word.trimStart())) {
          if (widthOf(g, line + letter) > room && line) {
            rows.push({ text: line, part: k });
            line = '';
          }
          line += letter;
        }
      }
      rows.push({ text: line, part: k });
    }
  });
  return { rows, rtl: RIGHT_TO_LEFT.test(text), ...look };
}

const heightOf = (page: Page, row: Row): number => ('cut' in row ? CUT_HEIGHT : page.lineHeight);

/** The furthest the screen can scroll and still be full. */
export function lastTop(page: Page): number {
  let left = HEIGHT - TOP - 2;
  let k = page.rows.length;
  while (k > 0 && left >= heightOf(page, page.rows[k - 1] as Row)) {
    left -= heightOf(page, page.rows[k - 1] as Row);
    k--;
  }
  return k;
}

function write(g: Pen, page: Page, text: string, y: number): void {
  if (page.rtl) {
    g.direction = 'rtl';
    g.textAlign = 'right';
    g.fillText(text, WIDTH - 3, y);
    return;
  }
  g.direction = 'ltr';
  g.textAlign = 'left';
  if (!ASCII.test(text)) {
    g.fillText(text, 3, y);
    return;
  }
  let x = 3;
  for (const letter of text) {
    const w = advance(g, letter);
    // A narrow 1 sits in the middle of the space every digit gets.
    const inset = /\d/.test(letter) ? Math.round((w - g.measureText(letter).width) / 2) : 0;
    g.fillText(letter, x + inset, y);
    x += w;
  }
}

export function paint(g: Pen, page: Page, top: number, parts: number): void {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.fillStyle = '#000';
  g.textBaseline = 'alphabetic';
  const end = lastTop(page);
  const first = page.rows[top];
  g.font = '600 11px Anek, sans-serif';
  g.direction = 'ltr';
  g.textAlign = 'left';
  let x = 3;
  for (const letter of `${(first?.part ?? 0) + 1}/${Math.max(1, parts)}`) {
    const w = letter === '/' ? 5 : 7;
    g.fillText(letter, x + Math.round((w - g.measureText(letter).width) / 2), 11);
    x += w;
  }
  g.font = page.font;
  let y = TOP;
  for (let k = top; k < page.rows.length; k++) {
    const row = page.rows[k] as Row;
    const h = heightOf(page, row);
    if (y + h > HEIGHT - 1) break;
    if ('text' in row) write(g, page, row.text, y + h - 4);
    y += h;
  }

  const picture = g.getImageData(0, 0, WIDTH, HEIGHT);
  const p = picture.data;
  for (let i = 0; i < p.length; i += 4) {
    const on = (p[i] as number) < page.threshold;
    [p[i], p[i + 1], p[i + 2]] = on ? INK : GLASS;
  }
  g.putImageData(picture, 0, 0);

  // Straight lines and arrows are set pixel by pixel, after the letters.
  g.fillStyle = `rgb(${INK.join()})`;
  g.fillRect(0, 14, WIDTH, 1);
  const arrow = (up: boolean, at: number) => {
    for (let i = 0; i < 4; i++) g.fillRect(at + 3 - i, up ? 5 + i : 8 - i, 1 + 2 * i, 1);
  };
  if (top > 0) arrow(true, WIDTH - 22);
  if (top < end) arrow(false, WIDTH - 11);
  y = TOP;
  for (let k = top; k < page.rows.length; k++) {
    const h = heightOf(page, page.rows[k] as Row);
    if (y + h > HEIGHT - 1) break;
    if ('cut' in (page.rows[k] as Row))
      for (let dot = 3; dot < WIDTH - 3; dot += 4) g.fillRect(dot, y + 3, 2, 1);
    y += h;
  }
}
