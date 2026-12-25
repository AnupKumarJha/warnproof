/**
 * What the times in the words mean, and whether two of them can be the same. Nothing here reads a clock: "Thursday" is
 * worked out from the day the alert was sent.
 */
import { millis, offsetOf } from '../time.ts';
import type { TimeSaid } from './said.ts';

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;

/** What is needed to turn "3 AM Friday" into a moment. */
export interface Setting {
  /** The day the alert was sent, counted from 1970, by the clock of the place. Undefined when the text gives no date. */
  today?: number;
  /** When it was sent, in milliseconds. */
  sent?: number;
  year?: number;
  /** False when the year is not known, so that a date cannot be matched with a day of the week. */
  weekdays?: boolean;
  /** False when the text names days of the week and no date, so that "today" cannot be matched with one. */
  offsets?: boolean;
  /** Do clocks in the United States show summer time? Settles which hour "Central Time" means. */
  summer?: boolean;
  /** Zones of the official text, in minutes from UTC, for words that name none. */
  zones: number[];
}

/** A stretch of time a phrase can mean. For a clock time `lo` equals `hi`. */
interface Stretch {
  lo: number;
  hi: number;
  /** Days after the alert, to tell "Thursday" from "Thursday in two weeks". */
  ahead: number;
}

export interface Meaning {
  exact: boolean;
  /** The words name no day. */
  dayless: boolean;
  /** The day cannot be worked out, so only the clock can be compared. */
  loose: boolean;
  /** "Thursday 25 December" in a year where the 25th is a Friday. */
  contradiction: boolean;
  stretches: Stretch[];
}

const dayOf = (year: number, month: number, day: number): number => Date.UTC(year, month - 1, day) / DAY;
const weekdayOf = (day: number): number => (((day + 4) % 7) + 7) % 7;

/** The year in which a date without one falls closest to the alert. */
function dated(t: TimeSaid, setting: Setting): number | undefined {
  if (!t.day) return undefined;
  const { today, year } = setting;
  // "The 24th" is the one nearest to the alert.
  if (!t.month) {
    if (today === undefined) return undefined;
    const month = new Date(today * DAY).getUTCMonth();
    const near = [-1, 0, 1].map(
      (k) => Date.UTC(new Date(today * DAY).getUTCFullYear(), month + k, t.day) / DAY,
    );
    return near.sort((a, b) => Math.abs(a - today) - Math.abs(b - today))[0];
  }
  if (t.year) return dayOf(t.year, t.month, t.day);
  if (today === undefined) return year === undefined ? undefined : dayOf(year, t.month, t.day);
  const here = new Date(today * DAY).getUTCFullYear();
  return [here - 1, here, here + 1]
    .map((y) => dayOf(y, t.month as number, t.day as number))
    .sort((a, b) => Math.abs(a - today) - Math.abs(b - today))[0];
}

/** Summer time in the United States: from the second Sunday of March to the first Sunday of November. */
function isSummer(day: number): boolean {
  const date = new Date(day * DAY);
  const year = date.getUTCFullYear();
  const sunday = (month: number, nth: number) => {
    const first = dayOf(year, month, 1);
    return first + ((7 - weekdayOf(first)) % 7) + 7 * (nth - 1);
  };
  return day >= sunday(3, 2) && day < sunday(11, 1);
}

/** "Central Time" is one hour in winter and another in summer. */
const zonesOf = (t: TimeSaid, setting: Setting): number[] => {
  const zones = t.zones ?? setting.zones;
  const [winter, summer] = zones;
  const open = t.zones?.length === 2 && summer === (winter ?? 0) + 60 && setting.summer !== undefined;
  return open ? [(setting.summer ? summer : winter) as number] : zones;
};

/** Every day the words can mean, or undefined when they name none that can be worked out. */
function daysMeant(t: TimeSaid, setting: Setting): { days?: number[]; contradiction?: boolean } {
  const { today } = setting;
  const date = dated(t, setting);
  if (date !== undefined) {
    const fits = t.weekday === undefined || setting.weekdays === false || weekdayOf(date) === t.weekday;
    return fits ? { days: [date] } : { days: [], contradiction: true };
  }
  if (today === undefined || (t.day && t.month)) return {};
  if (t.weekday !== undefined) {
    if (setting.weekdays === false) return {};
    const next = (((t.weekday - weekdayOf(today)) % 7) + 7) % 7;
    return { days: [0, 7, 14, 21, -7].map((k) => today + next + k) };
  }
  return t.offset && setting.offsets !== false ? { days: t.offset.map((k) => today + k) } : {};
}

