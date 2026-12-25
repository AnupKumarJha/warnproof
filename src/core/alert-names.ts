/**
 * The names of US weather alerts in a program or a list. The US National Weather Service calls an alert by exact words such
 * as "Heat Advisory". It renamed seven alerts in 2024 and 2025, and a program that waits for the old words stops seeing the
 * alert, without any error.
 */

/** The day on which the list below was read from https://api.weather.gov/alerts/types. */
export const NAMES_AS_OF = '2026-12-25';

/** The 111 names that the Service's alert feed can give. */
export const NAMES_TODAY: readonly string[] = (
  '911 Telephone Outage|Administrative Message|Air Quality Alert|Air Stagnation Advisory|Ashfall Advisory|Ashfall Warning|' +
  'Avalanche Advisory|Avalanche Warning|Avalanche Watch|Beach Hazards Statement|Blizzard Warning|Blowing Dust Advisory|' +
  'Blowing Dust Warning|Blue Alert|Brisk Wind Advisory|Child Abduction Emergency|Civil Danger Warning|Civil Emergency Message|' +
  'Coastal Flood Advisory|Coastal Flood Statement|Coastal Flood Warning|Coastal Flood Watch|Cold Weather Advisory|' +
  'Dense Fog Advisory|Dense Smoke Advisory|Dust Advisory|Dust Storm Warning|Earthquake Warning|Evacuation Immediate|' +
  'Extreme Cold Warning|Extreme Cold Watch|Extreme Fire Danger|Extreme Heat Warning|Extreme Heat Watch|Extreme Wind Warning|' +
  'Fire Warning|Fire Weather Watch|Flash Flood Statement|Flash Flood Warning|Flash Flood Watch|Flood Advisory|Flood Statement|' +
  'Flood Warning|Flood Watch|Freeze Warning|Freeze Watch|Freezing Fog Advisory|Freezing Spray Advisory|Frost Advisory|' +
  'Gale Warning|Gale Watch|Hazardous Materials Warning|Hazardous Seas Warning|Hazardous Seas Watch|Hazardous Weather Outlook|' +
  'Heat Advisory|Heavy Freezing Spray Warning|Heavy Freezing Spray Watch|High Surf Advisory|High Surf Warning|High Wind Warning|' +
  'High Wind Watch|Hurricane Force Wind Warning|Hurricane Force Wind Watch|Hurricane Warning|Hurricane Watch|Hydrologic Outlook|' +
  'Ice Storm Warning|Lake Effect Snow Warning|Lake Wind Advisory|Lakeshore Flood Advisory|Lakeshore Flood Statement|' +
  'Lakeshore Flood Warning|Lakeshore Flood Watch|Law Enforcement Warning|Local Area Emergency|Low Water Advisory|' +
  'Marine Weather Statement|Nuclear Power Plant Warning|Radiological Hazard Warning|Red Flag Warning|Rip Current Statement|' +
  'Severe Thunderstorm Warning|Severe Thunderstorm Watch|Severe Weather Statement|Shelter In Place Warning|Short Term Forecast|' +
  'Small Craft Advisory|Snow Squall Warning|Special Marine Warning|Special Weather Statement|Storm Surge Warning|' +
  'Storm Surge Watch|Storm Warning|Storm Watch|Test|Tornado Warning|Tornado Watch|Tropical Cyclone Local Statement|' +
  'Tropical Storm Warning|Tropical Storm Watch|Tsunami Advisory|Tsunami Warning|Tsunami Watch|Typhoon Warning|Typhoon Watch|' +
  'Volcano Warning|Wind Advisory|Winter Storm Warning|Winter Storm Watch|Winter Weather Advisory'
).split('|');

export interface RenamedAlert {
  readonly old: string;
  readonly now: string;
  /** The day of the change, as in 2025-03-04. */
  readonly since: string;
  /** Where the Service says so. */
  readonly source: string;
}
const COLD = {
  since: '2024-10-01',
  source: 'https://www.weather.gov/news/243009-cold-hazard-simplification',
};
const HEAT = { since: '2025-03-04', source: 'https://www.weather.gov/news/250310-heat-hazard' };
export const RENAMED_ALERTS: readonly RenamedAlert[] = [
  { old: 'Excessive Heat Warning', now: 'Extreme Heat Warning', ...HEAT },
  { old: 'Excessive Heat Watch', now: 'Extreme Heat Watch', ...HEAT },
  { old: 'Wind Chill Warning', now: 'Extreme Cold Warning', ...COLD },
  { old: 'Wind Chill Watch', now: 'Extreme Cold Watch', ...COLD },
  { old: 'Wind Chill Advisory', now: 'Cold Weather Advisory', ...COLD },
  { old: 'Hard Freeze Warning', now: 'Freeze Warning', ...COLD },
  { old: 'Hard Freeze Watch', now: 'Freeze Watch', ...COLD },
];

