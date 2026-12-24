/**
 * One suggestion from the official US templates, offered only when the event has the same name. There is no template
 * for fog, heat, cold or river floods, so nothing is offered for them.
 */
import { findActions } from '../../core/index.ts';

export interface Advice {
  text: string;
  /** Machine-drafted Hindi that no native reader has checked. The page says so beside it. */
  draft: boolean;
}

/**
 * The Hindi templates are long and hard to follow in this part, so their words are not offered. These say the same in
 * short sentences.
 */
const SAME_DANGER: [event: RegExp, template: string, hindi: string][] = [
  [
    /\btornado\b|बवंडर/i,
    'Tornado Warning',
    'पक्के मकान की सबसे निचली मंज़िल पर, अंदर के कमरे में जाएँ। खिड़कियों से दूर रहें।',
  ],
  [/\bflash[ -]?flood|अचानक बाढ़|आकस्मिक बाढ़/i, 'Flash Flood Warning', 'बाढ़ के पानी में न जाएँ। ऊँची जगह पर जाएँ।'],
  [
    /\bthunder ?storm|\blightning\b|गरज|बिजली गिर|वज्रपात/i,
    'Severe Thunderstorm Warning',
    'पक्के मकान के अंदर रहें। खिड़कियों से दूर रहें।',
  ],
  [/\bsnow squall/i, 'Snow Squall Warning', 'गाड़ी धीमी करें या यात्रा टाल दें।'],
  [
    /\bdust ?storm|धूल भरी आंधी|धूल भरी आँधी/i,
    'Dust Storm Warning',
    'गाड़ी चला रहे हों तो सड़क से दूर रोकें और बत्तियाँ बंद करें।',
  ],
  [
    /\b(?:hurricane|cyclone|typhoon)\b|चक्रवात/i,
    'Hurricane Warning',
    'तीन दिन का खाना, पानी, नकदी और दवाएँ साथ रखें।',
  ],
  [/\btsunami\b|सुनामी/i, 'Tsunami Warning', 'समुद्र तट से दूर रहें। अभी ऊँची जगह पर जाएँ।'],
  [/\bearthquake\b|भूकंप|भूकम्प/i, 'Earthquake Warning', 'नीचे झुकें, मेज़ के नीचे सिर ढकें और उसे पकड़े रहें।'],
  [/\bavalanche\b|हिमस्खलन/i, 'Avalanche Warning', 'यह इलाक़ा छोड़ दें। अधिकारियों के कहने तक वापस न जाएँ।'],
  [/\bboil water\b/i, 'Boil Water Advisory', 'पीने और खाना बनाने का पानी तीन मिनट तक उबालें।'],
];

export async function officialAdvice(event: string, language: string): Promise<Advice | undefined> {
  const [, name, hindi] = SAME_DANGER.find(([pattern]) => pattern.test(event)) ?? [];
  const tag = language.toLowerCase().split('-')[0];
  if (!name || !hindi) return undefined;
  if (tag === 'hi') return { text: hindi, draft: true };
  if (tag !== 'en') return undefined;
  const { default: fcc } = await import('../../../data/fcc-templates.json');
  const text = fcc.languages.find((l) => l.tag === tag)?.texts[fcc.templates.indexOf(name)];
  if (!text) return undefined;
  const actions = (findActions(text, tag) ?? []).filter((a) => a.kind === 'action');
  let at = 0;
  const sentences = text.split(/(?<=[.।])\s+/).filter((sentence) => {
    const from = text.indexOf(sentence, at);
    at = from + sentence.length;
    return !sentence.includes('[') && actions.some((a) => a.from < at && a.to > from);
  });
  return sentences.length ? { text: sentences.join(' '), draft: false } : undefined;
}

/** Every Hindi sentence that can be offered, so that a test can hold them to the tool's own check. */
export const HINDI_ADVICE: readonly string[] = SAME_DANGER.map(([, , hindi]) => hindi);