/** Hours after midnight a phrase without a clock time covers. */
function hoursMeant({ part, edge }: TimeSaid): [number, number] {
  if (!part) return edge === -1 ? [0, 12] : edge === 1 ? [12, 30] : [0, 30];
  const [lo, hi] = part;
  const middle = (lo + hi) / 2;
  if (edge === -1) return [lo === 4 ? 0 : lo, middle + 1];
  return edge === 1 ? [middle - 1, hi] : [lo, hi];
}

export function meaningOf(t: TimeSaid, setting: Setting): Meaning {
  const { days, contradiction = false } = daysMeant(t, setting);
  const { today } = setting;
  const named = t.weekday !== undefined || t.day !== undefined || t.offset !== undefined;
  const zones = zonesOf(t, setting);
  const exact = t.minutes !== undefined;
  const base = days ?? [0, 1, 2, 3, 4, 5, 6, 7, -1].map((k) => (today ?? 0) + k);
  const stretches: Stretch[] = [];
  for (const day of base)
    for (const zone of zones.length ? zones : [0]) {
      const ahead = day - (today ?? day);
      const start = day * DAY - zone * MINUTE;
      if (t.minutes)
        for (const m of t.minutes) {
          const lo = start + m * MINUTE;
          stretches.push({ lo, hi: lo, ahead });
          // "2 AM Thursday night" is the night that ends on Friday.
          if (named && t.part && t.part[1] > 24 && m < 420)
            stretches.push({ lo: lo + DAY, hi: lo + DAY, ahead });
        }
      else {
        const [lo, hi] = hoursMeant(t);
        stretches.push({ lo: start + lo * 60 * MINUTE, hi: start + hi * 60 * MINUTE, ahead });
      }
    }
  return { exact, dayless: !named, loose: named && days === undefined, contradiction, stretches };
}

/**
 * same: the same moment, or words just as exact that can mean it. wider: the first is less exact and includes the
 * second. finer: the first is more exact than the second allows to check. dayless: the clock agrees and the day is
 * missing although it is not the next time the clock shows that hour. zone: the clock on the wall agrees and the zone
 * that is named does not.
 */
export type Relation = 'same' | 'wider' | 'finer' | 'dayless' | 'zone' | 'day' | 'other';

/** Forecasters say "evening" for 5 PM and "night" for 6 AM. */
const SLACK = 60 * MINUTE;
const clockOf = (moment: number): number => ((moment % DAY) + DAY) % DAY;
const near = (a: number, b: number): boolean => Math.abs(a - b) <= MINUTE;

export function relate(a: TimeSaid, b: TimeSaid, setting: Setting): Relation {
  const x = meaningOf(a, setting);
  const y = meaningOf(b, setting);
  if (x.contradiction) return 'day';
  const blind = x.loose || y.loose;
  if (blind && a.offset && b.offset && a.offset[0] !== b.offset[0]) return 'other';
  if (x.exact && y.exact) {
    const clocks = x.stretches.some((p) =>
      y.stretches.some(
        (q) => near(clockOf(p.lo), clockOf(q.lo)) || near(Math.abs(clockOf(p.lo) - clockOf(q.lo)), DAY),
      ),
    );
    if (blind) return clocks ? 'same' : otherwise(a, b, setting);
    const hits = x.stretches.filter((p) => y.stretches.some((q) => near(p.lo, q.lo)));
    if (!hits.length) return otherwise(a, b, setting);
    if (x.dayless && !y.dayless) return next(hits, setting, b) ? 'same' : 'dayless';
    if (a.weekday !== undefined && a.day === undefined && !y.dayless && hits.every((h) => h.ahead > 7))
      return 'dayless';
    return 'same';
  }
  // A part of the day without its day agrees with nothing but another one: "early evening" and "las primeras horas de la noche".
  if (x.dayless && !x.exact && (!y.dayless || y.exact)) return 'other';
  const meets = (slack: number) =>
    blind || x.stretches.some((p) => y.stretches.some((q) => p.lo - slack <= q.hi && q.lo <= p.hi + slack));
  if (!meets(SLACK)) return 'other';
  if (x.exact) return 'finer';
  if (y.exact) return 'wider';
  const width = (m: Meaning) => (m.stretches[0] ? m.stretches[0].hi - m.stretches[0].lo : 0);
  return width(x) > width(y) + 6 * SLACK ? 'wider' : 'same';
}

