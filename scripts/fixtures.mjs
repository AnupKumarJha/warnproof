// Packs the alert files under data/ into two JSON files, so that the same import works in a page, in Node and in tests.
//   node scripts/fixtures.mjs           writes data/fixtures.json and data/examples.json
//   node scripts/fixtures.mjs --check   fails when they are out of date
// Files that are not plain UTF-8 text with "\n" line ends, and files with a signature, are kept as base64.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function pack(folder) {
  const out = {};
  const files = readdirSync(folder, { recursive: true }).map((f) => String(f).replaceAll('\\', '/'));
  for (const name of files.filter((f) => /\.(cap|xml)$/.test(f)).sort()) {
    const bytes = readFileSync(join(folder, name));
    const text = bytes.toString('utf8');
    const plain = Buffer.from(text).equals(bytes) && !/\r|\uFEFF|<(?:\w+:)?Signature/.test(text);
    out[name] = plain ? text : { base64: bytes.toString('base64') };
  }
  return `${JSON.stringify(out, null, 1)}\n`;
}

let stale = false;
for (const name of ['fixtures', 'examples']) {
  const packed = pack(`data/${name}`);
  if (!process.argv.includes('--check')) writeFileSync(`data/${name}.json`, packed);
  else if (readFileSync(`data/${name}.json`, 'utf8') !== packed) stale = true;
}
if (stale) {
  console.error('data/fixtures.json or data/examples.json is out of date. Run: npm run fixtures');
  process.exit(1);
}
