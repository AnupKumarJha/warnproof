import { isOrder } from './actions/english.ts';

/** Does the alert say where? In words a person can use, and in shapes a map can draw. */

const COUNTED =
  /^\s*(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|few|some|many|several|all|isolated|various|different|multiple)\s+(?:districts?|blocks?|counties|municipalities|provinces|regions|zones|areas?|places?|parts?|tehsils?|talukas?|mandals?|villages?|states?|locations?|stations?|sites?|isolated places)\b/i;
const NUMBERED = /^\s*(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)/i;
const EVERYWHERE =
  /^(?:your area|the area|affected areas?|whole (?:country|state|area)|entire (?:country|state)|country ?wide|state ?wide|nation ?wide|unknown|na|n\/a|nil|none|null|-+|all)$/i;
/** "Fog for the State" names the weather, not the place. */
const HAZARD_FOR = /^(?:fog|rain|heat|cold|wind|snow|flood|thunder\w*|lightning|weather)\b.{0,20}\bfor\b/i;

export type Vagueness = 'empty' | 'count' | 'generic';

/** Why an area description names no place, or undefined when it seems to name one. */
export function areaIsVague(desc: string, event: string): Vagueness | undefined {
  const d = desc.replace(/\s+/g, ' ').trim();
  if (!d) return 'empty';
  if (COUNTED.test(d)) return NUMBERED.test(d) ? 'count' : 'generic';
  if (EVERYWHERE.test(d) || d.toLowerCase() === event.toLowerCase() || HAZARD_FOR.test(d)) return 'generic';
  return undefined;
}

/** The number an area description starts with, as written: "4", "four". */
export const countIn = (desc: string): string => NUMBERED.exec(desc)?.[0].trim() ?? '';

/** Capitalised words that follow "in", "for" or "from" without being places. */
const NOT_A_PLACE =
  /^(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec|Mon|Tues?|Wed|Thurs?|Fri|Sat|Sun|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Christmas|SDMA|NDMA|DDMA|IMD|UTC|IST|GMT|AM|PM|Heavy|Strong|Severe|Moderate|Dense|Very|Light|Rain|Snow|Wind|Winds|Fog|Flood|Thunder\w*|Yellow|Orange|Red|Green|Emergency|Warning|Watch|Alert|Advisory|This|The|Your|You|If|All|Some|Many|Few)$/i;

/** "Flood Alert Tilwara – Agastyamuni": a title and then the name, with no small word between them. */
const AFTER_TITLE = /\b(?:alert|warning|watch|advisory)[\s:*_–—-]+(\p{L}[\p{L}'-]{2,})/giu;
const NOT_AFTER_TITLE =
  /^(?:Issued|In|On|At|By|Of|For|From|Until|Till|Valid|Level|No|Now|Is|Are|Has|Remains?|Continues?|Extended|Updated?|Cancell?ed|Expires?|Please|Do|Don't|Never|People|Residents|Fishermen|High|Low|Very|There|It|We|Expect|Expected|Possible|Likely|Message|System|Test|Statement)$/i;

/** Words that tell a reader "here" without saying where here is. */
export const YOUR_AREA =
  /\b(?:in|over|across) your (?:area|district|region|locality)\b|(?:आपके|आप के|उक्त|इन)\s+(?:जनपद|जिल|ज़िल|क्षेत्र|इलाक)[\p{L}\p{M}]*/iu;

const HINDI_LIST = /(?<![\p{L}\p{M}-])[\p{L}\p{M}-]+,\s*[\p{L}\p{M} -]+?\s(?:में|के|जिल|जनपद)/u;
/** "over 4 districts of Northfield and Easton" gives a count, so the name after it does not answer "is it me?". */
const COUNT_OF = /\b\d+\s+districts? of [A-Z][\w&]*(?: (?:and |of )?[A-Z]\w*)*/g;
const AFTER_PREPOSITION =
  /\b(?:over|in|at|near|around|across|of|for|from|between|along|to)\s+(?:the\s+|plains of\s+|parts of\s+|districts? of\s+)?([A-Z][\p{L}'.-]+)/gu;

/** Is a named place written in the words themselves? Undefined for languages this cannot read. */
export function namesPlace(text: string, language: string): boolean | undefined {
  if (/^hi/i.test(language)) {
    if (YOUR_AREA.test(text)) return false;
    return HINDI_LIST.test(text) || undefined;
  }
  if (!/^en/i.test(language)) return undefined;
  const flat = text.replace(/\s+/g, ' ').replace(COUNT_OF, ' ');
  for (const m of flat.matchAll(AFTER_PREPOSITION))
    if (!NOT_A_PLACE.test((m[1] as string).replace(/[.,]+$/, ''))) return true;
  for (const m of flat.matchAll(AFTER_TITLE)) {
    const word = m[1] as string;
    if (/^\p{Lu}/u.test(word) && !NOT_A_PLACE.test(word) && !NOT_AFTER_TITLE.test(word) && !isOrder(word))
      return true;
  }
  return false;
}

export type ShapeFault =
  | { reason: 'shape.pair' | 'shape.earth'; value: string }
  | { reason: 'shape.points' | 'shape.same'; value: number }
  | { reason: 'circle.form' | 'circle.earth'; value: string }
  | { reason: 'shape.open'; value: string };

const PAIR = /^[-+]?\d+(\.\d+)?,[-+]?\d+(\.\d+)?$/;
const onEarth = (pair: string): boolean => {
  const [latitude, longitude] = pair.split(',').map(Number) as [number, number];
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
};

/** CAP 1.2 section 3.2.4: at least four pairs, the first the same as the last. */
export function polygonFault(polygon: string): ShapeFault | undefined {
  const points = polygon.split(/\s+/).filter(Boolean);
  const odd = points.find((p) => !PAIR.test(p));
  if (odd) return { reason: 'shape.pair', value: odd.slice(0, 30) };
  if (points.length < 4) return { reason: 'shape.points', value: points.length };
  if (points[0] !== points.at(-1)) return { reason: 'shape.open', value: points[0] as string };
  const off = points.find((p) => !onEarth(p));
  if (off) return { reason: 'shape.earth', value: off };
  // Four pairs that are one or two places enclose nothing.
  const places = new Set(points.map((p) => p.split(',').map(Number).join())).size;
  return places < 3 ? { reason: 'shape.same', value: places } : undefined;
}

/** CAP 1.2 section 3.2.4: "latitude,longitude radius", the radius in kilometres. */
export function circleFault(circle: string): ShapeFault | undefined {
  const [centre = '', radius = '', ...rest] = circle.trim().split(/\s+/);
  if (!PAIR.test(centre) || !/^\+?\d+(\.\d+)?$/.test(radius) || rest.length)
    return { reason: 'circle.form', value: circle.trim().slice(0, 30) };
  return onEarth(centre) ? undefined : { reason: 'circle.earth', value: centre };
}

/** One international foot is exactly 0.3048 m (NIST SP 811, Appendix B). */
export const METRES_PER_FOOT = 0.3048;
export const feetToMetres = (feet: number): number => feet * METRES_PER_FOOT;
export const metresToFeet = (metres: number): number => metres / METRES_PER_FOOT;
