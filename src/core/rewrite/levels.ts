/** How strong is the alert? "Watch" and "Warning" are not the same promise, and Spanish has no agreed word for either. */
import { fold, spanOf } from './fold.ts';
import type { Span } from './types.ts';

export const LEVELS = ['Emergency', 'Warning', 'Watch', 'Advisory', 'Statement', 'Outlook', 'Alert'] as const;
/** "Alert" is a level only in names such as "Air Quality Alert". Elsewhere it is a general word. */
export type Level = (typeof LEVELS)[number];

export interface LevelSaid extends Span {
  level: Level;
  /** The words for the danger that stand with it, in lower case: ["flash", "flood"]. */
  hazard: string[];
  /** The word itself, when it is not English. */
  word?: string;
}

const HAZARD =
  /^(?:outage|tornado|thunderstorms?|storms?|storm-force|severe|flash|floods?|flooding|coastal|lakeshore|river|areal|winter|weather|snow|squalls?|blizzard|ice|icy|freezing|spray|freeze|frost|wind|winds|chill|high|extreme|excessive|cold|heat|gale|gale-force|hurricane|hurricane-force|tropical|surge|surf|rip|current|currents|craft|small|marine|special|seas|hazardous|brisk|dense|fog|smoke|dust|fire|red|flag|air|quality|stagnation|low|water|tsunami|earthquake|avalanche|beach|hazards?|lake|effect|local|boil|landslide|volcano|ashfall|typhoon|civil|child|evacuation|heavy|rain|critical|conditions|health|lightning|wildfire|dangerous|life-threatening)$/;
/** Words that make "emergency", "watch" or "statement" something else. */
const NOT_BEFORE: Partial<Record<Level, RegExp>> = {
  Emergency:
    /^(?:services?|crews?|officials?|responders?|management|managers?|numbers?|room|personnel|kits?|vehicles?|calls?|supplies|supply|shelters?|contacts?|plans?|situations?|declaration|alert|lights?|operations?|preparedness|agency|agencies|workers|assistance|help|only|travel)\b/,
  Warning:
    /^(?:signs?|lights?|signals?|people|residents|drivers|motorists|that|of|about|against|system|sirens?|area)\b/,
  Watch: /^(?:out|your|over|this|these|closely|carefully|and|where|how|local|as|television|tv|the)\b/,
  Alert: /^(?:to|system|app|apps)\b/,
};
const VERB_BEFORE =
  /(?:\b(?:to|and|or|please|should|must|will|can|closely|are|is|was|were|be|been|also|keep|we|they|officials?|forecasters)\s+)$/;
