/** The official alert as a reader sees it, whether it came as a CAP file or as words. */
import { primary } from '../language.ts';
import { guessLanguage, readAlert } from '../read.ts';
import { isUtc, offsetOf } from '../time.ts';
import type { FileFault, Info } from '../types.ts';
import { asSaid, type Setting, settingAt, settingFrom } from './moments.ts';
import { type Place, placeOf, placesIn } from './places.ts';
import { type TimeSaid, timesSaid } from './said.ts';
import type { RewriteOptions, Span } from './types.ts';

export interface Official {
  kind: 'cap' | 'text';
  text: string;
  language: string;
  faults: FileFault[];
  /** The name of the event in the file, for example "Gale Warning". */
  event: string;
  times: TimeSaid[];
  /** Until when the event lasts, if the file says so in a field of its own. */
  ends?: TimeSaid;
  /** When the message expires. For the US service that is often earlier than the end of the event. */
  expires?: TimeSaid;
  starts?: TimeSaid;
  sent?: TimeSaid;
  setting: Setting;
  places: Place[];
  /** Where the list of areas begins in `text`. "Coastal waters out 15 NM" is a name and no amount. */
  area: number;
  /** The words of the instruction field. A CAP file has a place of its own for advice. */
  instruction?: Span;
  /** Web address and phone that stand in fields of the file, not in the words. */
  extra: string;
}

/** Small words, and the words a short warning is made of. "Stay alert." has no small word at all. */
const SPANISH =
  /^(?:el|la|los|las|de|del|en|y|para|por|con|una?|que|hasta|se|su|al|es|está|desde|o|no|aviso|advertencia|vigilancia|alerta|lluvias?|vientos?|nieve|tormentas?|inundaci[oó]n(?:es)?|pulgadas?|pies|millas|evite|viaje|manténgase)$/;
const ENGLISH =
  /^(?:the|of|and|to|for|with|in|is|are|until|from|a|on|will|by|at|near|stay|do|not|avoid|call|dial|no|there|this|was|were|has|have|been|effect|county|counties|issued|warning|watch|advisory|alert|snow|rain|winds?|storms?|floods?|flooding|inches|feet|miles|weather|today|tonight|tomorrow)$/;
/** Letters and small words of other languages in Latin letters. */
const OTHERS =
  /[ãõçœßłøåđ]|(?<![\p{L}])(?:les|des|une|dans|avec|und|der|die|das|bis|von|não|uma|em|até|nan|yon|ak|ng|mga|sa|il|di|che|della|för|och)(?![\p{L}])/giu;

/** "en", "es", "hi", another code, or "und". */
export const languageOf = (text: string): string => {
  const guess = guessLanguage(text);
  if (guess !== 'en' && guess !== 'und') return guess;
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const spanish = words.filter((t) => SPANISH.test(t)).length;
  const english = words.filter((t) => ENGLISH.test(t)).length;
  const others = (text.match(OTHERS) ?? []).length;
  if (spanish > english && spanish >= others * 2) return 'es';
  return english > spanish && english > others * 2 ? 'en' : guess;
};

/** Which language block to compare with: the one in the language of the rewrite, else the first. */
function blockFor(infos: readonly Info[], language: string): Info | undefined {
  return infos.find((i) => primary(i.language) === primary(language)) ?? infos[0];
}

/** The part of a plain alert that lists places: "* WHERE...", "Areas affected:". */
const WHERE =
  /(?:^|\n)\s*(?:\*\s*WHERE\.{3}|(?:areas?(?: affected| covered)?|affected areas?|locations?|zones?|counties)\s*:)\s*([^*]+?)(?=\n\s*\n|\n\s*\*|$)/gi;

function placesOfText(text: string): Place[] {
  const lists = [...text.matchAll(WHERE)].map((m) => ({
    words: m[1] as string,
    at: m.index + m[0].length - (m[1] as string).length,
  }));
  // A labelled list of areas is meant as one. A WHERE paragraph is prose and only stands in for it.
  const labelled = lists.find(({ at }) => /:\s*$/.test(text.slice(0, at)));
  const list = labelled ?? lists[0];
  if (list) return placesIn(list.words, list.at, text);
  const named = /\b(?:for|in)\s+((?:\p{Lu}[\p{L}'-]+)(?:(?:,? and |, | )(?:\p{Lu}[\p{L}'-]+))*)/u.exec(text);
  return named?.[1]
    ? placesIn(named[1], named.index + named[0].length - named[1].length, text).filter((p) =>
        p.core.some((t) => !/day$|ber$|ary$/.test(t)),
      )
    : [];
}