export interface AlertName {
  /** As the Service writes it. For a name the Service does not have: as the text writes it. */
  readonly name: string;
  /** The lines that hold it, counted from 1. */
  readonly lines: readonly number[];
  readonly state: 'today' | 'renamed' | 'unknown';
  /** For an old name: what became of it. */
  readonly renamed?: RenamedAlert;
  /** For a name the Service does not have: names of today that look like it. */
  readonly near?: readonly string[];
  /** `mend`: an old name, and the new one is nowhere. `ask`: the Service has no such alert. */
  readonly weight?: 'mend' | 'ask';
}
export interface NamesReport {
  /** In the order in which the text first holds them. */
  readonly names: readonly AlertName[];
  /** The names of today that the text does not hold. */
  readonly others: readonly string[];
}

const GAP = '(?:[ \\t_+-]|%20)+';
const EDGE = '[\\p{L}\\p{N}]';
/** "excessive_heat%20warning" as "excessive heat warning". */
const plain = (name: string) => name.replace(new RegExp(GAP, 'gu'), ' ').toLowerCase();
const words = (name: string) => plain(name).split(' ');

/** "Test" is a name too, but a word of every program. */
const KNOWN = [...NAMES_TODAY.filter((n) => n !== 'Test'), ...RENAMED_ALERTS.map((r) => r.old)];
const AS_WRITTEN = new Map(KNOWN.map((name) => [name.toLowerCase(), name]));
/** Any of them, in any of the ways programs write them. "Flash Flood Watch" is found first and hides its "Flood Watch". */
const ANY_KNOWN = new RegExp(
  `(?<!${EDGE})(?:${KNOWN.map((n) => n.split(' ').join(GAP)).join('|')})(?!${EDGE})`,
  'giu',
);

/** Words that say which danger is meant. A quoted "no active warning" has none and is no name. */
const DANGERS = new Set(
  KNOWN.flatMap((name) => words(name).slice(0, -1)).filter(
    (w) =>
      !/^(?:special|severe|local|area|extreme|excessive|short|term|small|low|high|heavy|hard|red|weather|test|in|of|place|force)$/.test(
        w,
      ),
  ),
);
/** Between quotes, bars, brackets or commas, or alone on its line. */
const CANDIDATE = new RegExp(
  `(?=[a-z])(?<=^[ \\t*•-]*|["'\`|(\\[,=:>]\\s?)((?:[a-z]+${GAP}){1,5}(?:warning|watch|advisory|statement))(?=\\s?["'\`|)\\],&<]|[ \\t]*$)`,
  'gimu',
);
/** "as severe snow warning" is the end of a sentence in a comment. */
const LEADING = /^(?:(?:as|and|or|the|an?|for|is|if|in|of|to|no|not|any|all|new|with|active|current) )+/i;

function similar(name: string): string[] {
  const own = words(name);
  const shared = (other: string) => words(other).filter((w) => own.includes(w)).length;
  const all = NAMES_TODAY.filter((n) => shared(n) === own.length);
  if (all.length) return all;
  const danger = own.slice(0, -1);
  const same = NAMES_TODAY.filter((n) => danger.every((w) => words(n).includes(w)));
  return (same.length ? same : NAMES_TODAY.filter((n) => shared(n) > 1)).slice(0, 3);
}

/**
 * Finds the names of alerts in a program, a list or a request, and says which the Service still uses. It compares words and
 * runs nothing. `elsewhere` holds names that other files of the same program know.
 */
export function checkAlertNames(text: string, elsewhere: ReadonlySet<string> = new Set()): NamesReport {
  const starts = [0];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) starts.push(i + 1);
  const lineOf = (at: number) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if ((starts[mid] ?? 0) <= at) low = mid;
      else high = mid - 1;
    }
    return low + 1;
  };
  const found = new Map<string, { first: number; lines: Set<number> }>();
  const note = (name: string, at: number) => {
    const entry = found.get(name) ?? { first: at, lines: new Set<number>() };
    entry.first = Math.min(entry.first, at);
    entry.lines.add(lineOf(at));
    found.set(name, entry);
  };
  const rest = text.replace(ANY_KNOWN, (hit: string, offset: number) => {
    note(AS_WRITTEN.get(plain(hit)) ?? hit, offset);
    return '\u0000'.repeat(hit.length);
  });
  const unknown = new Set<string>();
  for (const hit of rest.matchAll(CANDIDATE)) {
    const name = (hit[1] ?? '').replace(new RegExp(GAP, 'gu'), ' ').replace(LEADING, '');
    if (
      !words(name)
        .slice(0, -1)
        .some((w) => DANGERS.has(w))
    )
      continue;
    const same = [...unknown].find((u) => u.toLowerCase() === name.toLowerCase()) ?? name;
    unknown.add(same);
    note(same, hit.index);
  }
  const holds = (name: string) => found.has(name) || elsewhere.has(name);
  const names = [...found]
    .sort((a, b) => a[1].first - b[1].first)
    .map(([name, { lines }]): AlertName => {
      const at = { name, lines: [...lines].sort((a, b) => a - b) };
      if (unknown.has(name)) return { ...at, state: 'unknown', near: similar(name), weight: 'ask' };
      const renamed = RENAMED_ALERTS.find((r) => r.old === name);
      if (!renamed) return { ...at, state: 'today' };
      return { ...at, state: 'renamed', renamed, ...(holds(renamed.now) ? {} : { weight: 'mend' }) };
    });
  return { names, others: NAMES_TODAY.filter((n) => n !== 'Test' && !found.has(n)) };
}
