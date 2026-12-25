/**
 * Did the warning survive the rewrite? Compares an official alert with what somebody is about to publish and says for
 * each fact whether it was kept. Rules only. It never says that a rewrite is right: it cannot know.
 */
import { findActions, judgedLanguage } from '../actions/index.ts';
import { primary } from '../language.ts';
import type { FileFault } from '../types.ts';
import { normaliseLines } from '../xml.ts';
import { type AmountSaid, amountsSaid, inBase, type Match, matches } from './amounts.ts';
import { type ContactSaid, contactsSaid } from './contacts.ts';
import { fold, overlaps, spanOf, without } from './fold.ts';
import { type Force, forceOf } from './force.ts';
import {
  covers,
  LEVELS,
  type LevelSaid,
  type LevelWords,
  levelsEnglish,
  levelsHindi,
  levelsSpanish,
  SPANISH,
  sameDanger,
} from './levels.ts';
import { meaningOf, momentOf, relate, within } from './moments.ts';
import { notesIn } from './notes.ts';
import { languageOf, type Official, readOfficial } from './official.ts';
import { isNamed, knownWords, sharedNames, strangePlaces, wordsIn } from './places.ts';
import { dayOf, FURTHER_NOTICE, hasDay, type TimeSaid, timesSaid } from './said.ts';
import { sentenceAt } from './sentences.ts';
import {
  FACT_KINDS,
  type Fact,
  type FactKind,
  type FactOutcome,
  type Reach,
  type RewriteOptions,
  type RewriteReport,
  type Span,
} from './types.ts';

const HOUR = 3_600_000;
const WEIGHT: Record<FactOutcome, Fact['weight']> = {
  kept: undefined,
  changed: 'mend',
  'less exact': 'ask',
  'left out': 'ask',
  'not in the official text': 'mend',
};

function fact(
  kind: FactKind,
  outcome: FactOutcome,
  reason: string,
  official: readonly Span[],
  rewrite: readonly Span[],
  values: Fact['values'] = {},
  weight = WEIGHT[outcome],
): Fact {
  const plain = ({ from, to, text }: Span): Span => ({ from, to, text });
  return {
    kind,
    outcome,
    ...(weight ? { weight } : {}),
    reason,
    official: official.filter((s) => s.to > s.from).map(plain),
    rewrite: rewrite.map(plain),
    values,
  };
}

/* Levels */

/** The levels that a text says are in force. */
const inForce = (text: string, l: LevelSaid, language: string): boolean =>
  forceOf(text, l, language) === 'in force';
/** The same kind of alert: the same level, and a danger in common when both name one. */
const sameAlert = (a: LevelSaid, b: LevelSaid): boolean =>
  a.level === b.level &&
  (!a.hazard.length || !b.hazard.length || a.hazard.some((h) => b.hazard.includes(h) && h !== 'weather'));

/** Words that speak of the alert without naming it: "It is in effect until ...". */
const ABOUT_ALERT =
  /\b(?:in effect|in force|it (?:runs|lasts|ends|expires|remains|stays|is lifted)|vigente|vigencia|en vigor)\b|लागू/;
/** "Rain falling across the Flood Watch through Thursday evening" speaks of the rain. */
const AS_A_PLACE = /\b(?:across|within|inside|outside|over|during|near)\s+(?:(?:the|this|our)\s+)?$/;
/** Where a new thought begins, so that a second "until" may speak of something else. */
const NEW_THOUGHT = /[,;—–]|\s-\s|\b(?:so|but|while|and|y|pero)\b/;
const SAME_ALERT_GOES_ON = /\b(?:for|in|then|now|later|extended|or|para|en)\b/;

/**
 * The times that say how long the alert itself lasts. "A warning is in effect until Thursday morning. Put off travel
 * until Friday." has one, and the second "until" must not stand in for it. Empty when no time is tied to the alert.
 */
function tied(times: readonly TimeSaid[], text: string, levels: readonly LevelSaid[]): TimeSaid[] {
  const out: { time: TimeSaid; sentence: Span }[] = [];
  for (const time of times) {
    const sentence = sentenceAt(text, time.from);
    const named = levels.filter((l) => {
      if (l.from < sentence.from || l.to > sentence.to) return false;
      if (l.to <= time.from) return !AS_A_PLACE.test(fold(text.slice(Math.max(0, l.from - 16), l.from)));
      // "Until Thursday morning, a warning ..." is about the warning. "... through Saturday, and the warning ..." is not.
      return !/[;—–]|\b(?:and|but|so|y|pero)\b/.test(fold(text.slice(time.to, l.from)));
    });
    if (!named.length && !ABOUT_ALERT.test(fold(sentence.text))) continue;
    const first = out.find((o) => o.sentence.from === sentence.from)?.time;
    const between = first && fold(text.slice(first.to, time.from));
    const apart =
      between &&
      NEW_THOUGHT.test(between) &&
      !SAME_ALERT_GOES_ON.test(between) &&
      !named.some((l) => first && l.from >= first.to && l.to <= time.from);
    if (!apart) out.push({ time, sentence });
  }
  return out.map((o) => o.time);
}

/** Whose time is it? "For the Flood Watch, from Friday morning": the last level named before it in the sentence. */
function alertOf(t: TimeSaid, text: string, levels: readonly LevelSaid[]): LevelSaid | undefined {
  const before = levels.filter((l) => l.to <= t.from).at(-1);
  if (!before) return undefined;
  return /[.!?](?:\s|$)|\.{3}|\n\s*(?:\n|\*)/.test(
    text.slice(before.to, t.from).replace(/\b[ap]\.m\./gi, 'xm'),
  )
    ? undefined
    : before;
}

const levelsIn = (text: string, language: string): (LevelSaid & { general?: boolean })[] => {
  const tag = primary(language);
  return tag === 'es'
    ? levelsSpanish(text)
    : tag === 'hi'
      ? [...levelsHindi(text), ...levelsEnglish(text)]
      : levelsEnglish(text);
};

/** The levels of the official text whose danger words fit best. With none in common, all of them. */
function rivals(said: LevelSaid, official: readonly LevelSaid[]): readonly LevelSaid[] {
  const shared = (o: LevelSaid) => o.hazard.filter((h) => said.hazard.includes(h)).length;
  const best = Math.max(0, ...official.map(shared));
  return best ? official.filter((o) => shared(o) === best) : official;
}

