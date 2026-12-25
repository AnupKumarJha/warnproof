/** The parts of the site that decide something: where the pencil goes, what a repair changes, and the rule examples. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import examples from '../data/rewrite/examples.json';
import {
  type Alert,
  applyEdits,
  compareRewrite,
  findActions,
  proofreadAlert,
  REWRITE_NOTES,
  readAlert,
} from '../src/core/index.ts';
import { type Result, totals } from '../src/proof/harness.ts';
import { type Anchor, draw, type Rect } from '../src/web/galley/ink.ts';
import { putIn } from '../src/web/galley/marks.ts';
import { runExamples } from '../src/web/pages/examples.ts';
import { pieces } from '../src/web/pages/pieces.ts';
import { WORDS } from '../src/web/pages/rewrite-words.ts';
import { HINDI_ADVICE, officialAdvice } from '../src/web/repair/advice.ts';
import { addSentence, fromDateBox, spanStart, untilInEnglish, withTwins } from '../src/web/repair/edits.ts';

describe('the examples on the rules page', () => {
  for (const shot of runExamples())
    it(`${shot.check} is marked as written and clear once mended`, () => {
      expect(shot.mark).toBeDefined();
      if (shot.check !== 'LANG-3') expect(shot.goodMarked).toBe(false);
    });
});

describe('the rewrite page', () => {
  for (const { id, text } of examples.rewrites) {
    it(`cuts both texts of the example "${id}" without losing a letter`, () => {
      const { facts, official, rewrite } = compareRewrite(examples.official.text, text);
      for (const [side, whole] of [
        ['official', official.text],
        ['rewrite', rewrite.text],
      ] as const) {
        const cut = pieces(whole, facts, side);
        expect(cut.map((p) => p.words).join('')).toBe(whole);
        for (const [n, fact] of facts.entries())
          for (const span of fact[side])
            expect(
              cut
                .filter((p) => p.of.includes(n) && p.from >= span.from && p.from < span.to)
                .map((p) => p.words)
                .join(''),
            ).toBe(whole.slice(span.from, span.to));
      }
    });
    it(`names the example "${id}" in both languages`, () => {
      expect(WORDS.en.names[id]).toHaveLength(2);
      expect(WORDS.hi.names[id]).toHaveLength(2);
    });
  }
});

describe('the real case at the top of the rewrite page', () => {
  const { official, rewrites } = examples.real;
  const wrong = rewrites[0] as (typeof rewrites)[number];
  const study = (path: string) => readFileSync(`study/rewrites/${path}`, 'utf8').trim();
  it('is an alert of the study and the reply of a model to it, word for word', () => {
    expect(study('prompts/A/27.txt').endsWith(`\n\n${official.text}`)).toBe(true);
    expect(study('replies/A/gpt-6-luna/27.reply.txt')).toBe(wrong.text);
    const sent = JSON.parse(study('alerts.json')).find((a: { n: string }) => a.n === '27');
    expect([official.event, official.sent, official.onset, official.ends]).toEqual([
      sent.event,
      sent.sent,
      sent.onset,
      sent.ends,
    ]);
  });
  it('was over in the words of the AI before the alert was sent, and began after it in the alert', () => {
    expect(wrong.text).toContain('from 5 p.m. Tuesday until 8 a.m. Wednesday');
    const local = (time: string) =>
      new Date(time).toLocaleString('en-US', {
        timeZone: 'America/Denver',
        weekday: 'long',
        hour: 'numeric',
      });
    expect([wrong.onset, wrong.ends].map(local)).toEqual(['Tuesday 5 PM', 'Wednesday 8 AM']);
    expect([official.onset, official.ends].map(local)).toEqual(['Wednesday 5 PM', 'Thursday 8 AM']);
    expect(Date.parse(wrong.ends)).toBeLessThan(Date.parse(official.sent));
    expect(Date.parse(official.onset)).toBeGreaterThan(Date.parse(official.sent));
  });
  it('is marked at both hours', () => {
    const mend = compareRewrite(official.text, wrong.text).facts.filter((f) => f.weight === 'mend');
    expect(mend.map((f) => `${f.kind} ${f.outcome}`).sort()).toEqual(['end changed', 'start changed']);
  });
});

describe('what the rewrite page promises', () => {
  const words = (w: typeof WORDS.en) =>
    `${w.intro} ${w.short} ${w.spanish} ${Object.values(w.names).join(' ')}`;
  it('says that the rules miss some and mark some for nothing, in both languages', () => {
    expect(WORDS.en.intro).toMatch(/They miss some, and they mark some things that are fine\./);
    expect(WORDS.hi.intro).toMatch(/छूट जाते हैं.*ठीक बातों पर भी/);
    expect(REWRITE_NOTES.en.limits).toMatch(
      /^The rules miss some changes, and they mark some things that are fine\./,
    );
    expect(REWRITE_NOTES.hi.limits).toMatch(/^नियमों से कुछ बदलाव छूट जाते हैं/);
    expect(words(WORDS.en)).not.toMatch(/\b(each|every) (one|change|difference)\b|\bnever\b/);
  });
  it('says of each example what the comparison says of it', () => {
    const of = (id: string) => {
      const text = examples.rewrites.find((r) => r.id === id)?.text ?? '';
      return compareRewrite(examples.official.text, text).facts;
    };
    const kinds = (id: string, weight: string) =>
      [
        ...new Set(
          of(id)
            .filter((f) => f.weight === weight)
            .map((f) => `${f.kind} ${f.outcome}`),
        ),
      ].sort();
    // "Nothing is false": no fact to mend. The official text says "possible", and so does the example.
    expect(kinds('vague', 'mend')).toEqual([]);
    expect(examples.rewrites.find((r) => r.id === 'vague')?.text).toMatch(/^Freezing weather is possible/);
    // "An hour, a number and a place changed too, and a phone number was added."
    expect(kinds('level', 'mend')).toEqual([
      'amount changed',
      'contact not in the official text',
      'end changed',
      'level changed',
      'place not in the official text',
    ]);
    // The Spanish example is marked, so the page may not say that no Spanish word ever is.
    expect(kinds('spanish', 'mend')).toEqual(['level changed']);
  });
});

it('a phone stores the test alerts only when the proof page is opened', () => {
  const folder = mkdtempSync(join(tmpdir(), 'warnproof-'));
  try {
    const page = '<!doctype html><html><head></head><body></body></html>';
    const files = {
      'index.html': page,
      'newsroom.mp4': 'a film is only fetched by who wants to see it',
      'proof.html': page,
      'assets/app-1.js': '1',
      'assets/ai-rewrites-Zz.js': '3',
      'assets/us-alerts-Xy_9.js': '2',
    };
    for (const [name, text] of Object.entries({ ...files, '../package.json': '{"name":"warnproof"}' })) {
      mkdirSync(dirname(join(folder, 'dist', name)), { recursive: true });
      writeFileSync(join(folder, 'dist', name), text);
    }
    execFileSync(process.execPath, [resolve('scripts/service-worker.mjs')], { cwd: folder });
    const worker = readFileSync(join(folder, 'dist/sw.js'), 'utf8');
    const list = (name: string) => JSON.parse(worker.match(new RegExp(`${name} = (\\[.*\\]);`))?.[1] ?? '[]');
    expect(list('FILES')).toEqual(['./assets/app-1.js', './index.html', './offline.js', './proof.html']);
    expect(list('LATE')).toEqual(['./assets/ai-rewrites-Zz.js', './assets/us-alerts-Xy_9.js']);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

describe('repairs', () => {
  it('puts a word into a gap with one space on each side', () => {
    const text = 'on all of the roads near  in next 3 hours';
    expect(putIn(text, 24, 26, ' Patna ')).toBe('on all of the roads near Patna in next 3 hours');
    expect(putIn('near .', 5, 5, 'Patna')).toBe('near Patna.');
    expect(putIn('[PLACE]: flood', 0, 7, 'Patna')).toBe('Patna: flood');
  });
  it('replaces the small words before a span of hours too', () => {
    const text = 'fog in the next 3 hours';
    expect(text.slice(0, spanStart(text, text.indexOf('next')))).toBe('fog ');
  });
  it('writes an end time in words, in the time zone of the file', () => {
    expect(untilInEnglish('2026-07-04T03:05:00+05:30')).toBe('until 3:05 am on 4 July');
    expect(untilInEnglish('2026-12-24T12:05:00+05:30')).toBe('until 12:05 pm on 24 December');
    expect(untilInEnglish('2026-12-24T00:00:00+05:30')).toBe('until 12:00 am on 24 December');
    expect(fromDateBox('2026-12-24T09:00', '2026-12-23T21:10:00+05:30')).toBe('2026-12-24T09:00:00+05:30');
  });
  it('closes the sentence before it adds one', () => {
    expect(addSentence('Call 112', 'Stay indoors.')).toBe('Call 112. Stay indoors.');
    expect(addSentence('कोहरा है', 'घर में रहें।')).toBe('कोहरा है। घर में रहें।');
  });
});

describe('a new end time', () => {
  const both = (a: string, b: string): Alert => {
    const block = (language: string, end: string) =>
      `<info><language>${language}</language><category>Met</category><event>Rain</event><urgency>Expected</urgency>` +
      `<severity>Severe</severity><certainty>Likely</certainty><expires>${end}</expires><headline>Rain</headline></info>`;
    const xml =
      '<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2"><identifier>a</identifier><sender>b</sender>' +
      '<sent>2026-12-10T19:00:00-00:00</sent><status>Actual</status><msgType>Alert</msgType><scope>Public</scope>' +
      `${block('en', a)}${block('hi', b)}</alert>`;
    return readAlert(xml).alert as Alert;
  };
  const NEW = '2026-12-11T03:00:00-00:00';
  const change = { info: 0, field: 'expires', value: NEW } as const;
  const OLD = '2026-12-11T01:00:00-00:00';

  it('goes into every language that had the same one', () => {
    const alert = both(OLD, OLD);
    const after = applyEdits(alert, withTwins(alert, change));
    expect(after.infos.map((i) => i.expires)).toEqual([NEW, NEW]);
    expect(proofreadAlert(after, { kind: 'cap' }).marks.filter((m) => m.reason === 'ends.differ')).toEqual(
      [],
    );
  });
  it('leaves a language that already said something else', () => {
    const alert = both(OLD, '2026-12-11T02:00:00-00:00');
    expect(withTwins(alert, change)).toEqual([change]);
  });
});

describe('the advice on offer', () => {
  it('gives short Hindi sentences that are orders and stay a draft', async () => {
    for (const text of HINDI_ADVICE) {
      expect(
        findActions(text, 'hi')?.some((a) => a.kind === 'action'),
        text,
      ).toBe(true);
      for (const sentence of text.split('।')) expect(sentence.trim().split(/\s+/).length).toBeLessThan(16);
    }
    expect(await officialAdvice('अचानक बाढ़', 'hi')).toMatchObject({ draft: true });
    expect(await officialAdvice('Flash Flood Warning', 'en')).toMatchObject({ draft: false });
    expect(await officialAdvice('Dense Fog', 'en')).toBeUndefined();
  });
});

describe('the totals the proof page writes for scripts', () => {
  it('count a crash as a failure', () => {
    const result = (verdict: string) => ({ verdict }) as Result;
    expect(totals(['match', 'match', 'differs', 'fail', 'error'].map(result))).toEqual({
      total: 5,
      match: 2,
      differs: 1,
      fail: 2,
    });
  });
});

describe('the pencil', () => {
  type Point = [number, number];
  const points = (d: string): Point[] => {
    const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    return Array.from({ length: n.length / 2 }, (_, k) => [n[2 * k] as number, n[2 * k + 1] as number]);
  };
  const side = (a: Point, b: Point, c: Point) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const cross = (a: Point, b: Point, c: Point, d: Point) =>
    side(a, b, c) * side(a, b, d) < -1e-6 && side(c, d, a) * side(c, d, b) < -1e-6;

  const LINE = 54;
  const word = fc.record({
    line: fc.nat(9),
    slot: fc.nat(5),
    sign: fc.constantFrom('caret', 'ring', 'wave', 'line'),
  });
  it('never lets two leaders cross', () => {
    fc.assert(
      fc.property(fc.uniqueArray(word, { selector: (w) => `${w.line}/${w.slot}`, maxLength: 7 }), (words) => {
        const anchors = words.map((w, k): Anchor => {
          const rect: Rect = {
            left: 44 + w.slot * 80,
            right: 90 + w.slot * 80,
            top: w.line * LINE,
            bottom: w.line * LINE + 36,
          };
          return { id: String(k), sign: w.sign as Anchor['sign'], rects: [rect], noteHeight: 54 };
        });
        const { strokes, tops } = draw(anchors, { left: 580, top: 0, firstLine: 14 });
        const leaders = strokes.filter((s) => s.leader).map((s) => points(s.d).slice(-3));
        for (const [i, a] of leaders.entries())
          for (const b of leaders.slice(i + 1))
            for (const k of [0, 1])
              for (const m of [0, 1])
                expect(cross(a[k] as Point, a[k + 1] as Point, b[m] as Point, b[m + 1] as Point)).toBe(false);
        const sorted = [...tops.values()].sort((a, b) => a - b);
        for (let k = 1; k < sorted.length; k++)
          expect((sorted[k] as number) - (sorted[k - 1] as number)).toBeGreaterThanOrEqual(54);
      }),
    );
  });
  it('draws no leader on a narrow screen', () => {
    const a: Anchor = {
      id: 'a',
      sign: 'ring',
      rects: [{ left: 0, right: 40, top: 0, bottom: 30 }],
      noteHeight: 40,
    };
    expect(draw([a]).strokes.map((s) => s.leader)).toEqual([false]);
  });
});
