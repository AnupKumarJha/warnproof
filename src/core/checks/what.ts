import { type Block, clear, found, notJudged, type Verdict, wordsOf } from './block.ts';

const HAZARD =
  /\b(?:fog|rain\w*|flood\w*|storm\w*|thunder\w*|lightning|cyclon\w*|hurricane|typhoon|tornado|wind\w*|gale\w*|squall\w*|hail\w*|snow\w*|blizzard|ice|icy|frost\w*|freez\w*|avalanche|landslide|mudslide|rockfall|heat\w*|hot|cold|fire\w*|smoke|dust\w*|sand\w*|drought|earthquake|quake|tsunami|tidal|tide\w*|surf|swell|waves?|surge|volcan\w*|ash|eruption|wildfire|chemical|hazardous|gas|leak|outage|water|abduction|missing|seas?|visibility|air quality|pollution|epidemic|outbreak|chill|temperatures?|showers?|mist|small craft|landslip|current|collapse|explosion|radiation|spill)\b/i;
const HAZARD_HINDI =
  /कोहर|बारिश|वर्षा|बाढ़|तूफ|आंधी|आँधी|बिजली|वज्रपात|चक्रवात|बवंडर|हवा|ओलावृष्टि|ओले|बर्फ|हिमपात|पाला|ठंड|शीतलहर|शीत|लू|गर्मी|हिमस्खलन|हिमस्‍खलन|भूस्खलन|आग|धूल|सूखा|भूकंप|भूकम्प|सुनामी|लहर|धुंध|ज्वालामुखी|पानी|खतरनाक|हिमस्‌खलन/u;
/** Words of an event name that name no danger: "Yellow warning", "Alert". */
const DULL =
  /^(?:warning|alert|advisory|watch|notice|statement|update|emergency|severe|moderate|heavy|very|yellow|orange|red|green|level|weather|other|event|general)$/i;

export const namesHazard = (text: string): boolean => HAZARD.test(text) || HAZARD_HINDI.test(text);

const BEFORE =
  '(?:(?:very|flash|heavy|extremely|dense|severe|strong|high|extreme|coastal|river|urban|forest) )*';
const NAMED = new RegExp(
  `${BEFORE}${HAZARD.source}(?: (?:storm|squall|surge|wave|spray|spill|leak|outage))?`,
  'i',
);
const NAMED_HINDI = new RegExp(
  `(?:(?:अचानक|आकस्मिक|भारी|घना|घने|तेज|तेज़|भीषण|बहुत) )*(?:${HAZARD_HINDI.source})[\\p{L}\\p{M}]*`,
  'u',
);
/** The danger as the text names it, for a heading: "Flash flood". Undefined when no word for one is found. */
export const hazardIn = (text: string): string | undefined =>
  (NAMED_HINDI.exec(text) ?? NAMED.exec(text))?.[0].trim() || undefined;

/** WHAT-1: does the phone text name the danger, in general words or in the words of the event? */
export function what1({ info, phone, judged }: Block): Verdict {
  const lower = phone.text.toLowerCase();
  const eventWords = wordsOf(info.event).filter((w) => !DULL.test(w));
  // The last two letters may change: "flood", "flooding".
  const named = eventWords.some((w) => lower.includes(w.slice(0, Math.max(4, w.length - 2))));
  if (named || namesHazard(phone.text)) return clear;
  if (!judged) return notJudged;
  return found({
    weight: 'ask',
    field: 'phone',
    from: 0,
    to: 0,
    quote: phone.text.slice(0, 40),
    reason: 'hazard.none',
  });
}