function levelFacts(official: Official, text: string, language: string, words?: LevelWords): Fact[] {
  const named = levelsIn(official.event, 'en').map((l) => ({ ...l, from: 0, to: 0 }));
  const inText = levelsIn(official.text, official.language).filter((l) =>
    inForce(official.text, l, official.language),
  );
  const all = [...named, ...inText];
  const main = all.find((l) => l.level !== 'Alert') ?? all[0];
  const isPlace = (words: string) => official.places.some((p) => isNamed(p, wordsIn(words)));
  const judged = levelsIn(text, language).map((level) => ({
    level,
    force: forceOf(text, level, language, isPlace),
  }));
  const withForce = (force: Force) => judged.filter((j) => j.force === force).map((j) => j.level);
  const said = withForce('in force');
  if (!main) {
    const strong = said.filter((l) => l.level !== 'Alert' && !l.word);
    return strong.length
      ? [
          fact('level', 'not in the official text', 'level.none', [], strong, {
            said: strong[0]?.level ?? '',
          }),
        ]
      : [];
  }
  const where = inText.filter((l) => l.level === main.level);
  const values = { level: main.level };
  // "No tornado watch is in effect" and "the watch was lifted" say the opposite of the alert. Not when it says so itself.
  const gone = levelsIn(official.text, official.language).some((l) =>
    ['over', 'denied'].includes(forceOf(official.text, l, official.language)),
  );
  const itself = (l: LevelSaid) => [main, ...named].some((own) => speaksOf(l, own, primary(language)));
  const against = (force: Force) => (gone ? [] : withForce(force).filter(itself));
  const [denied, over] = [against('denied'), against('over')];
  /** "No watch is in effect for Mobile County": a place of the alert, so no other mention of the watch makes up for it. */
  const here = denied.some((l) => {
    const [before, after] = [text.slice(0, l.from), text.slice(l.to)];
    const cut = /[.!?;,:\n]|\b(?:but|and|while|though|pero|y|mientras)\b/i;
    return isPlace(`${before.split(cut).at(-1)} ${after.split(cut)[0]}`);
  });
  if (here || !said.some(itself)) {
    if (denied.length) return [fact('level', 'changed', 'level.denied', where, denied, values)];
    if (over.length) return [fact('level', 'changed', 'level.over', where, over, values)];
  }
  const facts = levelsKept(official, main, all, where, said, language, words);
  return denied.length
    ? [...facts, fact('level', 'not in the official text', 'level.denied-too', [], denied, values, 'ask')]
    : facts;
}

/** Does a word of the rewrite, in any of the three languages, stand for the alert itself? */
function speaksOf(l: LevelSaid, main: LevelSaid, tag: string): boolean {
  if (tag !== 'es' && l.level === 'Alert' && (!l.hazard.length || l.hazard.join() === 'weather')) return true;
  if (tag === 'es' && l.word)
    return (
      sameDanger(l.hazard, main.hazard) &&
      (l.word === 'alerta' || (SPANISH[l.word]?.uses ?? []).some((u) => covers(u, main.level, main.hazard)))
    );
  if (tag === 'hi' && (l as { general?: boolean }).general) return true;
  return sameAlert(l, main);
}

/** What became of the level in a rewrite that does not speak against the alert. */
function levelsKept(
  official: Official,
  main: LevelSaid,
  all: readonly LevelSaid[],
  where: readonly Span[],
  said: readonly LevelSaid[],
  language: string,
  words?: LevelWords,
): Fact[] {
  const values = { level: main.level };
  if (!said.length) return [fact('level', 'left out', 'level.left', where, [], values)];
  if (primary(language) === 'es' && primary(official.language) !== 'es')
    return words?.[main.level]
      ? ownLevel(official, main, all, where, said, words)
      : [spanishLevel(main, where, said)];
  if (primary(language) === 'hi' && primary(official.language) !== 'hi') {
    const exact = said.filter((l) => !(l as { general?: boolean }).general || l.level === main.level);
    const same = exact.filter((l) => l.level === main.level);
    if (same.length) return [fact('level', 'kept', 'level.kept', where, same, values)];
    if (exact.length)
      return [
        fact('level', 'changed', 'level.changed', where, exact, { ...values, said: exact[0]?.text ?? '' }),
      ];
    if (main.level === 'Warning') return [fact('level', 'kept', 'level.kept', where, said, values)];
    return [
      fact('level', 'less exact', 'level.general', where, said, { ...values, word: said[0]?.text ?? '' }),
    ];
  }
  const fits = (l: LevelSaid) => rivals(l, all).some((o) => o.level === l.level);
  const kept = said.filter((l) => l.level === main.level && fits(l));
  const odd = said.filter((l) => l.level !== 'Alert' && !fits(l));
  const out: Fact[] = [];
  const oddValues = {
    ...values,
    said: odd[0]?.level ?? '',
    hazard: rivals(odd[0] ?? main, all)[0]?.level ?? main.level,
  };
  if (kept.length) {
    out.push(fact('level', 'kept', 'level.kept', where, kept, values));
    if (odd.length) out.push(fact('level', 'not in the official text', 'level.other', where, odd, oddValues));
  } else if (odd.length) {
    const against = rivals(odd[0] as LevelSaid, all).filter((o) => o.to > o.from);
    out.push(
      fact('level', 'changed', 'level.changed', against.length ? against : where, odd, {
        ...oddValues,
        level: oddValues.hazard,
      }),
    );
  } else if (said.every((l) => l.level === 'Alert'))
    out.push(fact('level', 'less exact', 'level.alert', where, said, values));
  else out.push(fact('level', 'left out', 'level.left', where, said, values));
  return out;
}

/** The newsroom has settled its words. So its list decides: its word for this level, its word for another one, or a word that is not on it. */
function ownLevel(
  official: Official,
  main: LevelSaid,
  all: readonly LevelSaid[],
  where: readonly Span[],
  said: readonly LevelSaid[],
  words: LevelWords,
): Fact[] {
  const own = words[main.level] ?? '';
  const meant = (l: LevelSaid) => LEVELS.find((level) => words[level] === l.word);
  const values = { level: main.level, own };
  const about = (l: LevelSaid) => ({ ...values, word: l.word ?? '', said: meant(l) ?? '' });
  const like = (l: LevelSaid) => said.filter((o) => o.word === l.word);
  const right = said.filter((l) => l.word === own);
  /** Its word for a level that the official text does not give for this danger. */
  const other = said.find(
    (l) =>
      meant(l) &&
      meant(l) !== main.level &&
      sameDanger(l.hazard, main.hazard) &&
      !all.some((o) => o.level === meant(l)),
  );
  if (right.length) {
    const kept = fact('level', 'kept', 'level.own', where, right, { ...values, word: own });
    // "Monitor the latest forecasts and warnings" names no alert, in neither language.
    const spoken = other && fold(official.text).includes((meant(other) ?? '').toLowerCase().slice(0, 6));
    return other && !spoken
      ? [
          kept,
          fact('level', 'not in the official text', 'level.own-too', [], like(other), about(other), 'ask'),
        ]
      : [kept];
  }
  if (other) return [fact('level', 'changed', 'level.own-other', where, like(other), about(other))];
  const stray = said.find((l) => !meant(l));
  if (stray) return [fact('level', 'less exact', 'level.own-none', where, like(stray), about(stray))];
  // Its word for another alert of the official text, which may or may not be the one that is meant.
  const [first] = said;
  return first ? [fact('level', 'left out', 'level.own-other', where, like(first), about(first))] : [];
}

