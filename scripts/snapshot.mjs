// Counts how often each check fires on a folder of real alerts. Writes counts only, never words or names.
//   node scripts/snapshot.mjs [DIR]          prints the counts for the three samples in DIR (default data/private)
//   node scripts/snapshot.mjs [DIR] --write  also writes data/snapshot.json
//   node scripts/snapshot.mjs [DIR] --check  fails when the counts differ from data/snapshot.json
// DIR holds national-feed/*.xml, world-sample/<country code>-*.xml and us-nws.json (from api.weather.gov/alerts/active).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECKS, countWithTables, proofreadAlert, RULES_VERSION, readAlert } from '../lib/index.js';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--')) ?? 'data/private';
const WEIGHTS = ['mend', 'ask', 'note'];

/** An alert counts once per check, under its heaviest mark. */
function row(id, alerts, countryCodes, validStructure, keepsRules) {
  const marks = Object.fromEntries(CHECKS.map((c) => [c, { mend: 0, ask: 0, note: 0 }]));
  const parts = [];
  let sixteenBit = 0;
  const hindi = { blocks: 0, messagesToday: 0, messagesWithTables: 0 };
  for (const alert of alerts) {
    const proof = proofreadAlert(alert);
    for (const check of CHECKS) {
      const heaviest = WEIGHTS.find((w) => proof.marks.some((m) => m.check === check && m.weight === w));
      if (heaviest) marks[check][heaviest]++;
    }
    for (const phone of proof.phones) {
      if (!phone.text) continue;
      const messages = phone.sms.parts.length;
      parts.push(messages);
      if (phone.sms.encoding === 'UCS-2') sixteenBit++;
      if (!/^hi/i.test(alert.infos[phone.info].language)) continue;
      hindi.blocks++;
      hindi.messagesToday += messages;
      hindi.messagesWithTables += countWithTables(phone.text, 'hi')?.parts.length ?? messages;
    }
  }
  parts.sort((a, b) => a - b);
  return {
    id,
    alerts: alerts.length,
    countryCodes,
    validStructure,
    keepsRules,
    languageBlocks: parts.length,
    sixteenBit,
    partsMedian: parts[parts.length >> 1],
    partsMax: parts.at(-1),
    oneMessage: parts.filter((n) => n === 1).length,
    marks,
    ...(hindi.blocks ? { hindi } : {}),
  };
}

function folder(name, id) {
  const files = readdirSync(join(dir, name)).filter((f) => f.endsWith('.xml'));
  const readings = files.map((f) => readAlert(readFileSync(join(dir, name, f))));
  const countries = name === 'world-sample' ? new Set(files.map((f) => f.slice(0, 2))).size : 1;
  const alerts = readings.flatMap((r) => (r.alert ? [r.alert] : []));
  return row(
    id,
    alerts,
    countries,
    readings.filter((r) => r.schemaValid).length,
    readings.filter((r) => r.validCap).length,
  );
}

/** The US service also publishes its alerts as JSON, with the same fields under other names. */
function fromJson(p) {
  const info = {
    index: 0,
    language: 'en-US',
    languageDeclared: true,
    event: p.event,
    responseTypes: [p.response],
    urgency: p.urgency,
    severity: p.severity,
    certainty: p.certainty,
    effective: p.effective,
    onset: p.onset ?? undefined,
    expires: p.expires,
    senderName: p.senderName,
    headline: p.headline ?? '',
    description: p.description ?? '',
    instruction: p.instruction ?? '',
    web: '',
    contact: '',
    parameters: Object.entries(p.parameters).map(([k, v]) => [k, v[0]]),
    // The JSON form carries zone codes instead of shapes, so WHERE-3 has nothing to read here.
    areas: [{ desc: p.areaDesc, polygons: [], circles: [], geocodes: [['UGC', 'not read']] }],
  };
  const { id: identifier, sender, sent, status, messageType: msgType } = p;
  return { identifier, sender, sent, status, msgType, scope: 'Public', references: '', infos: [info] };
}

if (!existsSync(join(dir, 'national-feed'))) {
  console.error(`No alerts in ${dir}. The samples are not in this repository; see data/SOURCES.md.`);
  process.exit(2);
}
const nws = JSON.parse(readFileSync(join(dir, 'us-nws.json'), 'utf8')).features.map((f) =>
  fromJson(f.properties),
);
const samples = [
  folder('national-feed', 'one-national-feed'),
  folder('world-sample', 'world-sample'),
  row('us-nws', nws, 1, null, null),
];
const stored = JSON.parse(readFileSync('data/snapshot.json', 'utf8'));
const now = { taken: stored.taken, rules: RULES_VERSION, samples };
for (const s of samples) {
  console.log(`\n${s.id}: ${s.alerts} alerts, ${s.languageBlocks} language blocks`);
  for (const c of CHECKS) {
    const m = s.marks[c];
    const old = stored.samples.find((x) => x.id === s.id)?.marks[c];
    const changed = WEIGHTS.some((w) => m[w] !== old?.[w])
      ? `   stored: ${WEIGHTS.map((w) => old?.[w]).join(' / ')}`
      : '';
    console.log(`  ${c.padEnd(9)}mend ${m.mend}, ask ${m.ask}, note ${m.note}${changed}`);
  }
}
if (args.includes('--write')) writeFileSync('data/snapshot.json', `${JSON.stringify(now, null, 1)}\n`);
if (args.includes('--check') && JSON.stringify(now) !== JSON.stringify(stored)) {
  console.error('\nThe counts differ from data/snapshot.json.');
  process.exit(1);
}
