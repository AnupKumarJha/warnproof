/**
 * Does the text say that an alert is in force? "A warning is in effect" does. "If a warning is issued", "ways to receive
 * warnings", "a watch is not a warning", "the warning was lifted" and "no warning is in effect" do not.
 */
import { primary } from '../language.ts';
import { fold } from './fold.ts';
import type { LevelSaid } from './levels.ts';

/** mentioned: the word stands there, but no alert is said to run. over: it ran. denied: the text says there is none. */
export type Force = 'in force' | 'mentioned' | 'over' | 'denied';

/** Up to 50 letters without a comma in which no new thought begins: "Snow could be deep as a Winter Storm Warning ..." has one. */
const SAME_THOUGHT =
  '(?:(?!\\b(?:as|while|under|because|since|with|after|where|through|and (?:a|an|the))\\b)[^.!?;:,\\n]){0,50}$';
/** "If a warning is issued", "should a warning be issued": a level that is not in force. */
const ONLY_IF = new RegExp(`\\b(?:if|should|unless)\\b${SAME_THOUGHT}`);
/** "Be alert for possible Flood Warnings", "before a warning". Not so when the words go on: "when a warning takes effect". */
const NOT_YET = new RegExp(
  `\\b(?:when|until|before|alert for|prepared? for|may be|could be|might be|later|upgraded?|listen(?:ing)? (?:for|to)|means?|monitor|follow|heed)\\b${SAME_THOUGHT}|\\b(?:possible|potential|latest|future|additional|further)\\s+(?:(?!(?:in|of|under|from|during|is|are|as|while|with)\\b)[\\w-]+\\s+){0,3}$`,
);
const RUNS =
  /^(?:\s+(?:for|in)\b[^.!?;:\n]{0,60}?)?\s+(?:(?:that|which|will|is|are|was|were|has|have|had|been|be)\s+){0,3}(?:(?:in|into) (?:effect|force)|takes?|took|taking|goes|go|went|comes?|came|kicks?|begins?|began|starts?|started|ends?|expires?|lifted|lifts?|remains?|continues?|covers?|runs?|lasts?)\b/;
/** "Have more than one way to get warnings", "stay tuned for warnings": how to hear of alerts that may come. */
const TO_HEAR_OF_IT = new RegExp(
  `\\b(?:ways? (?:to|of)|receiv\\w*|get|gets|getting|hear\\w*|tuned|tune in|sign(?:ed|ing)? up|subscrib\\w*|phones?|radios?|apps?|sirens?|notif\\w*|enabled?|turn(?:ed)? on|check\\w*|look(?:ing)? (?:out )?for|watch(?:ing)? (?:out )?for|wait\\w* for|expect\\w*|ready for|act on|respond to|react to|attention to|take|ignor\\w*|in case of|in the event of|sources? (?:of|for)|updates? (?:on|and))\\b${SAME_THOUGHT}|\\b(?:(?<!just )any|every|each|first|next)\\s+$`,
);
/** After "a" and "the" the same words may still speak of an alert that runs: "Mobile gets a tornado warning until 6". */
const HAS_A_TIME =
  /^(?:\s+(?:for|in)\b[^.!?;:\n]{0,60}?)?\s+(?:until|till|through|from|starting|beginning|effective)\b/;
/** "A watch is less than a warning", "the difference between a watch and a warning", "it could become a warning". */
const COMPARED =
  /\b(?:than|unlike|same as|different from|differs from|difference between|step (?:below|up from|down from)|below|short of|ahead of|versus|vs\.?|becomes?|turn(?:s|ed)? into|lead(?:s)? to|(?:between|unlike) (?:a |the )?(?:[\w-]+ ){0,3}(?:watch|warning|advisory|statement) (?:and|or)) (?:a |an |the )?$/;
/** "A High Wind Warning means ..." explains the word, and "warnings can be issued at any time" speaks of others. */
const EXPLAINED =
  /^\s*(?:(?:would |will )?means?|is issued when|is issued if|(?:may|can|could|might) (?:also |still |quickly |soon )?(?:be issued|be needed|follow)|seriously)\b/;

const GONE =
  '(?:cancell?ed|called off|withdrawn|discontinued|rescinded|expired|ended|replaced|lifted|dropped|allowed to expire|no longer (?:in (?:effect|force)|active|valid))';