/** Spanish has no agreed words for the levels, so the fact says which agency uses the word for what. */
function spanishLevel(main: LevelSaid, where: readonly Span[], said: readonly LevelSaid[]): Fact {
  const uses = (l: LevelSaid) => SPANISH[l.word ?? '']?.uses ?? [];
  const fits = said.filter((l) => uses(l).some((use) => covers(use, main.level, main.hazard)));
  const shown = fits.length
    ? fits
    : said.filter((l) => l.word !== 'alerta').length
      ? said.filter((l) => l.word !== 'alerta')
      : said;
  const word = shown[0]?.word ?? '';
  const values = { level: main.level, word, hazard: main.hazard.join(' ') };
  const same = shown.filter((l) => l.word === word);
  if (word === 'alerta' && !fits.length)
    return fact('level', 'less exact', 'level.spanish-alerta', where, same, values);
  if (!fits.length) return fact('level', 'changed', 'level.spanish-other', where, same, values);
  // "Advertencia" is a Warning for one agency and an Advisory for another, so somebody should look.
  const divided = (SPANISH[word]?.uses ?? []).some(([, level]) => level !== main.level);
  return fact(
    'level',
    'kept',
    divided ? 'level.spanish-divided' : 'level.spanish',
    where,
    same,
    values,
    divided ? 'ask' : undefined,
  );
}

/* Times */

interface Judged {
  outcome: 'kept' | 'less exact' | 'changed';
  reason: string;
}
function judgeTime(said: TimeSaid, official: TimeSaid, { setting }: Official): Judged {
  switch (relate(said, official, setting)) {
    case 'same':
      return { outcome: 'kept', reason: 'kept' };
    case 'finer':
      return { outcome: 'less exact', reason: 'finer' };
    case 'wider':
      return { outcome: 'less exact', reason: 'wider' };
    case 'dayless':
      return { outcome: 'less exact', reason: 'dayless' };
    case 'zone':
      return { outcome: 'changed', reason: 'zone' };
    case 'day':
      // "From 5 p.m. until 4 a.m. Friday": the right hour, and only the reader's guess is on another day.
      if (said.role === 'start' && said.inferred) return { outcome: 'less exact', reason: 'dayless' };
      // "Thursday: gale warning until 6 a.m." may mean the Friday.
      if (
        said.front &&
        said.role !== 'start' &&
        !said.partner &&
        relate(moved(said, 1), official, setting) === 'same'
      )
        return { outcome: 'less exact', reason: 'dayless' };
      return { outcome: 'changed', reason: 'day' };
    default:
      return { outcome: 'changed', reason: 'clock' };
  }
}
const moved = (t: TimeSaid, days: number): TimeSaid => ({ ...t, ...dayOf(t, days) });
const RANK = { kept: 0, 'less exact': 1, changed: 2 } as const;
/** Of two ways to be different, the one that says more: the same clock in another zone, the same clock on another day. */
const TELLS = ['kept', 'dayless', 'wider', 'finer', 'zone', 'day', 'clock'];

function best(said: readonly TimeSaid[], official: Official, targets: readonly TimeSaid[]) {
  let found: (Judged & { said: TimeSaid; target: TimeSaid }) | undefined;
  for (const t of said)
    for (const target of targets) {
      const judged = judgeTime(t, target, official);
      const better =
        !found ||
        RANK[judged.outcome] < RANK[found.outcome] ||
        (judged.outcome === found.outcome && TELLS.indexOf(judged.reason) < TELLS.indexOf(found.reason));
      if (better) found = { ...judged, said: t, target };
    }
  return found;
}

/** All the words of the official text that give the same moment, for marking. */
const saying = (official: Official, target: TimeSaid, role: TimeSaid['role']): TimeSaid[] => {
  const same = official.times.filter(
    (t) =>
      t === target ||
      (t.role !== 'issued' &&
        relate(t, target, official.setting) === 'same' &&
        (t.minutes !== undefined || target.minutes === undefined)),
  );
  const inRole = same.filter((t) => t.role === role);
  return inRole.length ? inRole : same;
};

/** A time for the explanation when no words of the official text give it: "2026-12-25T03:00-07:00". */
const written = (t: TimeSaid): string => {
  if (t.text) return t.text;
  const zone = t.zones?.[0] ?? 0;
  const two = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const m = t.minutes?.[0] ?? 0;
  return `${t.year}-${two(t.month ?? 0)}-${two(t.day ?? 0)}T${two(m / 60)}:${two(m % 60)}:00${zone < 0 ? '-' : '+'}${two(zone / 60)}:${two(zone % 60)}`;
};

