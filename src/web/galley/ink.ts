/**
 * The blue pencil. Works out where every sign, leader and margin note goes. Knows nothing of the page: it takes
 * rectangles and returns SVG paths, so it can be tested without a browser.
 */
export type Sign = 'caret' | 'ring' | 'wave' | 'line' | 'dots' | 'none';

export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Anchor {
  id: string;
  sign: Sign;
  /** One rectangle per printed line of the marked words. Empty when the note is about nothing in particular. */
  rects: Rect[];
  noteHeight: number;
}

export interface Margin {
  left: number;
  top: number;
  /** Distance from the top of a note to the middle of its first line. */
  firstLine: number;
}

export interface Drawing {
  strokes: { id: string; d: string; leader: boolean }[];
  /** Top of every note, measured from the top of the margin. */
  tops: Map<string, number>;
  /** Height the margin needs. */
  height: number;
}

const SAME_LINE = 12;
const NOTE_GAP = 14;
const LONGEST_DROP = 150;

const n = (x: number): number => Math.round(x * 10) / 10;

/** One loop per printed line. Where the words run on to another line, the loop is left open on that side. */
function ring(r: Rect, openLeft: boolean, openRight: boolean): string {
  const y = (r.top + r.bottom) / 2;
  const h = Math.min(17, (r.bottom - r.top) / 2 + 1);
  const l = r.left - 4;
  const R = r.right + 4;
  if (openLeft)
    return `M${n(l + 2)} ${n(y - h)} C${n(R - 8)} ${n(y - h - 2)} ${n(R + 3)} ${n(y - h + 3)} ${n(R)} ${n(y)} C${n(R + 1)} ${n(y + h)} ${n(R - 10)} ${n(y + h + 1)} ${n(l + 2)} ${n(y + h)}`;
  if (openRight)
    return `M${n(R - 2)} ${n(y - h)} C${n(l + 10)} ${n(y - h - 2)} ${n(l - 3)} ${n(y - h + 4)} ${n(l)} ${n(y)} C${n(l)} ${n(y + h - 1)} ${n(l + 12)} ${n(y + h + 1)} ${n(R - 2)} ${n(y + h)}`;
  const inset = Math.min(16, (R - l) / 3);
  return `M${n(R - inset)} ${n(y - h + 1)} C${n(l + inset * 1.8)} ${n(y - h - 3)} ${n(l - 2)} ${n(y - h + 5)} ${n(l)} ${n(y + 1)} C${n(l + 1)} ${n(y + h + 1)} ${n(R - inset)} ${n(y + h + 2)} ${n(R)} ${n(y)} C${n(R + 1)} ${n(y - h + 4)} ${n(R - inset * 0.8)} ${n(y - h - 1)} ${n(l + (R - l) * 0.5)} ${n(y - h - 1)}`;
}

function wave(r: Rect): string {
  const steps = Math.max(2, Math.round((r.right - r.left) / 26));
  const w = (r.right - r.left) / steps;
  let d = `M${n(r.left)} ${n(r.bottom)} q${n(w / 2)} 5 ${n(w)} 0`;
  for (let i = 1; i < steps; i++) d += ` t${n(w)} 0`;
  return d;
}

function dots(r: Rect): string {
  let d = '';
  for (let x = r.left + 3; x < r.right; x += 9) d += `M${n(x)} ${n(r.bottom + 2)}h.1`;
  return d;
}

function signOn(sign: Sign, rects: readonly Rect[]): string[] {
  switch (sign) {
    case 'caret':
      return rects.slice(0, 1).map((r) => {
        const x = (r.left + r.right) / 2;
        return `M${n(x - 7)} ${n(r.bottom + 3)} L${n(x)} ${n(r.bottom - 9)} L${n(x + 7)} ${n(r.bottom + 3)}`;
      });
    case 'ring':
      return rects.map((r, k) => ring(r, k > 0, k < rects.length - 1));
    case 'wave':
      return rects.map(wave);
    case 'line':
      return rects.map((r) => `M${n(r.left - 3)} ${n(r.bottom + 1)} L${n(r.right + 3)} ${n(r.bottom)}`);
    case 'dots':
      return rects.map(dots);
    default:
      return [];
  }
}

/** Where the leader leaves the sign, and the height at which it runs to the margin, between two lines of words. */
function leaving(sign: Sign, last: Rect): { x: number; y: number; run: number } {
  if (sign === 'caret') return { x: (last.left + last.right) / 2, y: last.bottom + 4, run: last.bottom + 6 };
  if (sign === 'ring') {
    const half = Math.min(17, (last.bottom - last.top) / 2 + 1);
    return { x: last.right - 6, y: (last.top + last.bottom) / 2 + half, run: last.bottom + 6 };
  }
  return { x: last.right + 6, y: last.bottom, run: last.bottom };
}

/**
 * Lays out the notes and draws everything. `margin` is undefined on a narrow screen, where notes stand under the
 * message and each starts with its own sign, so no leaders are needed.
 */
export function draw(anchors: readonly Anchor[], margin?: Margin): Drawing {
  const strokes: Drawing['strokes'] = [];
  for (const a of anchors)
    for (const d of signOn(a.sign, a.rects)) strokes.push({ id: a.id, d, leader: false });

  const tops = new Map<string, number>();
  if (!margin) return { strokes, tops, height: 0 };

  const lastOf = (a: Anchor): Rect | undefined => a.rects[a.rects.length - 1];
  // Line by line. On one line the mark nearest the margin takes the upper note, so leaders never cross.
  const sorted = [...anchors].sort((a, b) => {
    const [p, q] = [lastOf(a), lastOf(b)];
    if (!p || !q) return Number(!p) - Number(!q);
    return Math.abs(p.bottom - q.bottom) > SAME_LINE ? p.bottom - q.bottom : q.right - p.right;
  });
  let next = 0;
  let line = Number.NEGATIVE_INFINITY;
  let run = Number.NEGATIVE_INFINITY;
  for (const a of sorted) {
    const last = lastOf(a);
    if (!last) {
      tops.set(a.id, next);
      next += a.noteHeight + NOTE_GAP;
      continue;
    }
    const drawn = a.sign !== 'none' && a.sign !== 'dots';
    const from = leaving(a.sign, last);
    // Each further leader on the same printed line runs a little lower.
    if (Math.abs(last.bottom - line) <= SAME_LINE) from.run = Math.max(from.run, run + 7);
    line = last.bottom;
    if (drawn) run = from.run;
    const top = Math.max(from.run - margin.top - margin.firstLine, next);
    tops.set(a.id, top);
    next = top + a.noteHeight + NOTE_GAP;
    const end = top + margin.top + margin.firstLine;
    // An open note pushes the others down. A leader the eye cannot follow is worse than none.
    if (!drawn || end - from.run > LONGEST_DROP) continue;
    const bend = from.run > from.y ? `Q${n(from.x + 1)} ${n(from.run)} ${n(from.x + 9)} ${n(from.run)}` : '';
    strokes.push({
      id: a.id,
      leader: true,
      d: `M${n(from.x)} ${n(from.y)} ${bend} L${n(margin.left - 28)} ${n(from.run)} L${n(margin.left - 7)} ${n(end)}`,
    });
  }
  return { strokes, tops, height: Math.max(0, next - NOTE_GAP) };
}
