/** Which of the named places the rewrite names, and which places it names that the official text does not. */
import { fold, spanOf } from './fold.ts';
import type { Span } from './types.ts';

/** US postal codes, because "Henry, AL" lets a newsroom write "Alabama". */
const STATES: Record<string, string> = {
  AL: 'alabama',
  AK: 'alaska',
  AZ: 'arizona',
  AR: 'arkansas',
  CA: 'california',
  CO: 'colorado',
  CT: 'connecticut',
  DE: 'delaware',
  DC: 'district of columbia washington',
  FL: 'florida',
  GA: 'georgia',
  HI: 'hawaii',
  ID: 'idaho',
  IL: 'illinois',
  IN: 'indiana',
  IA: 'iowa',
  KS: 'kansas',
  KY: 'kentucky',
  LA: 'louisiana',
  ME: 'maine',
  MD: 'maryland',
  MA: 'massachusetts',
  MI: 'michigan',
  MN: 'minnesota',
  MS: 'mississippi',
  MO: 'missouri',
  MT: 'montana',
  NE: 'nebraska',
  NV: 'nevada',
  NH: 'new hampshire',
  NJ: 'new jersey',
  NM: 'new mexico',
  NY: 'new york',
  NC: 'north carolina',
  ND: 'north dakota',
  OH: 'ohio',
  OK: 'oklahoma',
  OR: 'oregon',
  PA: 'pennsylvania',
  RI: 'rhode island',
  SC: 'south carolina',
  SD: 'south dakota',
  TN: 'tennessee',
  TX: 'texas',
  UT: 'utah',
  VT: 'vermont',
  VA: 'virginia',
  WA: 'washington',
  WV: 'west virginia',
  WI: 'wisconsin',
  WY: 'wyoming',
  PR: 'puerto rico',
  GU: 'guam',
  VI: 'virgin islands',
  AS: 'american samoa',
  MP: 'northern mariana islands',
};

/** The way newspapers shorten them, always with a full stop: "Mobile, Ala.". "N.C." and "W.Va." are too short to be looked at. */
const SHORT_STATES: Record<string, string> = {
  ala: 'AL',
  ariz: 'AZ',
  ark: 'AR',
  cal: 'CA',
  calif: 'CA',
  colo: 'CO',
  conn: 'CT',
  del: 'DE',
  fla: 'FL',
  ga: 'GA',
  ida: 'ID',
  ill: 'IL',
  ind: 'IN',
  kan: 'KS',
  kans: 'KS',
  ky: 'KY',
  la: 'LA',
  mass: 'MA',
  md: 'MD',
  mich: 'MI',
  minn: 'MN',
  miss: 'MS',
  mo: 'MO',
  mont: 'MT',
  neb: 'NE',
  nebr: 'NE',
  nev: 'NV',
  okla: 'OK',
  ore: 'OR',
  pa: 'PA',
  penn: 'PA',
  tenn: 'TN',
  tex: 'TX',
  va: 'VA',
  vt: 'VT',
  wash: 'WA',
  wis: 'WI',
  wisc: 'WI',
  wyo: 'WY',
};
const SHORT = new RegExp(`(?<![\\p{L}.])(${Object.keys(SHORT_STATES).join('|')})\\.`, 'giu');
/** The full names of the states a text gives in short, with a capital: "Fla." is Florida, and "miss." is none. */
const statesIn = (text: string): string[] =>
  [...text.matchAll(SHORT)]
    .filter((m) => /^\p{Lu}/u.test(m[0]))
    .flatMap((m) => tokens(STATES[SHORT_STATES[(m[1] as string).toLowerCase()] ?? ''] ?? ''));