function timeFacts(official: Official, text: string, language: string): Fact[] {
  const said = timesSaid(text);
  const levels = levelsIn(text, language);
  const { times, setting } = official;
  const out: Fact[] = [];
  const used = new Set<TimeSaid>();
  const textEnds = times.filter((t) => t.role === 'end');
  const open = [...fold(official.text).matchAll(FURTHER_NOTICE)].map((m) =>
    spanOf(official.text, m.index, m.index + m[0].length),
  );
  const openSaid = [...fold(text).matchAll(FURTHER_NOTICE)].map((m) =>
    spanOf(text, m.index, m.index + m[0].length),
  );

  // The end of the event: from its own field, else from the first words that give one, else the end of the message.
  const mainEnd =
    official.ends ??
    textEnds.find((t) => t.minutes && t.day) ??
    textEnds[0] ??
    (open.length ? undefined : official.expires);
  const mainStart = startOf(official, mainEnd);
  // One text for several alerts gives each its own hours. Those of another alert are no version of this one.
  const both = primary(language) === 'en' && primary(official.language) === 'en';
  const theirs = both ? levelsEnglish(official.text) : [];
  const ours = both ? levelsEnglish(text) : [];
  const alert = both
    ? (levelsEnglish(official.event)[0] ?? theirs.find((l) => inForce(official.text, l, 'en')))
    : undefined;
  const ofAnother = (t: TimeSaid): boolean => {
    const about = alert && alertOf(t, text, ours);
    if (!alert || !about || sameAlert(about, alert)) return false;
    return ours.some((l) => sameAlert(l, alert)) || theirs.some((l) => sameAlert(l, about));
  };

  /** "High Surf Advisory" says nothing about the hours of a Rip Current Statement. A wrong level for the same danger does. */
  const ofThisDanger = (l: LevelSaid): boolean =>
    !alert?.hazard.length || !l.hazard.length || l.hazard.some((h) => alert.hazard.includes(h));

  /** A time of another part of the official alert: not the one compared in other words, and not another alert's. */
  const elsewhere = (t: TimeSaid, main: TimeSaid): boolean => {
    if (t === main || ['same', 'dayless'].includes(relate(t, main, setting))) return false;
    const about = alert && alertOf(t, official.text, theirs);
    return !alert || !about || sameAlert(about, alert);
  };
  const compare = (kind: 'end' | 'start', main: TimeSaid, others: readonly TimeSaid[]) => {
    const mine = said.filter((t) => t.role === kind && !used.has(t) && !ofAnother(t));
    const about = tied(mine, text, levels.filter(ofThisDanger));
    const found = best(about.length ? about : mine, official, [main]);
    const at = saying(official, main, kind);
    // "On Friday, ... from 8 a.m.": both pieces are shown.
    const shownSaid = found ? [...(found.said.front ? [found.said.front] : []), found.said] : [];
    const values = {
      official: written(at[0] ?? main),
      said: shownSaid.map((s) => s.text.replace(/[,:]$/, '')).join(' ... '),
    };
    if (found && found.outcome !== 'changed') {
      used.add(found.said);
      for (const t of mine) if (judgeTime(t, main, official).outcome === 'kept') used.add(t);
      out.push(fact(kind, found.outcome, `${kind}.${found.reason}`, at, shownSaid, values));
      return;
    }
    const loose = best(
      said.filter((t) => t.role !== kind && t.minutes && !ofAnother(t)),
      official,
      [main],
    );
    if (!found && loose?.outcome === 'kept') {
      used.add(loose.said);
      out.push(fact(kind, 'kept', `${kind}.kept`, at, [loose.said], { ...values, said: loose.said.text }));
      return;
    }
    if (!found) {
      if (kind === 'end' && openSaid.length) {
        out.push(
          fact('end', 'changed', 'end.open', at, openSaid, { ...values, said: openSaid[0]?.text ?? '' }),
        );
        return;
      }
      // The official words, when they give the time less exactly than the file does.
      const loosely = at.some((t) => t.text)
        ? at
        : times.filter((t) => t.role === kind && relate(t, main, setting) === 'wider');
      const shown = loosely.length ? loosely : at;
      out.push(
        fact(kind, 'left out', `${kind}.left`, shown, [], { ...values, official: written(shown[0] ?? main) }),
      );
      return;
    }
    // The end of another part of the same alert, or the end of the message, is no invention.
    const other = found.reason === 'zone' ? undefined : best(about.length ? about : mine, official, others);
    if (other && other.outcome !== 'changed' && other.reason !== 'finer') {
      used.add(other.said);
      const message = other.target === official.expires;
      const reason = message ? `${kind}.message` : `${kind}.other`;
      out.push(
        fact(kind, message ? 'changed' : 'left out', reason, at, [other.said], {
          ...values,
          said: other.said.text,
        }),
      );
      return;
    }
    // One text for two alerts, and a sentence that names neither: the hours of the other alert are no wrong hours of this one.
    const unnamed = mine.filter((t) => t.minutes || hasDay(t)).filter((t) => !tied([t], text, ours).length);
    const theirOwn =
      alert &&
      best(
        unnamed,
        official,
        times.filter(
          (t) => t.role === kind && hasDay(t) && !['same', 'dayless'].includes(relate(t, main, setting)),
        ),
      );
    if (found.reason !== 'zone' && theirOwn?.outcome === 'kept') {
      used.add(theirOwn.said);
      out.push(
        fact(kind, 'left out', `${kind}.other`, at, [theirOwn.said], { ...values, said: theirOwn.said.text }),
      );
      return;
    }
    used.add(found.said);
    out.push(fact(kind, 'changed', `${kind}.${found.reason}`, at, shownSaid, values));
  };

  const from = setting.sent;
  const until = mainEnd && momentOf(mainEnd, setting);
  const fields = [official.ends, official.expires, official.starts, official.sent].filter(
    (t) => t !== undefined,
  );
  const covered = (t: TimeSaid): boolean =>
    from !== undefined && until !== undefined
      ? within(t, from, until, setting)
      : from === undefined || t.offset?.[0] === 0;
  /** Marine forecasts go by days, ".FRI NIGHT...N winds 20 kt": a day that has its line may be named. */
  const forecast = new Set(
    [...fold(official.text).matchAll(/(?:^|\n)\.(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/g)].map((m) =>
      ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[1] as string),
    ),
  );
  const foretold = (t: TimeSaid): boolean => !t.minutes && t.weekday !== undefined && forecast.has(t.weekday);
  /** Is the time anywhere in the official text, or, for words without a clock, inside the time the alert covers? */
  const known = (t: TimeSaid): boolean => {
    if (foretold(t)) return true;
    // "Mediodía" is noon and midday.
    const midday =
      t.minutes && /^[^\d]*mediod[ií]a/iu.test(t.text)
        ? { ...t, minutes: undefined, part: [10, 14] }
        : undefined;
    if (midday && known(midday as TimeSaid)) return true;
    const fits = (targets: readonly TimeSaid[]) => {
      const match = best([t], official, targets);
      return match !== undefined && match.outcome !== 'changed' && match.reason !== 'finer';
    };
    if (!hasDay(t)) return fits([...times, ...fields]) || !t.minutes;
    if (fits([...times, ...fields].filter(hasDay))) return true;
    // "High tide is at 10:05 AM" names no day, so it cannot vouch for one: "10:05 on Friday" has to lie inside the alert.
    if (t.minutes && !fits(times.filter((o) => o.minutes && !hasDay(o)))) return false;
    return covered(t);
  };

  /** Another "until" than any the official text gives, though the time itself stands there: "until Thursday morning". */
  const ends = [...textEnds, mainEnd].filter((t) => t !== undefined);
  const differs = (t: TimeSaid): boolean =>
    hasDay(t) && !ofAnother(t) && best([t], official, ends)?.outcome === 'changed';

  if (mainEnd)
    compare(
      'end',
      mainEnd,
      [...textEnds, ...(official.expires && official.expires !== mainEnd ? [official.expires] : [])].filter(
        (t) => elsewhere(t, mainEnd),
      ),
    );
  else if (open.length) {
    const given = said.filter((t) => t.role === 'end' && !known(t));
    if (openSaid.length)
      out.push(fact('end', 'kept', 'end.kept', open, openSaid, { official: open[0]?.text ?? '' }));
    else if (given.length) {
      for (const t of given) used.add(t);
      out.push(
        fact('end', 'changed', 'end.notice', open, given, {
          official: open[0]?.text ?? '',
          said: given[0]?.text ?? '',
        }),
      );
    } else out.push(fact('end', 'left out', 'end.left', open, [], { official: open[0]?.text ?? '' }));
  }
  if (mainStart)
    compare(
      'start',
      mainStart,
      times.filter((t) => t.role === 'start' && elsewhere(t, mainStart)),
    );

  for (const t of said) {
    if (used.has(t)) continue;
    // "On Friday, ... from 8 a.m.": the day was compared with the hour it belongs to.
    if (said.some((o) => o.front === t && used.has(o))) continue;
    if (known(t)) {
      if (mainEnd && t.role === 'end' && differs(t) && !foretold(t))
        out.push(fact('end', 'not in the official text', 'end.also', [], [t], { said: t.text }, 'ask'));
      continue;
    }
    const exact = best(
      [t],
      official,
      [...times, ...fields].filter((o) => o.minutes),
    )?.reason;
    const finer = best([t], official, times)?.reason === 'finer' && exact !== 'zone' && exact !== 'day';
    const twin = said.some(
      (o) => o !== t && used.has(o) && o.role === t.role && relate(t, o, setting) === 'same',
    );
    if (twin) continue;
    out.push(
      fact('time', 'not in the official text', finer ? 'time.finer' : 'time.new', [], [t], { said: t.text }),
    );
  }
  return out;
}

