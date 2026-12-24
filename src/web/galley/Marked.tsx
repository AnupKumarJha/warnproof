/** Text with pencil spots in it. Every marked stretch is wrapped so that its place on the page can be measured. */
import type { ComponentChildren, VNode } from 'preact';
import type { Part } from '../../core/index.ts';
import type { Spot } from './marks.ts';

export interface Field {
  id: string;
  value: string;
  label: string;
  onInput: (value: string) => void;
  onEnter: () => void;
}

interface Props {
  text: string;
  spots: readonly Spot[];
  /** The mark whose note is open. */
  open?: string | undefined;
  /** Where the network starts a new message. */
  cuts?: readonly Part[];
  cutLabel?: (n: number) => string;
  /** A text box standing in one of the gaps. */
  field?: Field | undefined;
}

// Control characters have no shape. Show that something is there instead of hiding it.
// biome-ignore lint/suspicious/noControlCharactersInRegex: these are the characters being looked for
const visible = (text: string): string => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '\uFFFD');

export function Marked({ text, spots, open, cuts = [], cutLabel, field }: Props) {
  const starts = cuts.slice(1).map((p) => p.from);
  const edges = [...new Set([0, text.length, ...starts, ...spots.flatMap((s) => [s.from, s.to])])].sort(
    (a, b) => a - b,
  );
  const out: ComponentChildren[] = [];

  const gap = (s: Spot, words: string): VNode =>
    field && field.id === s.id ? (
      <span class="slot" data-m={s.id} key={`f${s.id}`}>
        <input
          aria-label={field.label}
          placeholder={field.label}
          value={field.value}
          size={Math.max(8, field.value.length + 1)}
          onInput={(e) => field.onInput(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') field.onEnter();
          }}
        />
      </span>
    ) : (
      <span class={`gap${open === s.id ? ' on' : ''}`} data-m={s.id} key={`g${s.id}`}>
        {words || ' '}
      </span>
    );

  edges.forEach((from, k) => {
    const part = starts.indexOf(from);
    if (part >= 0 && from > 0)
      out.push(
        <span class="cut" key={`c${from}`} aria-hidden="true">
          {cutLabel ? cutLabel(part + 2) : ''}
        </span>,
      );
    for (const s of spots) if (s.from === from && s.to === from) out.push(gap(s, ''));
    const to = edges[k + 1];
    if (to === undefined) return;
    const words = text.slice(from, to);
    const over = spots.filter((s) => s.from <= from && s.to >= to);
    if (!over.length) {
      out.push(visible(words));
      return;
    }
    const first = over[0] as Spot;
    // The first piece of the marked words carries the text box. The rest of them is what it replaces.
    if (over.some((s) => field?.id === s.id)) {
      const s = over.find((o) => field?.id === o.id) as Spot;
      if (s.from === from) out.push(gap(s, words));
    } else if (!words.trim()) out.push(gap(first, ' '));
    else
      out.push(
        <mark
          key={`m${from}`}
          data-m={over.map((s) => s.id).join(' ')}
          class={`${over.some((s) => s.sign === 'ring') ? 'ringed' : ''} ${over.some((s) => s.id === open) ? 'on' : ''}`}
          aria-describedby={over.map((s) => `note-${s.id}`).join(' ')}
        >
          {visible(words)}
        </mark>,
      );
  });
  return <>{out}</>;
}