/** Is the moment the next time the clock shows that hour, counted from the sending of the alert? */
const next = (hits: Stretch[], { sent, offsets }: Setting, official: TimeSaid): boolean =>
  sent === undefined
    ? official.offset?.[0] === 0 || (offsets !== false && hits.some((h) => h.ahead === 0))
    : hits.some((h) => h.lo > sent - 60 * MINUTE && h.lo - sent < DAY);

/** The two times differ. In the zone only, in the day only, or in the clock? */
function otherwise(a: TimeSaid, b: TimeSaid, setting: Setting): Relation {
  if (a.zones) {
    const { zones: _, ...local } = a;
    const relation = relate({ ...local }, { ...b }, { ...setting, zones: b.zones ?? setting.zones });
    if (relation === 'same' || relation === 'dayless') return 'zone';
  }
  const x = meaningOf(a, setting).stretches;
  const y = meaningOf(b, setting).stretches;
  return x.some((p) => y.some((q) => near(clockOf(p.lo), clockOf(q.lo)))) ? 'day' : 'other';
}

/** Does a phrase without a clock time touch the stretch between two moments? */
export function within(t: TimeSaid, from: number, to: number, setting: Setting): boolean {
  const { stretches, loose, dayless } = meaningOf(t, setting);
  return loose || dayless || stretches.some((s) => s.lo - SLACK <= to && s.hi + SLACK >= from);
}

/** A CAP time as if somebody had said it, so that both are compared by the same rules. */
export function asSaid(time: string, role: TimeSaid['role']): TimeSaid | undefined {
  const moment = millis(time);
  if (Number.isNaN(moment)) return undefined;
  const zone = offsetOf(time);
  const wall = new Date(moment + zone * MINUTE);
  return {
    from: 0,
    to: 0,
    text: '',
    role,
    minutes: [wall.getUTCHours() * 60 + wall.getUTCMinutes()],
    day: wall.getUTCDate(),
    month: wall.getUTCMonth() + 1,
    year: wall.getUTCFullYear(),
    zones: [zone],
  };
}

export const momentOf = (t: TimeSaid, setting: Setting): number | undefined => {
  const { stretches, exact, dayless, loose } = meaningOf(t, setting);
  return exact && !dayless && !loose ? stretches[0]?.lo : undefined;
};

/** The setting for a CAP file, or for plain text whose sending time the caller knows. */
export function settingAt(sent: string, zones: number[]): Setting {
  const moment = millis(sent);
  const own = offsetOf(sent);
  const zone = zones.length && !zones.includes(own) ? (zones[0] as number) : own;
  const today = Math.floor((moment + zone * MINUTE) / DAY);
  return {
    today,
    sent: moment,
    year: new Date(today * DAY).getUTCFullYear(),
    summer: isSummer(today),
    zones: zones.length ? zones : [own],
  };
}

/**
 * The setting for plain text. "issued December 23 at 4:10 PM" gives the day but no year, so the year is taken in which
 * the weekdays of the text fit its dates. With neither, days of the week are compared only by name.
 */
export function settingFrom(times: readonly TimeSaid[], zones: number[], summer?: boolean): Setting {
  const season = summer === undefined ? {} : { summer };
  const issued =
    times.find((t) => t.role === 'issued' && t.day && t.month) ?? times.find((t) => t.day && t.month);
  if (!issued?.day || !issued.month) {
    // No date at all. Any week will do, as long as both texts are read in the same one.
    return { today: 4, offsets: false, zones, ...season };
  }
  const guesses = issued.year
    ? [issued.year]
    : [2026, 2027, 2028, 2029, 2030, 2031, 2025, 2024, 2023, 2022, 2021, 2020];
  const settings = guesses.map((year): Setting => {
    const today = dayOf(year, issued.month as number, issued.day as number);
    const minute = issued.role === 'issued' ? issued.minutes?.[0] : undefined;
    const sent = minute === undefined ? undefined : today * DAY + (minute - (zones[0] ?? 0)) * MINUTE;
    return { today, year, zones, summer: summer ?? isSummer(today), ...(sent === undefined ? {} : { sent }) };
  });
  const withClock = times.filter((t) => t.minutes);
  const byDate = withClock.filter((t) => t.day && t.role !== 'issued');
  const byName = times.filter((t) => t.weekday !== undefined && !t.day);
  const agree = (n: TimeSaid, d: TimeSaid, s: Setting) => ['same', 'wider'].includes(relate(n, d, s));
  const fits = settings.find((s) => byName.some((n) => byDate.some((d) => agree(n, d, s))));
  if (fits) return fits;
  return issued.year ? (settings[0] as Setting) : { ...(settings[0] as Setting), weekdays: false };
}
