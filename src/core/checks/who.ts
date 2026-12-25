import { findGaps } from '../gaps.ts';
import { type Block, clear, found, notJudged, type Verdict, wordsOf } from './block.ts';

const AGENCY =
  /\b(?:authority|department|dept|service|office|agency|ministry|cent(?:er|re)|bureau|institute|observatory|police|government|council|commission|administration|directorate|division|unit|magistrate|collector(?:ate)?|commissionerate|control room|sheriff|fire (?:brigade|rescue|(?:and|&) rescue)|(?:disaster|emergency) management|civil defen[cs]e|NDRF|SDRF|[A-Z]?SDMA|NDMA|DDMA|IMD|INCOIS|CWC|NWS|EMA|Met(?: Office|eorolog\w+)?)\b/i;
/** "Butte County Fire:" signs a message, "Forest Fire:" names a danger. So the word before and the colon after decide. */
const FIRE_CREW =
  /\b(?:County|City|Town|Township|Municipal|Metro|Cal)\s+Fire\s*(?::|[-–—]\s|$)|\b(?:[A-Z]{1,4}FD|FDNY|CAL FIRE)\b/m;
const AGENCY_HINDI =
  /आपदा प्रब(?:ं|न्)धन|प्राधिकरण|विभाग|कार्यालय|एजेंसी|मंत्रालय|केंद्र|केन्द्र|प्रशासन|सरकार|आयोग|नियंत्रण कक्ष|कंट्रोल रूम|एसडीएमए|एनडीएमए|डीडीएमए|आईएमडी|एनडीआरएफ|एसडीआरएफ|जिलाधिकारी|ज़िलाधिकारी|ज़िलाधिकारी|जिलाधीश|कलेक्टर|मजिस्ट्रेट|पुलिस|SDMA|NDMA|IMD/u;
/** "Follow police instructions" and "पुलिस के निर्देश" name somebody else, not the one who is speaking. Initials such as SDMA still count, and so does "की ओर से", "on behalf of". */
const SOMEBODY_ELSE =
  /\b(?:follow|obey|heed|contact|call|inform|listen to|instructions? (?:of|from|by)|advice (?:of|from))\b[^.;:!\n]*|(?:आपदा प्रब(?:ं|न्)धन(?:\s+(?:विभाग|प्राधिकरण|कार्यालय))?|विभाग|प्रशासन|सरकार|पुलिस|जिलाधिकारी|ज़िलाधिकारी|कलेक्टर|नियंत्रण कक्ष|कंट्रोल रूम|कार्यालय)\s+(?:के|की|से|को)\s(?!ओर\s+से|तरफ़?\s+से|चेतावनी|सूचना)/giu;

/** The sender's own words, its initials, a short name in capitals, or any word for an agency. */
function isSigned({ info, phone, judged, sender }: Block): boolean {
  const text = phone.text;
  if (sender && text.includes(sender)) return true;
  const lower = text.toLowerCase();
  if (wordsOf(info.senderName).some((w) => w.length > 3 && lower.includes(w))) return true;
  const capitalised = info.senderName.split(/[^\p{L}]+/u).filter((w) => /^\p{Lu}/u.test(w));
  const initials = capitalised.map((w) => w[0]).join('');
  if (initials.length > 2 && text.includes(initials)) return true;
  if ((info.senderName.match(/[A-Z]{2,}/g) ?? []).some((w) => text.includes(w))) return true;
  const own = text.replace(SOMEBODY_ELSE, (words) => (/[A-Z]{3}/.test(words) ? words : ' '));
  return (judged === 'hi' && AGENCY_HINDI.test(own)) || AGENCY.test(own) || FIRE_CREW.test(own);
}

/** WHO-1: is anyone named as the sender in the words on the phone? */
export function who1(block: Block): Verdict {
  const { info, phone, judged } = block;
  if (isSigned(block)) return clear;
  const at = { field: 'phone', from: phone.text.length, to: phone.text.length, quote: '' } as const;
  // An unfilled sender slot is already marked by WHERE-1.
  if (!findGaps(phone.text, info.language).some((g) => g.kind === 'sender')) {
    if (info.senderName)
      return found({ ...at, weight: 'note', reason: 'sender.unsigned', values: { sender: info.senderName } });
    if (judged) return found({ ...at, weight: 'ask', reason: 'sender.none' });
  }
  return judged ? clear : notJudged;
}