/** "at 10 a.m. Thursday", "Friday morning": after "is lifted", a time that is still to come. */
const A_TIME =
  '\\s+(?:(?:at|on|by|from|after|around|about|early|late|later|shortly|this|just)\\s+)*(?:\\d|(?:noon|midnight|mid-?\\w+|dawn|tonight|tomorrow|morning|afternoon|evening|overnight|(?:sun|mon|tues|wednes|thurs|fri|satur)day|christmas|new year)\\b)';
/**
 * The alert has ended: "has been cancelled", "was lifted at noon", "is over", "WARNING EXPIRED". Not so what is to come:
 * "expires at 10 a.m.", "will be lifted" and "is lifted at 10 a.m. Thursday" give an end.
 */
const OVER = new RegExp(
  '^(?:\\s+(?:now\\s+|already\\s+)?' +
    `${GONE}\\b|(?:\\s+(?:for|in|and|that|which|issued)\\b[^.!?;\\n]{0,60}?)?\\s+(?:` +
    `(?:has|have|had|was|were)\\s+(?:(?:been|now|already|since|just)\\s+){0,3}(?:${GONE}|over)\\b|` +
    `(?:is|are)\\s+(?:(?:now|already|being)\\s+){0,2}(?:${GONE}|over)\\b(?!${A_TIME})|` +
    'no longer (?:applies|apply|stands?|exists?|runs?|holds?)\\b))',
);
const OVER_BEFORE =
  /\b(?:replac(?:es|ed|ing)|cancel(?:s|led|ed|ling|ing)|lift(?:s|ed)|instead of|no longer (?:under|in|have|has|part of|covered by)|out from under) (?:the |a |an |any )?$/;

/* "No tornado watch is in effect": the opposite of the alert. */

/** What may stand between "no" and the level: "no active", "no lake-effect", "no Mobile County", "no watches or". */
const OF_NO =
  "(?:(?:active|current|valid|official|formal|such|more|public|weather|weather-related|local|\\w+-\\w+|(?:[\\w.'-]+ ){1,3}(?:county|parish|area)) )*";
const OR_ANOTHER =
  "(?:(?:[\\w'-]+ ){0,4}(?:warnings?|watch(?:es)?|advisor(?:y|ies)|alerts?|statements?)(?:,|,? (?:or|nor)) (?:a |an |any )?)*";
const ANY = `(?:a |an |any |the |this |that )?${OF_NO}${OR_ANOTHER}$`;
const NOT =
  "(?:\\bnot|n't|\\bcannot|\\bnever|\\bnobody|\\bno one|\\bnone of (?:[\\w'-]+ ){1,4}|\\bno (?:agency|office|forecasters?|officials?|authority|authorities|county|counties|part|parts)(?: of (?:[\\w'-]+ ){1,3}|(?: in)? [\\w'-]+)?) ";
const ALREADY =
  '(?:(?:yet|currently|actually|even|now|today|tonight|ever|officially|been|be|being|has|have|had|is|are|was|were) )*';
const DENIED_BEFORE = [
  `\\b(?:no|zero|without|neither|nor|nor is there|not under|not in|not (?=an?\\b|any\\b)|not one|not a single) ${ANY}`,
  `${NOT}${ALREADY}(?:a |an |any |one )${OF_NO}${OR_ANOTHER}$`,
  `${NOT}${ALREADY}(?:issu\\w+|post(?:s|ed|ing)?|declar\\w+|announc\\w+|activated?|have|see|seeing|got|get|need|expect(?:s|ed|ing)?|plan(?:s|ned|ning)?(?: to issue)?|under|in|inside|part of|included in|covered by|affected by|subject to|facing) ${ANY}`,
  `${NOT}${ALREADY}(?:issu\\w+|put|plac\\w+|included?) (?:(?!until|before|because|as)[\\w.,'-]+ ){1,6}?(?:(?:under|in|on) )?(?:a |an |any |the )${OF_NO}$`,
  `\\b(?:not true|false|untrue|no truth|rumou?rs?|hoax|not the case)\\b(?: (?:that|of|in|to|about|the|reports?|claims?))* (?:[\\w'-]+ ){0,4}(?:a |an |any )?$`,
  `\\b(?:declin\\w+ to (?:issue|post)|decided against(?: issuing| posting)?|decided not to (?:issue|post)|stopped short of(?: issuing)?|h(?:eld|olding) off(?: on)?(?: issuing)?|rul(?:ed|es|ing) out|refus\\w+ to issue|free (?:of|from)|clear of|outside(?: of)?|left out of|escap(?:ed|es)|avoid(?:ed|s)|spared) ${ANY}`,
].map((p) => new RegExp(p));
/** "No other watch is in effect" and "not just a watch" say nothing against the one that is. */
const NOT_THIS_ONE =
  /\b(?:no|not|n't|nor|any|without)(?: \w+){0,4} (?:other|new|further|additional|separate|second|just|only|merely|simply) (?:[\w'-]+ ){0,2}$|\bnot (?:just|only|merely|simply) /;