/** Words that describe a place and do not name it. */
const GENERIC = new Set(
  (
    'county counties parish parishes borough boroughs municipality city cities town towns village villages township area areas zone zones region regions district districts state states ' +
    'coast coastal coasts waters water bay bays sound inlet inlets lake lakes river rivers creek creeks island islands isle ocean sea seas gulf strait harbor harbour port beach beaches shore shores shoreline canal channel pass point points pt cape entrance ' +
    'mountain mountains mt valley valleys hills hill plains plain plateau basin canyon canyons desert foothills highlands peninsula interior slope slopes range ranges summit ridge ridges gap divide passes ' +
    'north south east west northern southern eastern western northeast northwest southeast southwest northeastern northwestern southeastern southwestern central middle upper lower inner outer far mid extreme inland offshore nearshore adjacent portions portion parts part including surrounding remainder rest most far ' +
    'cos hwy rte rt rd fwy pkwy blvd ave avenue street streets boulevard from to of the and in at near along out nm miles mi kt feet ft above below between through for around over into with including excluding except national forest park indian reservation reserve metro metropolitan greater vicinity northward southward eastward westward downtown airport highway interstate route corridor road roads ' +
    'condado condados parroquia municipio ciudad pueblo zona zonas region costa costas aguas bahia lago rio isla islas golfo norte sur este oeste noreste noroeste sureste suroeste centro montanas valle partes de del la las el los y en desde hasta'
  ).split(/\s+/),
);