const ENGLISH =
  /(?<![\p{L}\p{M}\p{N}/._-])(emergency|emergencies|warnings?|watch(?:es)?|advisory|advisories|statements?|outlooks?|alerts?)(?![\p{L}\p{N}'-])/gu;
const LEVEL_OF: Record<string, Level> = {
  emergenc: 'Emergency',
  warning: 'Warning',
  watch: 'Watch',
  advisor: 'Advisory',
  statement: 'Statement',
  outlook: 'Outlook',
  alert: 'Alert',
};
const levelOf = (word: string): Level =>
  LEVEL_OF[Object.keys(LEVEL_OF).find((stem) => word.startsWith(stem)) ?? ''] as Level;

/** The danger words just before a level: "SEVERE THUNDERSTORM" in "a severe thunderstorm warning". */
function hazardBefore(text: string, at: number): { words: string[]; from: number } {
  const words: string[] = [];
  let from = at;
  for (let k = 0; k < 5; k++) {
    const m = /([\p{L}][\p{L}'-]*)[ \n]+$/u.exec(text.slice(Math.max(0, from - 30), from));
    const found = m?.[1];
    if (!m || !found) break;
    const joins = /^(?:and|or|&)$/.test(found);
    if (!HAZARD.test(found) && !(joins && words.length)) break;
    from -= m[0].length;
    if (!joins) words.unshift(found);
  }
  return { words, from };
}

/** Levels in English. "Watch for ice" and "emergency crews" are none. */
export function levelsEnglish(raw: string): LevelSaid[] {
  const text = fold(raw);
  const out: LevelSaid[] = [];
  for (const m of text.matchAll(ENGLISH)) {
    const found = m[1] as string;
    const level = levelOf(found);
    const from = m.index;
    const to = from + found.length;
    const { words, from: start } = hazardBefore(text, from);
    const after = text.slice(to, to + 24).replace(/^\s+/, '');
    const lead = text.slice(Math.max(0, from - 24), from);
    const capital = /^[A-Z]/.test(raw.slice(from));
    if (!words.length) {
      if (NOT_BEFORE[level]?.test(after)) continue;
      if (VERB_BEFORE.test(lead)) continue;
      // Waves "can sweep across the shoreline without warning".
      if (level === 'Warning' && /\b(?:without|little|fair|advance|any) $/.test(lead)) continue;
      if (
        level === 'Watch' &&
        !/(?:\b(?:a|the|this|under|that|no|any)\s+)$/.test(lead) &&
        !/^watches/.test(found)
      )
        continue;
      // "In an emergency, call ..." is no level.
      if (level === 'Emergency') continue;
      if (level === 'Statement' || level === 'Outlook') continue;
      if (
        level === 'Alert' &&
        !/(?:\b(?:an|the|this|under|weather|no|any)\s+)$/.test(lead) &&
        !(capital && /^[:!]/.test(after))
      )
        continue;
    } else if (
      level === 'Emergency' &&
      !/^(?:tornado|flood|flash|weather|surge|wind|fire|health|civil)$/.test(words.at(-1) ?? '')
    )
      continue;
    else if (
      level === 'Watch' &&
      VERB_BEFORE.test(text.slice(Math.max(0, start - 24), start)) &&
      /^for\b/.test(after)
    )
      continue;
    out.push({ ...spanOf(raw, start, to), level, hazard: words });
  }
  return out;
}

export type Agency = 'NWS' | 'FCC';
/** An agency writes the word for this level. With `only`, for these dangers and no other. */
export type Use = [agency: Agency, level: Level, only?: readonly string[]];
/** For these two Warnings the FCC writes "emergencia". For its other Warnings it writes "advertencia". */
const SUDDEN = ['Tornado', 'Flash Flood'] as const;
/**
 * Who uses which Spanish word for what. Sources, all in data/SOURCES.md: the English-Spanish dictionary of NWS Miami,
 * the product names of NWS Mobile, a newsletter of NWS San Juan, and the templates of the FCC (DA 25-12).
 * NWS Mobile itself writes "Advertencia de inundación" for a Flood Warning and "Advertencia de Bandera Roja" for a Red
 * Flag Warning, so the weather service appears twice under "advertencia".
 */
export const SPANISH: Record<string, { word: string; uses: Use[] }> = {
  aviso: { word: 'aviso', uses: [['NWS', 'Warning']] },
  advertencia: {
    word: 'advertencia',
    uses: [
      ['NWS', 'Advisory'],
      ['FCC', 'Warning'],
    ],
  },
  vigilancia: { word: 'vigilancia', uses: [['NWS', 'Watch']] },
  comunicado: { word: 'comunicado', uses: [['NWS', 'Statement']] },
  perspectiva: { word: 'perspectiva', uses: [['NWS', 'Outlook']] },
  emergencia: {
    word: 'emergencia',
    uses: [
      ['FCC', 'Emergency'],
      ['FCC', 'Warning', SUDDEN],
    ],
  },
  alerta: { word: 'alerta', uses: [['FCC', 'Alert']] },
};

/** The words of one newsroom: { Warning: 'advertencia', Watch: 'vigilancia', Advisory: 'aviso' }. */
export type LevelWords = Readonly<Partial<Record<Level, string>>>;
/** The Spanish words the tool looks for. */
export const SPANISH_WORDS: readonly string[] = Object.keys(SPANISH);
/** "advertencia, vigilancia, aviso": a newsroom's words for Warning, Watch and Advisory, in this order. Undefined unless they are three different words that the tool looks for. */
export function levelWords(list: string): LevelWords | undefined {
  const words = list.split(',').map((w) => fold(w).trim());
  const [Warning, Watch, Advisory] = words;
  const good =
    words.length === 3 && new Set(words).size === 3 && words.every((w) => SPANISH_WORDS.includes(w));
  return good ? ({ Warning, Watch, Advisory } as LevelWords) : undefined;
}

/** Does the agency write its word for this level of this danger? `hazard` holds words in lower case: ["flash", "flood"]. */
export const covers = ([, of, only]: Use, level: Level, hazard: readonly string[]): boolean =>
  of === level &&
  (!only ||
    only.some((name) =>
      name
        .toLowerCase()
        .split(' ')
        .every((w) => hazard.includes(w)),
    ));
/** Its word for such a danger, when it has a special one, comes before its word for the level. */
export const writtenFor = (
  level: Level,
  hazard: readonly string[],
): { word: string; agency: Agency; special: boolean }[] => {
  const all = Object.values(SPANISH).flatMap(({ word, uses }) =>
    uses
      .filter((use) => covers(use, level, hazard))
      .map(([agency, , only]) => ({ word, agency, special: Boolean(only) })),
  );
  return all.filter((u) => u.special || !all.some((o) => o.special && o.agency === u.agency));
};

/** The beginnings of Spanish words for a danger, with the English words that the names of alerts use. */
const DANGERS: [spanish: string, english: string][] = [
  ['tornado', 'tornado'],
  ['inundaci', 'flood flash coastal lakeshore areal river'],
  ['crecida', 'flood flash river'],
  ['costera', 'coastal beach'],
  ['viento', 'wind winds gale chill'],
  ['galerna', 'gale'],
  ['vendaval', 'gale'],
  ['temporal', 'gale storm'],
  ['tormenta', 'storm thunderstorm winter tropical'],
  ['invernal', 'winter storm weather'],
  ['nieve', 'snow winter blizzard lake'],
  ['nevada', 'snow winter blizzard lake'],
  ['ventisca', 'blizzard'],
  ['hielo', 'ice winter freezing'],
  ['helada', 'freeze frost freezing'],
  ['congelaci', 'freeze frost freezing'],
  ['frio', 'cold chill freeze'],
  ['calor', 'heat'],
  ['oleaje', 'surf seas'],
  ['marejada', 'surf surge seas'],
  ['resaca', 'rip surf beach'],
  ['corriente', 'rip current'],
  ['embarcaci', 'small craft'],
  ['huracan', 'hurricane'],
  ['tropical', 'tropical'],
  ['incendio', 'fire red'],
  ['bandera', 'red flag'],
  ['niebla', 'fog'],
  ['humo', 'smoke'],
  ['polvo', 'dust'],
  ['aire', 'air'],
  ['avalancha', 'avalanche'],
  ['tsunami', 'tsunami'],
];
/** Can Spanish and English words mean one danger? Yes too when the Spanish ones are not known, as in "para el condado". */
export function sameDanger(spanish: readonly string[], english: readonly string[]): boolean {
  const known = DANGERS.filter(([stem]) => spanish.some((s) => s.startsWith(stem)));
  return (
    !known.length ||
    !english.length ||
    known.some(([, words]) => words.split(' ').some((w) => english.includes(w)))
  );
}

const SPANISH_LEVEL =
  /(?<![\p{L}])(avisos?|advertencias?|vigilancias?|comunicados?|perspectivas?|emergencias?|alertas?)(?![\p{L}])/gu;
/** "servicios de emergencia" and "manténgase alerta" name no level, and "hasta nuevo aviso" is a time. */
const SPANISH_NOT_BEFORE =
  /(?:\b(?:nuevo|previo|proximo|sin)\s+|\b(?:servicios?|personal|equipos?|equipo|numeros?|caso|manejo|autoridades|vehiculos|suministros|kit|kits|llamadas|situacion|agencias?|gestion|refugios?|lineas?|centros?|planes|plan|administracion|estado)\s+(?:de\s+)?(?:la\s+|una\s+)?|\b(?:este|esten|estar|mantengase|mantenerse|mantenganse|permanezca|permanezcan|permanecer|sea|en)\s+)$/;
const SPANISH_NOT_AFTER = /^\s*(?:a los?|a las?|y\s+(?:prepar|atent)|inalambric|de emergencia inalambric)/;

export function levelsSpanish(raw: string): LevelSaid[] {
  const text = fold(raw);
  const out: LevelSaid[] = [];
  for (const m of text.matchAll(SPANISH_LEVEL)) {
    const found = m[1] as string;
    const word = found.replace(/s$/, '');
    const to = m.index + found.length;
    const lead = text.slice(Math.max(0, m.index - 40), m.index);
    if (SPANISH_NOT_BEFORE.test(lead) || SPANISH_NOT_AFTER.test(text.slice(to, to + 30))) continue;
    const hazard =
      /^\s+(?:especial\s+)?(?:de|por|para|sobre|maritim[oa]|meteorologic[oa])\s+(?:las?\s+|los?\s+)?([\p{L}]+(?:\s+(?:de\s+|en\s+)?[\p{L}]+)?)/u.exec(
        text.slice(to, to + 60),
      );
    const uses = SPANISH[word]?.uses[0];
    if (!uses) continue;
    out.push({
      ...spanOf(raw, m.index, to),
      level: uses[1],
      hazard: hazard?.[1]?.split(/\s+/) ?? [],
      word,
    });
  }
  return out;
}

/** Hindi has one everyday word, चेतावनी, for every level. Newspapers also write the English words in Hindi letters. */
const HINDI: [RegExp, Level, boolean][] = [
  [/आपात(?:काल)?(?:ीन)? स्थिति|आपातकाल|इमरजेंसी/gu, 'Emergency', false],
  [/वॉर्निंग|वार्निंग/gu, 'Warning', false],
  [/(?<![\p{L}\p{M}])(?:वॉच|वाच|निगरानी)(?![\p{L}\p{M}])/gu, 'Watch', false],
  [/एडवाइज़री|एडवाइजरी|एडवायजरी|परामर्श|सलाहकारी/gu, 'Advisory', false],
  [/चेतावनी|चेतावनियाँ|चेतावनियां/gu, 'Warning', true],
  [/अलर्ट/gu, 'Alert', true],
];

/** `general` says that the word stands for any level. */
export function levelsHindi(raw: string): (LevelSaid & { general: boolean })[] {
  return HINDI.flatMap(([pattern, level, general]) =>
    [...raw.matchAll(pattern)].map((m) => ({
      ...spanOf(raw, m.index, m.index + m[0].length),
      level,
      hazard: [],
      word: m[0],
      general,
    })),
  ).sort((a, b) => a.from - b.from);
}
