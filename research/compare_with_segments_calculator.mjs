// Compares message counts with sms-segments-calculator, a separate program by Twilio (MIT), on random texts.
//   npm run build:lib
//   npm install --no-save --prefix data/private/twilio sms-segments-calculator@1.3.1
//   node research/compare_with_segments_calculator.mjs [how many] [seed]
import { createRequire } from 'node:module';
import { countSms } from '../lib/index.js';

const require = createRequire(new URL('../data/private/twilio/', import.meta.url));
const { SegmentedMessage } = require('sms-segments-calculator');
const total = Number(process.argv[2] ?? 20_000);
let state = Number(process.argv[3] ?? 1) >>> 0;
/** mulberry32, so that a run can be repeated. */
const random = () => {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (list) => list[Math.floor(random() * list.length)];

const GSM = [...'@£$¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCXYZÄÖÑÜ§¿abcxyzäöñüà\n'];
const EXTENDED = [...'^{}\\[~]|€'];
const OTHER = ['क', 'कि', 'क्षा', '१', 'আ', 'ਮੀਂਹ', 'ம', 'پانی', '中', '한', 'Á', '’', '“', '—', '🌊', '👩‍👩‍👧', '🇮🇳', 'é'];
const kinds = {
  'plain alphabet': () => pick(GSM),
  'plain with two-part characters': () => (random() < 0.15 ? pick(EXTENDED) : pick(GSM)),
  'one odd character': () => pick(GSM),
  'many scripts and emoji': () => (random() < 0.5 ? pick(OTHER) : pick(GSM)),
};
let different = 0;
for (const [name, next] of Object.entries(kinds)) {
  let wrong = 0;
  const each = Math.ceil(total / Object.keys(kinds).length);
  for (let k = 0; k < each; k++) {
    const parts = Array.from({ length: 1 + Math.floor(random() * 700) }, next);
    if (name === 'one odd character') parts.splice(Math.floor(random() * parts.length), 0, pick(OTHER));
    const text = parts.join('');
    const ours = countSms(text);
    const theirs = new SegmentedMessage(text);
    if (ours.encoding === theirs.encodingName && ours.parts.length === theirs.segments.length) continue;
    if (wrong++ < 3)
      console.log(`  ${name}: ours ${ours.encoding} ${ours.parts.length}, theirs ${theirs.encodingName} ${theirs.segments.length}: ${JSON.stringify(text.slice(0, 80))}`);
  }
  console.log(`${name}: ${each} texts, ${wrong} different`);
  different += wrong;
}
process.exit(different ? 1 : 0);
