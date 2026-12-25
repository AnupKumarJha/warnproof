// Writes data/rewrite/us-alerts.json from data/private/us-nws.json (api.weather.gov/alerts/active, 24 December 2026).
// Keeps the fields a comparison reads. The senders' addresses, the shapes and the codes are left out, and the one
// address that stands inside a text is replaced. The alerts are works of the US government, in the public domain.
//   node scripts/us-alerts.mjs [FILE] [--check]
import { readFileSync, writeFileSync } from 'node:fs';

const KEEP = 'event sent onset ends expires senderName headline description instruction areaDesc'.split(' ');
const args = process.argv.slice(2);
const from = args.find((a) => !a.startsWith('--')) ?? 'data/private/us-nws.json';
const to = 'data/rewrite/us-alerts.json';

const noAddress = (value) => value.replace(/[\w.+-]+@[\w-]+(?:\.[a-z]{2,})+/gi, '[address left out]');
const alerts = JSON.parse(readFileSync(from, 'utf8')).features.map(({ properties: p }) => {
  const kept = { id: p.id.replace('urn:oid:2.49.0.1.840.0.', '') };
  for (const key of KEEP) if (p[key]) kept[key] = noAddress(p[key]);
  const line = p.parameters.NWSheadline?.join('\n');
  if (line) kept.nwsHeadline = noAddress(line);
  return kept;
});
const packed = `[\n${alerts.map((a) => JSON.stringify(a)).join(',\n')}\n]\n`;
if (/[\w.+-]+@[\w-]+\.[a-z]{2}/.test(packed)) throw new Error('An address is left in the texts.');
if (!args.includes('--check')) writeFileSync(to, packed);
else if (readFileSync(to, 'utf8') !== packed) {
  console.error(`${to} is out of date.`);
  process.exit(1);
}
console.log(`${alerts.length} alerts, ${Math.round(packed.length / 1000)} kB`);