const WHERE = '(?: (?:for|in|on|over|across|covering|issued for)\\b[^.!?;:\\n]{0,60}?)?';
const DENIED_AFTER = new RegExp(
  `^${WHERE} (?:(?:is|are|was|were|has|have|had|will|does|do|did)(?: not|n't| never)|not|never)(?! yet (?:been )?(?:in|active|up)\\b) ` +
    '(?:(?:been|be|yet|currently|now|today|actually|even|officially|any longer) )*' +
    '(?:in (?:effect|force|place)\\b(?! (?:until|till|before|yet))|(?:active|issued|posted|declared|announced|activated|needed|necessary|planned|valid|real|true|out|up)\\b|expected\\b(?! to))|' +
    `^${WHERE} (?:is|was) (?:false|fake|a hoax|a mistake|an error|a rumou?r)\\b|` +
    '^\\s*[:?]\\s*(?:none|no|not today)\\b',
);
/** "They have not had an advisory this strong in weeks" compares alerts, and denies none. */
const LIKE_THIS = /^ (?:this \w+|like|as \w+ as|since|(?:in|for) (?:[\w-]+ )?(?:weeks|months|years))\b/;
/** "The watch does not cover Mobile County": against the alert only if that is one of its places. */
const NOT_FOR = new RegExp(
  `^${WHERE}:? (?:(?:do|does|did)(?: not|n't)|no longer) (?:apply|applies|cover|covers|include|includes|affect|affects|extend|reach|exist)\\b([^.!?;\\n]*)`,
);
const NOWHERE_ELSE =
  /^\s*(?:(?:to|here|us|you|now|today|tonight|anymore|any more|any longer|at this time)\b\s*)*[,:]?\s*$/;

/* Spanish. The danger and the place follow the level: "Aviso de tornado para Mobile". */

const ES_ANY =
  '(?:(?:el|la|los|las|un|una|ningun|ninguna|ningunos|ningunas|algun|alguna|este|esta|bajo|en|actualmente|ahora|hoy|vigentes?|activ[oa]s?) )*$';
const ES_DENIED_BEFORE = new RegExp(
  `\\bno es (?:cierto|verdad) que (?:\\w+ ){1,3}${ES_ANY}|(?:\\bno (?:hay|habra|habia|existen?|rige|rigen|tenemos|tiene|tienen|esta|estan|es|son|se (?:ha|han|espera|esperan|preve|preven)(?: \\w+)?|se (?:emitio|emitieron|declaro|publico)|(?:ha|han)(?: sido)? \\w+|emitio|emitieron)|\\bsin|\\bni|\\bningun|\\bninguna|\\btampoco hay|\\bdescart\\w+) ${ES_ANY}`,
);
const ES_REST =
  '(?: (?:de|del|por|para|en|sobre|meteorologic[oa]|especial|maritim[oa])\\b[^.!?;:,\\n]{0,90}?)?';
const ES_DENIED_AFTER = new RegExp(
  `^${ES_REST} no (?:(?:ha|han) sido emitid[oa]s?|se (?:ha|han) emitido|fue(?:ron)? emitid[oa]s?|(?:esta|estan|sigue|siguen|es|son) (?:(?:ahora|hoy|actualmente) )?(?:vigentes?|en (?:vigor|efecto|vigencia)|activ[oa]s?|emitid[oa]s?|valid[oa]s?)|rige|rigen|aplica|aplican|se aplica|se aplican)\\b(?! (?:hasta|antes|todavia|aun))`,
);
const ES_OVER = new RegExp(
  `^${ES_REST} (?:(?:ya no|dejo de) (?:esta|estan|estar|rige|rigen|regir|aplica|aplicar|sigue)\\b|(?:fue|fueron|ha sido|han sido|quedo|quedaron|esta|estan) (?:ya )?(?:cancelad|levantad|retirad|suspendid|anulad|reemplazad|sustituid)[oa]s?\\b|(?:ya )?(?:termino|expiro|vencio|finalizo|concluyo|se cancelo|se levanto|ha (?:terminado|expirado|vencido|finalizado|concluido))\\b)`,
);
const ES_OVER_BEFORE =
  /\b(?:cancel(?:o|aron|a|an|ado)|levant(?:o|aron|a|an)|retir(?:o|aron|a|an)|reemplaza|sustituye|ya no (?:hay|rige|esta bajo|estan bajo)|en lugar de(?:l)?) (?:(?:el|la|los|las|un|una|ningun|ninguna) )?$/;