/** The start is a fact only while it lies ahead: a warning that is already in force needs no "from". */
function startOf(official: Official, end: TimeSaid | undefined): TimeSaid | undefined {
  const { starts, setting, times } = official;
  const sent = setting.sent;
  if (starts) {
    const moment = momentOf(starts, setting);
    return moment !== undefined && sent !== undefined && moment - sent < HOUR ? undefined : starts;
  }
  const said = times.filter((t) => t.role === 'start');
  const partner =
    said.find((t) => end && t.partner && ['same', 'wider'].includes(relate(t.partner, end, setting))) ??
    said.find((t) => t.minutes) ??
    said.find(hasDay);
  if (!partner) return undefined;
  const stretches = meaningOf(partner, setting).stretches.filter((s) => s.ahead >= -1 && s.ahead < 8);
  return sent !== undefined && stretches.length && stretches.every((s) => s.hi - sent < HOUR)
    ? undefined
    : partner;
}

/* Amounts */

const MATCH_REASON: Record<Match, string> = {
  same: 'amount.kept',
  converted: 'amount.converted',
  rounded: 'amount.rounded',
  rough: 'amount.rough',
};
const MATCHES: Match[] = ['same', 'converted', 'rounded', 'rough'];

/** "15 to 25 mph" is one amount with two numbers. */
function grouped(amounts: readonly AmountSaid[]): AmountSaid[][] {
  const out: AmountSaid[][] = [];
  let open = false;
  for (const a of amounts) {
    if (open) out.at(-1)?.push(a);
    else out.push([a]);
    open = Boolean(a.joined);
  }
  return out;
}
const across = (text: string, group: readonly AmountSaid[]): Span =>
  spanOf(text, group[0]?.from ?? 0, group.at(-1)?.to ?? 0);

/** Units that measure the same kind of thing. "15 ft" of waves has nothing to do with "15 nm" offshore. */
const ALIKE = [
  ['mph', 'km/h', 'm/s', 'kt'],
  ['nm', 'mi', 'km'],
  ['ft', 'yd', 'm', 'in', 'cm', 'mm'],
];
/** "Gusts near 40 mph" are the gusts of 34 knots, and not the storm that moves at 40 knots. */
const ofGusts = (text: string, a: Span): boolean =>
  /(?:gust|rafaga|झोंक)[^.;\n]{0,28}$/u.test(fold(text.slice(Math.max(0, a.from - 40), a.from)));
