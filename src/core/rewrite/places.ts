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

/** Words that describe a place and do not name it. */
const GENERIC = new Set(
  (
    'county counties parish parishes borough boroughs municipality city cities town towns village villages township area areas zone zones region regions district districts state states ' +
    'coast coastal coasts waters water bay bays sound inlet inlets lake lakes river rivers creek creeks island islands isle ocean sea seas gulf strait harbor harbour port beach beaches shore shores shoreline canal channel pass point points pt cape entrance ' +
    'mountain mountains mt valley valleys hills hill plains plain plateau basin canyon canyons desert foothills highlands peninsula interior slope slopes range ranges summit ridge ridges gap divide passes ' +
    'north south east west northern southern eastern western northeast northwest southeast southwest northeastern northwestern southeastern southwestern central middle upper lower inner outer far mid extreme inland offshore nearshore adjacent portions portion parts part including surrounding remainder rest most far ' +
    'from to of the and in at near along out nm miles mi kt feet ft above below between through for around over into with including excluding except national forest park indian reservation reserve metro metropolitan greater vicinity northward southward eastward westward downtown airport highway interstate route corridor road roads ' +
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
  new Set(tokens(text).flatMap((t) => [t, ...t.split('-')]));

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
    'christmas eve day new year years holiday thanksgiving hanukkah kwanzaa ' +
    'morning afternoon evening night midnight noon overnight early late dawn dusk weekend week hour hours minute minutes time times am pm a.m p.m est edt cst cdt mst mdt pst pdt akst akdt hst ast chst utc gmt et ct mt pt eastern central mountain pacific atlantic alaska hawaii standard daylight local ' +
    'national weather service nws noaa storm prediction center hurricane office forecasters forecaster meteorologists meteorologist officials official authorities authority agency government federal state county counties city emergency management alert alerts warning warnings watch watches advisory advisories statement statements outlook notice update updated issued effect effective breaking news source sources ' +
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
  for (const m of rewrite.matchAll(/(?<=[a-z,;]\s(?:and )?)\p{Lu}[\p{L}'’-]{2,}/gu)) {
    const [name = ''] = tokens(m[0]);
    if (NO_PLACE.has(name) || GENERIC.has(name) || !has(known, name)) continue;
    if (!out.some((o) => o.text === m[0])) out.push(spanOf(rewrite, m.index, m.index + m[0].length));
  }
  return out;
}

/** "in", "for" and "near" are followed by a place or a time, even in a headline where every word has its capital. */
const PLACE_AFTER =
  /(?:^|[\s("'])(?:in|for|near|across|over|from|at|to|around|of|off|along|including|between|and|outside|toward|towards|north|south|east|west)\s+(?:the\s+)?$/i;

/** "for Allen, Barren and ... until": a name in a list that a small word opened and a time or a stop closes. */
const LIST_BEFORE =
  /(?:^|\s)(?:in|for|near|across)\s+(?:the\s+)?(?:\p{Lu}[\p{L}'’.-]*\s?)+(?:,\s\p{Lu}[\p{L}'’. -]*)*(?:,\s(?:and\s)?|\sand\s)$/u;
const LIST_AFTER =
  /^(?:,\s\p{Lu}[^,]*(?:,|\sand\s)|\sand\s\p{Lu}|\s(?:until|from|through|till)\s|\.(?:\s|$))/u;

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
      const lead = line[0].slice(0, m.index);
      const opens = /(?:^|[.!?:;•*–—-]\s*|["“(]\s*)$/.test(lead);
      const rest = line[0].slice(m.index + m[0].length);
      if (title && !PLACE_AFTER.test(lead) && !(LIST_BEFORE.test(lead) && LIST_AFTER.test(rest))) continue;
      for (const part of m[0].matchAll(/[\p{L}\p{M}'’-]+(?: (?!and |And )[\p{L}\p{M}'’-]+)*?(?= and |$)/gu)) {
        const words = tokens(part[0]);
        const strange = words.filter(
          (t) => t.length > 2 && !NO_PLACE.has(t) && !GENERIC.has(t) && !has(known, t),
        );
        if (!strange.length || words.some((t) => !GENERIC.has(t) && !NO_PLACE.has(t) && has(known, t)))
          continue;
        // The first word of a sentence has a capital whatever it is. Two capitals, or "Xyz County", make a name.
        const single = opens && part.index === 0 && !/\s\p{Lu}/u.test(part[0]);
        if (single) continue;
        const from = line.index + m.index + part.index + (/^and /i.exec(part[0])?.[0].length ?? 0);
        out.push(spanOf(rewrite, from, line.index + m.index + part.index + part[0].length));
      }
    }
  }
  return out;
}