const tokens = (text: string): string[] =>
  fold(text)
    .match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'-]*/gu)
    ?.map((t) => t.replace(/'s$/, '')) ?? [];

export interface Place {
  /** As the official text writes it. */
  name: string;
  /** The words that tell it from other places. */
  core: string[];
  /** Position in the official text, when the name stands there. */
  span?: Span;
}

/** "Coastal waters from Pascagoula Mississippi to Stake Island out 20 NM" is recognised by Pascagoula, Mississippi and Stake. */
export function placeOf(name: string, span?: Span): Place {
  const bare = name.replace(/,\s*[A-Z]{2}$/, '').trim();
  const words = tokens(bare).filter((t) => !/^\d/.test(t));
  const core = words.filter((t) => !GENERIC.has(t) && t.length > 1);
  return { name: name.trim(), core: core.length ? core : words, ...(span ? { span } : {}) };
}

/** Splits an area field: at semicolons when it has any, else at commas, line breaks and "and". */
export function placesIn(area: string, offset = 0, whole = area): Place[] {
  const semicolons = area.includes(';');
  const pattern = semicolons ? /[^;\n]+/g : /(?:[^,;\n]|,(?= [A-Z]{2}\b))+/g;
  const out: Place[] = [];
  for (const m of area.matchAll(pattern))
    for (const piece of semicolons ? [m[0]] : m[0].split(/\s+and\s+(?=[A-Z])/)) {
      const text = piece.trim().replace(/\.$/, '');
      if (!text || out.some((p) => p.name === text)) continue;
      const at = offset + area.indexOf(piece, m.index) + (piece.length - piece.trimStart().length);
      const place = placeOf(text, spanOf(whole, at, at + text.length));
      if (place.core.length) out.push(place);
    }
  return out;
}

const has = (words: ReadonlySet<string>, token: string): boolean =>
  words.has(token) ||
  (token.length > 4 && words.has(`${token}s`)) ||
  (token.endsWith('s') && words.has(token.slice(0, -1)));

/** Is the place named? Half of the words that tell it apart are enough: "Cape Fairweather" stands for a stretch from there. */
export function isNamed(place: Place, said: ReadonlySet<string>): boolean {
  const found = place.core.filter((t) => has(said, t)).length;
  return found > 0 && found >= place.core.length / 2;
}

export const wordsIn = (text: string): Set<string> =>
  new Set([...tokens(text).flatMap((t) => [t, ...t.split('-')]), ...statesIn(text)]);

/** Every word the official text gives for places, with the states its postal codes stand for. */
export function knownWords(official: string): Set<string> {
  const known = wordsIn(official);
  for (const m of official.matchAll(/(?<![A-Za-z])[A-Z]{2}(?![A-Za-z])/g))
    for (const t of tokens(STATES[m[0]] ?? '')) known.add(t);
  return known;
}

/** Capitalised words of a news text that are no places. Lower case, plain letters. */
const NO_PLACE = new Set(
  (
    'a an the this that these those it its he she we you they i if in on at by of to for from with without and or but not no nor as is are was were be been being will would can could may might must shall should has have had do does did done ' +
    'who what when where why how which while until till through during before after since between under over near about into onto off up down out all any some many most more less least few several each every both either neither other another such same only also then than there here now today tonight tomorrow yesterday ' +
    'one two three four five six seven eight nine ten first second third next last new old ' +
    'january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec monday tuesday wednesday thursday friday saturday sunday mon tue tues wed thu thur thurs fri sat sun ' +
    'come published posted reported christmas eve day new year years holiday thanksgiving hanukkah kwanzaa ' +
    'morning afternoon evening night midnight noon overnight early late dawn dusk weekend week hour hours minute minutes time times am pm a.m p.m est edt cst cdt mst mdt pst pdt akst akdt hst ast chst utc gmt et ct mt pt eastern central mountain pacific atlantic alaska hawaii standard daylight local ' +
    'affected affects affecting national weather service nws noaa storm prediction center hurricane office forecasters forecaster meteorologists meteorologist officials official authorities authority agency government federal state county counties city emergency management alert alerts warning warnings watch watches advisory advisories statement statements outlook notice update updated issued effect effective breaking news source sources ' +
    'gale storm storms winter summer weather snow snowfall rain rainfall ice icy freezing freeze frost sleet hail wind winds windy gust gusts flood floods flooding flash tornado tornadoes thunderstorm thunderstorms lightning severe blizzard cold heat hot fog smoke dust fire fires wildfire red flag high low heavy strong strongest dangerous hazardous hazard hazards extreme life-threatening surf rip current currents wave waves seas sea tide tides tidal surge marine small craft coastal lakeshore avalanche tsunami earthquake air quality chill chills temperature temperatures spray brisk special beach lake effect visibility accumulation accumulations sustained isolated scattered widespread minor moderate major significant additional total totals peak potential possible likely expected expect forecast conditions impacts impact danger ' +
    'avoid stay remain keep move go leave seek take turn around drown secure bring drive slow travel do never use call dial visit check follow monitor listen prepare plan be protect cover wear limit postpone delay consider allow charge have watch evacuate shelter find get report boaters mariners mariner boats vessels vessel captains swimmers surfers beachgoers residents resident people motorists drivers travelers pedestrians homeowners farmers growers livestock pets plants pipes crops power outages outage trees tree limbs branches roads road roadways bridges overpasses underpasses highways highway interstate interstates route streets creeks streams rivers river low-lying areas area zones zone waters water shore shorelines beaches docks piers parking lots homes home indoors outdoors outside inside ' +
    'north south east west northern southern eastern western northeast northwest southeast southwest northeastern northwestern southeastern southwestern central middle upper lower portions parts region ' +
    'mph kt kts knots nm ft feet inches inch miles mile km kmh kph cm mm f c fahrenheit celsius degrees percent ' +
    'because due despite though although however meanwhile elsewhere otherwise instead please also even just still already again once twice so yet ' +
    'air quality index aqi pm pm2.5 ozone epa osha fema redcross red cross ready.gov weather.gov tv radio app website online phone wea eas usda dot ntsb ' +
    'full moderate moderately poor unhealthy sensitive groups good great very too much little part inland offshore elevations elevation above below level levels stage crest gauge minor action begin begins began ending ends end starting starts start continuing continues continue remains remaining lasting set several key details bottom line what when where whos know need needs situation event events hits hit brings bringing could make makes creating cause causes causing threaten threatens threatening through'
  ).split(/\s+/),
);

/** Names in the rewrite that the official text also mentions, outside its list of areas. */
export function sharedNames(rewrite: string, known: ReadonlySet<string>): Span[] {
  const out: Span[] = [];
  for (const m of rewrite.matchAll(
    /(?<=[a-z,;]\s(?:and )?)\p{Lu}[\p{L}'’-]{2,}(?: \p{Lu}[\p{L}'’-]{2,})*/gu,
  )) {
    // "Rhode Island" is one name, and "Vermont Thursday" is not.
    const words = m[0].split(' ');
    const strong = (w: string) => {
      const [name = ''] = tokens(w);
      return !NO_PLACE.has(name) && !GENERIC.has(name) && has(known, name);
    };
    const first = words.findIndex(strong);
    if (first < 0) continue;
    const plain = (w: string) => NO_PLACE.has(tokens(w)[0] ?? '') && !GENERIC.has(tokens(w)[0] ?? '');
    const stop = words.findIndex((w, k) => k > first && plain(w));
    const start = words.findIndex((w) => !plain(w));
    const text = words.slice(start, stop < 0 ? undefined : stop).join(' ');
    const from = m.index + words.slice(0, start).join(' ').length + (start ? 1 : 0);
    if (!out.some((o) => o.text === text)) out.push(spanOf(rewrite, from, from + text.length));
  }
  return out;
}

/** "in", "for" and "near" are followed by a place or a time, even in a headline where every word has its capital. */
const PLACE_AFTER =
  /(?:^|[\s("'])(?:in|for|near|across|over|from|at|to|around|of|off|along|including|between|and|outside|toward|towards|north|south|east|west)\s+(?:the\s+)?$/i;

/** A name of one or more words with capitals, and what stands between two names in a list. */
const NAME = "\\p{Lu}[\\p{L}'’.-]*(?: \\p{Lu}[\\p{L}'’.-]*)*";
const JOIN = '(?:, (?:(?:and|AND|&) )?| (?:and|AND|&) )';
const COUNTY = '(?:[Cc]ount(?:y|ies)|COUNT(?:Y|IES)|[Pp]arish(?:es)?|[Bb]oroughs?|[Dd]istricts?)';
/** "for Allen, Barren and ... until": a name in a list that a small word opened and a time, a stop or "counties" closes. */
const LIST_BEFORE = new RegExp(
  `(?:^|\\s)(?:[Ii]n|[Ff]or|[Nn]ear|[Aa]cross|[Cc]over(?:s|ing)|[Ii]ncluding|[Aa]ffecting|IN|FOR|NEAR|ACROSS)\\s+(?:the\\s+)?(?:${NAME}${JOIN})+$`,
  'u',
);
const LIST_AFTER = new RegExp(
  `^(?:,\\s\\p{Lu}[^,]*(?:,|\\s(?:and|&)\\s)|\\s(?:and|&|AND)\\s\\p{Lu}|\\s(?:${COUNTY}|until|from|through|till|UNTIL|FROM|THROUGH)(?:\\s|[.,;:]|$)|\\.(?:\\s|$))`,
  'u',
);
/** The last name of a list that ends the line: "for Baker, Dougherty and Lancaster". */
const LAST_BEFORE = / (?:and|AND|&) $/;
const LAST = /^\s*$/;
/** "Baker, Dougherty and Lancaster counties" is a list of places wherever it stands. */
const LIST_OF_COUNTIES = new RegExp(`^(?:${JOIN}${NAME}(?= |,))* ${COUNTY}(?![\\p{L}])`, 'u');

/** "LANCASTER COUNTIES UNTIL" is about Lancaster: ordinary words before and after the name are cut, and what follows "County". */
function trimmed(run: string): { skip: number; name: string; county: boolean } {
  const plain = (w: string) => {
    const [t = ''] = tokens(w);
    return NO_PLACE.has(t) && !GENERIC.has(t);
  };
  const words = run.split(' ');
  let from = 0;
  while (from < words.length - 1 && plain(words[from] as string)) from++;
  const county = words.findIndex((w, k) => k > from && new RegExp(`^${COUNTY}$`, 'u').test(w));
  let to = county < 0 ? words.length : county + 1;
  while (county < 0 && to > from + 1 && plain(words[to - 1] as string)) to--;
  const skip = words.slice(0, from).join(' ').length + (from ? 1 : 0);
  return { skip, name: words.slice(from, to).join(' '), county: county > 0 };
}

/**
 * Names in the rewrite of which no word stands in the official text. English only: in other languages names are
 * translated, and in Hindi they are written in other letters.
 */
export function strangePlaces(rewrite: string, known: ReadonlySet<string>): Span[] {
  const out: Span[] = [];
  for (const line of rewrite.matchAll(/[^\n]+/g)) {
    const long = line[0].match(/[A-Za-z]{4,}/g) ?? [];
    const title = long.length > 2 && long.filter((t) => /^[A-Z]/.test(t)).length / long.length > 0.6;
    const pattern =
      /\p{Lu}[\p{L}\p{M}'’-]*(?:(?: (?:of|the|del?|la|las|los|el|du|and) | )\p{Lu}[\p{L}\p{M}'’-]*)*/gu;
    for (const m of line[0].matchAll(pattern)) {
      const opens = /(?:^|[.!?:;•*–—-]\s*|["“(]\s*)$/.test(line[0].slice(0, m.index));
      for (const part of m[0].matchAll(
        /[\p{L}\p{M}'’-]+(?: (?!(?:and|And|AND) )[\p{L}\p{M}'’-]+)*?(?= (?:and|AND) |$)/gu,
      )) {
        const joined = /^(?:and|AND) /i.exec(part[0])?.[0].length ?? 0;
        const whole = part[0].slice(joined);
        const { skip, name, county } = trimmed(whole);
        // "RVs" and "ATVs" are things, "I'll" is somebody.
        if (/^(?:[A-Z]{2,5}s|I['’]\p{L}+)$/u.test(name)) continue;
        const at = m.index + part.index + joined + skip;
        // "Escambia County, Fla.": the state, when the official text gives it in any form.
        const last = name.split(' ').at(-1) ?? '';
        const state =
          line[0][at + name.length] === '.'
            ? tokens(STATES[SHORT_STATES[last.toLowerCase()] ?? ''] ?? '')
            : [];
        const words = tokens(name);
        if (state.length && state.every((t) => has(known, t))) words.pop();
        // "Mo." and "Va." have two letters, and count after a comma only: "Lee County, Mo."
        const other = state.length && /, $/.test(line[0].slice(0, at)) && !state.some((t) => has(known, t));
        const strange = words.filter(
          (t) => (t.length > 2 || other) && !NO_PLACE.has(t) && !GENERIC.has(t) && !has(known, t),
        );
        if (!strange.length || words.some((t) => !GENERIC.has(t) && !NO_PLACE.has(t) && has(known, t)))
          continue;
        // The first word of a sentence has a capital whatever it is. Two capitals, or "Xyz County", make a name.
        const single = opens && part.index === 0 && !/\s\p{Lu}/u.test(part[0]);
        const lead = line[0].slice(0, at);
        // "Your Santa hats": what belongs to somebody is no place.
        if (/\b(?:your|my|his|her)\s$/i.test(lead)) continue;
        const rest = line[0].slice(at + name.length);
        const counted = county || LIST_OF_COUNTIES.test(rest);
        if (single && !counted) continue;
        const listed =
          LIST_BEFORE.test(lead) &&
          (LIST_AFTER.test(rest) || (LAST_BEFORE.test(lead) && LAST.test(rest) && !name.includes(' ')));
        if (title && !counted && !listed && !other && !PLACE_AFTER.test(line[0].slice(0, m.index))) continue;
        out.push(spanOf(rewrite, line.index + at, line.index + at + name.length));
      }
    }
  }
  return out;
}