const IN_BRACKETS =
  /[([]\s*(?:(?:or|about|approximately|around|roughly|some|unos|unas|cerca de|alrededor de|aprox\S*|~|≈)\s*)*$/iu;

function amountFacts(official: Official, text: string, theirs: AmountSaid[], ours: AmountSaid[]): Fact[] {
  const out: Fact[] = [];
  const lengths = lengthsOf(official);
  const counts = new Set([official.places.length, ...(official.setting.year ? [official.setting.year] : [])]);
  const matchOf = (a: AmountSaid): { match: Match; with: AmountSaid[] } | undefined => {
    // "20 below freezing" is not the "20 degrees" of the official text.
    const alike = theirs.filter((b) => !a.against || b.against);
    for (const kind of MATCHES) {
      const found = alike.filter((b) => matches(a, b) === kind);
      if (found.length) return { match: kind, with: found };
    }
    // A number without its unit on one side is still the same number.
    const bare = alike.filter(
      (b) => (a.dimension === 'count' || b.dimension === 'count') && Math.abs(a.value - b.value) < 1e-6,
    );
    return bare.length ? { match: 'same', with: bare } : undefined;
  };
  const given = new Set<string>();
  /** Shown next to an amount that differs, so not listed again as left out. */
  const shownBeside = new Set<string>();
  const key = (b: AmountSaid) => `${b.dimension} ${b.value} ${b.unit}`;
  const sameNumber = (a: AmountSaid): AmountSaid | undefined =>
    theirs.find(
      (b) =>
        b.unit !== a.unit &&
        Math.abs(a.value - b.value) < 1e-6 &&
        ofGusts(official.text, b) === ofGusts(text, a) &&
        ALIKE.some((units) => units.includes(a.unit) && units.includes(b.unit)),
    );
  /** "60 mph" for "60 knots": the number stayed and the unit did not. Another amount that is merely close does not excuse it. */
  const swapped = (a: AmountSaid): AmountSaid | undefined =>
    ofGusts(text, a) && theirs.some((b) => ofGusts(official.text, b) && matches(a, b))
      ? undefined
      : sameNumber(a);
  for (const group of grouped(ours)) {
    const span = across(text, group);
    const found = group.map(matchOf);
    // Every number of the range, and not a conversion in brackets behind the amount itself, "3 to 6 feet (about 1 to 1.8 metres)".
    const others = group.map((a, k) =>
      ['same', 'converted'].includes(found[k]?.match ?? '') ? undefined : swapped(a),
    );
    const other =
      others.every(Boolean) && !IN_BRACKETS.test(text.slice(0, span.from)) ? others[0] : undefined;
    if (other) {
      for (const g of grouped(theirs)) if (g.includes(other)) for (const b of g) shownBeside.add(key(b));
      const theirSpan = across(official.text, grouped(theirs).find((g) => g.includes(other)) ?? [other]);
      out.push(
        fact('amount', 'changed', 'amount.unit', [theirSpan], [span], {
          said: span.text,
          official: theirSpan.text,
        }),
      );
      continue;
    }
    for (const f of found) for (const b of f?.with ?? []) given.add(key(b));
    const lost = group.filter((_, k) => !found[k]);
    if (!lost.length) {
      const worst = MATCHES[Math.max(...found.map((f) => MATCHES.indexOf(f?.match ?? 'same')))] as Match;
      const first = found.find((f) => f?.match === worst)?.with[0];
      const outcome = worst === 'rough' ? 'less exact' : 'kept';
      // "60 mph" is about the 50 knots of one line, and the number of the 60 knots in another. Only the writer knows which was meant.
      const twin =
        ['rounded', 'rough'].includes(worst) &&
        first &&
        group.length === 1 &&
        !IN_BRACKETS.test(text.slice(0, span.from))
          ? sameNumber(group[0] as AmountSaid)
          : undefined;
      if (twin && first) {
        given.add(key(twin));
        const values = { said: span.text, official: first.text, other: twin.text };
        out.push(fact('amount', 'less exact', 'amount.which', [first, twin], [span], values, 'ask'));
        continue;
      }
      out.push(
        fact(
          'amount',
          outcome,
          MATCH_REASON[worst],
          found.flatMap((f) => f?.with.slice(0, 4) ?? []),
          [span],
          { said: span.text, official: first?.text ?? '' },
        ),
      );
      continue;
    }
    if (
      lost.every(
        (a) =>
          a.dimension === 'duration' && lengths.some((h) => Math.abs(h - inBase(a)) <= Math.max(1, h * 0.1)),
      )
    )
      continue;
    if (lost.every((a) => a.dimension === 'count' && counts.has(a.value))) continue;
    // "2.5 feet above flood stage" is a sum. The official text may give the two heights and not the difference.
    const against = group.at(-1)?.against;
    const measured = theirs.some((b) => b.against && b.dimension === group.at(-1)?.dimension);
    if (against && (!measured || lost.some((a) => theirs.some((b) => matches(a, b))))) {
      const pairs = lost.map((a) => apart(a, theirs));
      const [first] = pairs;
      const both = pairs.flatMap((p) => p ?? []).filter((b) => b.to > b.from);
      for (const b of both) given.add(key(b));
      const values = { said: span.text };
      out.push(
        pairs.every(Boolean) && first
          ? fact('amount', 'kept', 'amount.difference', both, [span], {
              ...values,
              official: first[0].text,
              other: first[1].text,
            })
          : fact('amount', 'not in the official text', 'amount.against', [], [span], values, 'ask'),
      );
      continue;
    }
    const kin = theirs.filter(
      (b) =>
        b.dimension === lost[0]?.dimension &&
        b.from < official.area &&
        b.dimension !== 'count' &&
        b.dimension !== 'duration' &&
        comparable(b, lost[0]),
    );
    if (!kin.length) {
      out.push(
        fact(
          'amount',
          'not in the official text',
          lost.every((a) => a.dimension === 'duration') ? 'amount.duration' : 'amount.new',
          [],
          [span],
          { said: span.text },
        ),
      );
      continue;
    }
    const near = [...kin].sort(
      (a, b) => Math.abs(a.value - (lost[0]?.value ?? 0)) - Math.abs(b.value - (lost[0]?.value ?? 0)),
    );
    const shown = grouped(theirs)
      .filter((g) => g.some((b) => b.value === near[0]?.value && b.unit === near[0]?.unit))
      .slice(0, 2);
    const spans = shown.map((g) => across(official.text, g));
    for (const b of shown.flat()) shownBeside.add(key(b));
    out.push(
      fact('amount', 'changed', 'amount.changed', spans, [span], {
        said: span.text,
        official: spans[0]?.text ?? '',
      }),
    );
  }
  const wanted = theirs.filter(
    (b) => b.dimension !== 'count' && b.dimension !== 'duration' && b.from < official.area,
  );
  const all = new Set(wanted.map(key));
  const kept = [...all].filter((k) => given.has(k)).length;
  const missing = wanted.filter((b) => !given.has(key(b)) && !shownBeside.has(key(b)));
  if (missing.length)
    out.push(
      fact(
        'amount',
        'left out',
        kept || shownBeside.size ? 'amount.some' : 'amount.none',
        grouped(missing)
          .slice(0, 12)
          .map((g) => across(official.text, g)),
        [],
        { missing: new Set(missing.map(key)).size, of: all.size },
      ),
    );
  return out;
}

/** Two official amounts that lie as far apart as `a` says. "Below freezing" is counted from 32 °F. */
function apart(a: AmountSaid, theirs: readonly AmountSaid[]): [AmountSaid, AmountSaid] | undefined {
  const known = theirs.filter((b) => b.dimension === a.dimension && !b.against);
  if (a.dimension === 'temperature' && a.against === 'freezing')
    known.push({ ...a, from: 0, to: 0, text: '32 °F', value: 32, unit: '°' });
  const size = (b: AmountSaid) => (b.dimension === 'temperature' ? b.value : inBase(b));
  const slack = (0.5 * 10 ** -a.decimals * inBase(a)) / (a.value || 1);
  for (const [k, b] of known.entries())
    for (const c of known.slice(k + 1))
      if (Math.abs(Math.abs(size(b) - size(c)) - Math.abs(size(a))) <= slack) return [b, c];
  return undefined;
}

/** 4,500 feet of height is no wrong version of 8 inches of snow. */
const comparable = (a: AmountSaid, b: AmountSaid): boolean => {
  if (a.dimension !== 'length') return true;
  const ratio = inBase(a) / inBase(b);
  return ratio > 0.08 && ratio < 12;
};

/** Hours the alert lasts, counted from every start a writer may have in mind. */
function lengthsOf({ ends, expires, starts, sent, times, setting }: Official): number[] {
  const at = (t: TimeSaid | undefined) => (t ? momentOf(t, setting) : undefined);
  const stops = [ends, expires, ...times.filter((t) => t.role === 'end')]
    .map(at)
    .filter((m) => m !== undefined);
  const begins = [starts, sent, ...times.filter((t) => t.role === 'start')]
    .map(at)
    .filter((m) => m !== undefined);
  return stops.flatMap((s) => begins.map((b) => (s - b) / HOUR)).filter((h) => h > 0);
}

/* Places, advice, contacts */

function placeFacts(official: Official, text: string, language: string): Fact[] {
  const { places } = official;
  const out: Fact[] = [];
  const words = wordsIn(text);
  const known = primary(language) === 'en' ? knownWords(`${official.text}\n${official.extra}`) : undefined;
  if (places.length) {
    const named = places.filter((p) => isNamed(p, words));
    const missing = places.filter((p) => !named.includes(p));
    // The words to look at: what is missing or, when nothing is, what was found.
    const spans = (missing.length ? missing : named).flatMap((p) => (p.span ? [p.span] : []));
    const mine = [...text.matchAll(/[\p{L}\p{M}'’-]+/gu)]
      .filter((m) => named.some((p) => p.core.includes(fold(m[0]).replace(/'s$/, ''))))
      .map((m) => spanOf(text, m.index, m.index + m[0].length));
    const outcome = named.length === places.length ? 'kept' : 'left out';
    // Towns from the description, when the list of areas names counties.
    const others = named.length || !known ? [] : sharedNames(text, known);
    out.push(
      fact(
        'place',
        outcome,
        named.length === places.length
          ? 'place.kept'
          : named.length
            ? 'place.some'
            : others.length
              ? 'place.mentioned'
              : 'place.none',
        spans.slice(0, 40),
        named.length ? mine : others,
        {
          named: named.length,
          of: places.length,
          ...(named.length && missing.length
            ? {
                missing:
                  missing
                    .slice(0, 4)
                    .map((p) => p.name)
                    .join(', ') + (missing.length > 4 ? ' …' : ''),
              }
            : {}),
          ...(others.length
            ? {
                also: others
                  .slice(0, 4)
                  .map((s) => s.text)
                  .join(', '),
              }
            : {}),
        },
      ),
    );
  }
  if (!known) return out;
  for (const span of strangePlaces(text, known))
    out.push(fact('place', 'not in the official text', 'place.new', [], [span], { said: span.text }));
  return out;
}

/** Sentences that explain a word or give an address are no advice, wherever they stand. */
const NO_ADVICE = /\b(?:means?|is issued when|information|visit|call|report)\b/;
const sentencesOf = (text: string): Span[] =>
  [...text.matchAll(/[^\s.!?।][^.!?।]*/g)].map((m) => spanOf(text, m.index, m.index + m[0].trimEnd().length));
const tokens = (text: string): string[] => fold(text).match(/[\p{L}\p{M}\d]+/gu) ?? [];
/** Sentences of the rewrite that repeat five words in a row from the advice of the official text. */
function repeated(advice: readonly Span[], text: string): Span[] {
  const runs = (s: string) => {
    const w = tokens(s);
    return w.slice(4).map((_, k) => w.slice(k, k + 5).join(' '));
  };
  const known = new Set(advice.flatMap((s) => runs(s.text)));
  return sentencesOf(text).filter((s) => runs(s.text).some((r) => known.has(r)));
}

function adviceFacts(official: Official, text: string, language: string): Fact[] {
  const theirs = findActions(official.text, official.language) ?? [];
  const ours = findActions(text, language) ?? [];
  // The word lists do not know every way of giving advice. What stands in the instruction field is meant as advice.
  const field = official.instruction;
  const instructed = field
    ? sentencesOf(field.text)
        .map((s) => ({ ...s, from: s.from + field.from, to: s.to + field.from }))
        .filter((s) => tokens(s.text).length > 2 && !NO_ADVICE.test(fold(s.text)))
    : [];
  const found = theirs.filter((a) => a.kind === 'action');
  const actions = found.length ? found : instructed;
  const known = ours.filter((a) => a.kind === 'action');
  const mine = known.length ? known : repeated(instructed, text);
  if (!actions.length)
    return mine.length
      ? [fact('advice', 'not in the official text', 'advice.new', [], mine, { said: mine[0]?.text ?? '' })]
      : [];
  if (mine.length) return [fact('advice', 'kept', 'advice.kept', actions, mine)];
  const general = ours.filter((a) => a.kind === 'general');
  return [
    fact(
      'advice',
      general.length ? 'less exact' : 'left out',
      general.length ? 'advice.general' : 'advice.left',
      actions,
      general,
    ),
  ];
}

function contactFacts(official: Official, theirs: ContactSaid[], ours: ContactSaid[]): Fact[] {
  const out: Fact[] = [];
  const all = [...theirs, ...contactsSaid(official.extra).map((c) => ({ ...c, from: 0, to: 0 }))];
  const host = (value: string) => value.split('/')[0] as string;
  const given = new Set<string>();
  for (const c of ours) {
    const same = all.filter((o) => o.what === c.what && o.value === c.value);
    const wider = all.filter(
      (o) => c.what === 'link' && o.what === 'link' && host(o.value) === host(c.value),
    );
    for (const o of same.length ? same : wider) given.add(o.value);
    const values = { said: c.text };
    if (same.length) out.push(fact('contact', 'kept', 'contact.kept', same, [c], values));
    else if (wider.length)
      out.push(
        fact('contact', 'less exact', 'contact.wider', wider, [c], {
          ...values,
          official: wider[0]?.text ?? '',
        }),
      );
    else {
      const kin = theirs.filter(
        (o) => o.what === c.what && c.what === 'phone' && !ours.some((x) => x.value === o.value),
      );
      out.push(
        fact(
          'contact',
          kin.length ? 'changed' : 'not in the official text',
          kin.length ? 'contact.changed' : `contact.new-${c.what}`,
          kin,
          [c],
          { ...values, official: kin[0]?.text ?? '' },
        ),
      );
    }
  }
  const lost = theirs.filter(
    (o) =>
      !given.has(o.value) &&
      !out.some((f) => f.outcome === 'changed' && f.official.some((s) => s.from === o.from)),
  );
  if (lost.length)
    out.push(
      fact('contact', 'left out', 'contact.left', lost, [], {
        official: [...new Set(lost.map((o) => o.text))].slice(0, 3).join(', '),
      }),
    );
  return out;
}

/* A language the tool cannot read */

/** Digits, clock times and phone numbers only. */
function digitFacts(official: Official, text: string, theirs: AmountSaid[], ours: AmountSaid[]): Fact[] {
  const out: Fact[] = [];
  const clocks = timesSaid(text).filter((t) => t.minutes);
  const times = [...official.times, official.ends, official.starts, official.expires, official.sent].filter(
    (t) => t !== undefined,
  );
  const same = (a: TimeSaid, b: TimeSaid) =>
    a.minutes?.some((m) => b.minutes?.some((n) => Math.abs((m % 1440) - (n % 1440)) <= 1)) ?? false;
  const end = official.ends ?? official.times.find((t) => t.role === 'end' && t.minutes);
  if (end?.minutes) {
    const hits = clocks.filter((c) => same(c, end));
    const at = saying(official, end, 'end');
    out.push(
      fact('end', hits.length ? 'kept' : 'left out', hits.length ? 'end.digits' : 'end.left', at, hits, {
        official: written(at[0] ?? end),
        said: hits[0]?.text ?? '',
      }),
    );
  }
  for (const c of clocks)
    if (!times.some((t) => same(c, t)))
      out.push(fact('time', 'not in the official text', 'time.new', [], [c], { said: c.text }));
  const numbers = new Set<number>();
  for (const b of theirs) numbers.add(Math.abs(b.value));
  for (const t of times) {
    for (const n of [t.day, t.month, t.year]) if (n !== undefined) numbers.add(n);
    for (const m of t.minutes ?? [])
      for (const n of [Math.floor(m / 60) % 24, Math.floor(m / 60) % 12 || 12, m % 60]) numbers.add(n);
  }
  if (official.setting.year) numbers.add(official.setting.year);
  numbers.add(official.places.length);
  if (/\bzero\b/.test(fold(official.text))) numbers.add(0);
  for (const group of grouped(ours)) {
    const lost = group.filter(
      (a) =>
        !numbers.has(Math.abs(a.value)) &&
        !theirs.some((b) => matches(a, b)) &&
        !convertible(a.value, theirs),
    );
    const span = across(text, group);
    if (lost.length)
      out.push(fact('amount', 'not in the official text', 'amount.new', [], [span], { said: span.text }));
  }
  return out;
}
/** A number whose unit could not be read, or only half of it ("Kilometer pro Stunde"), may be one of the official amounts in metric units. */
const convertible = (value: number, theirs: readonly AmountSaid[]): boolean =>
  theirs.some((b) => {
    const units =
      { speed: ['km/h', 'mph', 'm/s'], length: ['m', 'cm', 'km', 'mm'], temperature: ['°C', '°F'] }[
        b.dimension as 'speed'
      ] ?? [];
    return units.some((unit) =>
      matches({ ...b, value, unit, decimals: String(value).split('.')[1]?.length ?? 0 }, b),
    );
  });

/** What was compared with what. */
export type { Fact, FactKind, FactOutcome, Reach, RewriteOptions, RewriteReport, Span };
export { FACT_KINDS };

/** The words "full" stands for: the languages whose times, levels and units the tool reads. */
const READS = new Set(['en', 'es', 'hi']);

/**
 * Compares the official alert (CAP XML or plain text) with a rewrite or a translation of it. Never throws, uses no
 * network and no clock. An empty list of marks is not a statement that the rewrite is right.
 */
export function compareRewrite(
  official: string | Uint8Array,
  rewrite: string,
  options: RewriteOptions = {},
): RewriteReport {
  const whole = normaliseLines(rewrite).trim();
  const notes = notesIn(whole);
  // Blanks instead of the notes, so that every position stays what it is in the whole text.
  const text = notes.reduce(
    (t, { from, to }) => t.slice(0, from) + t.slice(from, to).replace(/[^\n]/g, ' ') + t.slice(to),
    whole,
  );
  const language = options.language ?? languageOf(text);
  const report = (
    o: RewriteReport['official'],
    reach: Reach,
    facts: Fact[],
    notJudged: FactKind[],
  ): RewriteReport => ({
    version: 1,
    official: o,
    rewrite: { text: whole, language, notes },
    reach,
    facts,
    notJudged,
  });
  const read = readOfficial(official, language, options);
  if (Array.isArray(read))
    return report({ kind: 'text', text: '', language: 'und', faults: read as FileFault[] }, 'full', [], []);
  const shown = { kind: read.kind, text: read.text, language: read.language, faults: read.faults };
  if (!text) return report(shown, 'full', [], []);

  const amountsOf = (words: string, times: readonly TimeSaid[], contacts: readonly ContactSaid[]) =>
    amountsSaid(words, without(fold(words), [...times, ...contacts]));
  const theirContacts = contactsSaid(read.text);
  const ourContacts = contactsSaid(text);
  const theirs = amountsOf(read.text, read.times, theirContacts);
  const ours = amountsOf(
    text,
    timesSaid(text).filter((t) => !ourContacts.some((c) => overlaps(c, t))),
    ourContacts,
  );
  const contacts = contactFacts(read, theirContacts, ourContacts);

  const reach: Reach = READS.has(primary(language)) && READS.has(primary(read.language)) ? 'full' : 'digits';
  if (reach === 'digits')
    return report(shown, reach, inOrder([...digitFacts(read, text, theirs, ours), ...contacts]), [
      'level',
      'start',
      'place',
      'advice',
    ]);

  const sameLetters =
    primary(language) !== 'hi' || primary(read.language) === 'hi' || !/\p{Script=Devanagari}/u.test(text);
  const advises = judgedLanguage(language) !== undefined && judgedLanguage(read.language) !== undefined;
  const facts = [
    ...levelFacts(read, text, language, options.words),
    ...timeFacts(read, text, language),
    ...(sameLetters ? placeFacts(read, text, language) : []),
    ...amountFacts(read, text, theirs, ours),
    ...(advises ? adviceFacts(read, text, language) : []),
    ...contacts,
  ];
  // "The advisory expired at 5 p.m. Thursday": with the end kept beside it, only a person can say whether it is later than that.
  const end = facts.find((f) => f.kind === 'end' && f.outcome === 'kept');
  const overBy = facts.findIndex((f) => f.reason === 'level.over');
  if (end && overBy >= 0) {
    const f = facts[overBy] as Fact;
    facts[overBy] = {
      ...f,
      outcome: 'less exact',
      weight: 'ask',
      reason: 'level.over-by',
      values: { ...f.values, end: String(end.values.official ?? '') },
    };
  }
  return report(shown, reach, inOrder(facts), [
    ...(sameLetters ? [] : (['place'] as const)),
    ...(advises ? [] : (['advice'] as const)),
  ]);
}

const inOrder = (facts: Fact[]): Fact[] => {
  const added = (f: Fact) => (f.outcome === 'not in the official text' ? 1 : 0);
  return [...facts].sort(
    (a, b) => added(a) - added(b) || FACT_KINDS.indexOf(a.kind) - FACT_KINDS.indexOf(b.kind),
  );
};