/** "Tenga varias formas de recibir avisos", "si se emite un aviso", "un aviso no es una vigilancia". */
const ES_MENTIONED =
  /\b(?:si (?:se )?(?:emite|emiten|hay|recibe|escucha|declara)|en caso de|recib\w+|escuch\w+|atent[oa]s? a|pendientes? de|formas? de|maneras? de|sintonic\w+|consult\w+|sig(?:a|an) (?:los|las)|posibles?|futur[oa]s?|cualquier|antes de|que|diferencia entre|no es (?:lo mismo que )?)\b(?:(?!\b(?:hasta|vigente|para)\b)[^.!?;:,\n]){0,40}$/;
/** After these words "que" and the others still lead to an alert that runs. */
const ES_RUNS = /^[^.!?;\n]{0,80}\b(?:vigentes?|en (?:vigor|efecto)|hasta (?:las?|el|que) )/;

/* Hindi. "नहीं" comes after the level: "कोई चेतावनी लागू नहीं है". */

const HI_REST = '^(?:(?!न करें|नहीं|।)[^.!?\\n]){0,60}?';
const HI_LASTS = 'खत्म|ख़त्म|ख़त्म|समाप्त|हटा|हटी|रद्द|वापस';
const HI_DENIED = new RegExp(
  `^(?:(?!${HI_LASTS}|न करें|नहीं|।|,)[^.!?\\n]){0,60}?नहीं(?:\\s*(?:।|$|है|हैं|थी|रही|की गई|की है|हुई|दी गई|किया|लगाई))`,
  'u',
);
const HI_OVER = new RegExp(
  `${HI_REST}(?:${HI_LASTS})\\s*(?:ली गई|ले ली गई|दी गई|कर दी गई|की गई|हो गई|हो चुकी|की जा चुकी)`,
  'u',
);

const flat = (words: string): string =>
  fold(words)
    .replace(/\n(?!\n)/g, ' ')
    .replace(/ {2,}/g, ' ');

/** `isPlace` tells whether words name a place of the official alert. */
export function forceOf(
  text: string,
  level: LevelSaid,
  language: string,
  isPlace: (words: string) => boolean = () => false,
): Force {
  const lead = flat(text.slice(Math.max(0, level.from - 140), level.from));
  const tail = flat(text.slice(level.to, level.to + 140));
  const tag = primary(language);
  if (tag === 'es' && level.word) {
    if (ES_OVER.test(tail) || ES_OVER_BEFORE.test(lead)) return 'over';
    if (ES_DENIED_BEFORE.test(lead) || ES_DENIED_AFTER.test(tail)) return 'denied';
    return ES_MENTIONED.test(lead) && !ES_RUNS.test(tail) ? 'mentioned' : 'in force';
  }
  if (level.word && /\p{Script=Devanagari}/u.test(level.word)) {
    if (HI_OVER.test(tail)) return 'over';
    return HI_DENIED.test(tail) ? 'denied' : 'in force';
  }

  const near = lead.slice(-70);
  if (ONLY_IF.test(near)) return 'mentioned';
  if (!NOT_THIS_ONE.test(lead)) {
    if ((DENIED_BEFORE.some((p) => p.test(lead)) && !LIKE_THIS.test(tail)) || DENIED_AFTER.test(tail))
      return 'denied';
    const rest = NOT_FOR.exec(tail)?.[1];
    if (rest !== undefined && (NOWHERE_ELSE.test(rest) || isPlace(rest))) return 'denied';
  } else if (/\b(?:no|n't|without)\b/.test(near.slice(-40)) && !/\bjust|only|merely|simply\b/.test(near))
    return 'mentioned';
  if (OVER.test(tail) || OVER_BEFORE.test(lead)) return 'over';
  if (EXPLAINED.test(tail) || COMPARED.test(near)) return 'mentioned';
  if (RUNS.test(tail)) return 'in force';
  if (NOT_YET.test(near)) return 'mentioned';
  const several = /s$/i.test(level.text) && !/^(?:a|the|this)\b/i.test(level.text);
  if (/\b(?:this|the|today's|tonight's) $/.test(near)) return 'in force';
  return TO_HEAR_OF_IT.test(near) && (several || !HAS_A_TIME.test(tail)) ? 'mentioned' : 'in force';
}