/** "EDT" and "EST" tell the season when the text gives no date. */
const summerIn = (text: string): boolean | undefined =>
  /\b(?:[ECMP]|AK)DT\b|daylight/.test(text)
    ? true
    : /\b(?:[ECMP]|AK)ST\b|standard time/i.test(text)
      ? false
      : undefined;

const zonesIn = (times: readonly TimeSaid[]): number[] => [...new Set(times.flatMap((t) => t.zones ?? []))];
const joinParts = (parts: readonly string[]): string => parts.filter((p) => p.trim()).join('\n\n');

export function readOfficial(
  input: string | Uint8Array,
  rewriteLanguage: string,
  options: RewriteOptions,
): Official | FileFault[] {
  const reading = readAlert(input, options.officialLanguage ? { language: options.officialLanguage } : {});
  const alert = reading.alert;
  if (!alert) return reading.faults;
  const given = {
    starts: options.starts && asSaid(options.starts, 'start'),
    ends: options.ends && asSaid(options.ends, 'end'),
  };
  const known = (times: TimeSaid[]) => ({
    ...(given.starts ? { starts: given.starts } : {}),
    ...(given.ends ? { ends: given.ends } : {}),
    times,
  });

  if (reading.kind === 'text') {
    // Two languages in one paste: only the block in the language of the rewrite is compared.
    const info = blockFor(alert.infos, rewriteLanguage);
    if (!info) return reading.faults;
    const text = info.headline;
    const times = timesSaid(text);
    const zones = zonesIn(times);
    const sent = options.sent ? asSaid(options.sent, 'issued') : undefined;
    return {
      kind: 'text',
      text,
      language: options.officialLanguage ?? languageOf(text),
      faults: reading.faults,
      event: '',
      ...known(times),
      ...(sent ? { sent } : {}),
      setting:
        options.sent && sent ? settingAt(options.sent, zones) : settingFrom(times, zones, summerIn(text)),
      places: placesOfText(text),
      area: text.length,
      extra: '',
    };
  }

  const info = blockFor(alert.infos, rewriteLanguage);
  if (!info) return [...reading.faults, ...reading.notices];
  const area = info.areas
    .map((a) => a.desc)
    .filter(Boolean)
    .join('; ');
  const said = joinParts([info.headline, info.description, info.instruction]);
  const text = joinParts([said || info.event, area]);
  const times = timesSaid(text);
  const zones = zonesIn(times);
  // A file in UTC does not say what the clock on the wall shows, so its times can only be compared when the words name a zone.
  const wall = !isUtc(alert.sent) || zones.length > 0;
  const setting = settingAt(alert.sent, zones.length ? zones : wall ? [offsetOf(alert.sent)] : []);
  const field = (time: string | undefined, role: TimeSaid['role']) =>
    wall && time ? asSaid(time, role) : undefined;
  const eventEnd = field(info.parameters.find((p) => p[0] === 'eventEndingTime')?.[1], 'end');
  const expires = field(info.expires, 'end');
  const starts = field(info.onset, 'start');
  const sent = field(alert.sent, 'issued');
  const offset = said ? text.length - area.length : 0;
  const advice = info.instruction.trim() ? info.instruction : '';
  const at = advice ? text.indexOf(advice, joinParts([info.headline, info.description]).length) : -1;
  return {
    kind: 'cap',
    text,
    ...(at >= 0 ? { instruction: { from: at, to: at + advice.length, text: advice } } : {}),
    language: primary(info.language) === 'es' && languageOf(text) !== 'es' ? languageOf(text) : info.language,
    faults: reading.faults,
    event: info.event,
    ...(eventEnd ? { ends: eventEnd } : {}),
    ...(expires ? { expires } : {}),
    ...(starts ? { starts } : {}),
    ...(sent ? { sent } : {}),
    ...known(times),
    setting: Number.isNaN(setting.today) ? settingFrom(times, zones, summerIn(text)) : setting,
    places: area
      ? info.areas.length > 1
        ? info.areas.flatMap((a) => {
            const at = text.indexOf(a.desc, offset);
            return a.desc.includes(';') || a.desc.includes(',')
              ? placesIn(a.desc, at, text)
              : [placeOf(a.desc, { from: at, to: at + a.desc.length, text: a.desc })];
          })
        : placesIn(area, offset, text)
      : placesOfText(text),
    area: area ? offset : text.length,
    extra: [info.web, info.contact, info.senderName].join('\n'),
  };
}
