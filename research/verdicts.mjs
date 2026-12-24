// Prints, as JSON, what Warnproof makes of every file in the folders given: valid or not, and the words it read.
// Used by compare_with_libxml2.py.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readAlert } from '../lib/index.js';

const out = {};
for (const folder of process.argv.slice(2))
  for (const name of readdirSync(folder).filter((f) => /\.(xml|cap)$/.test(f))) {
    const path = join(folder, name);
    const { faults: all, alert, schemaValid } = readAlert(readFileSync(path));
    // libxml2 knows only the schema. Rules that go beyond it are ours alone and are left out of the comparison.
    const faults = all.filter((f) => f.code !== 'rule');
    const words = alert?.infos.map((i) => [i.event, i.headline, i.description, i.instruction, i.areas[0]?.desc ?? '']);
    out[path] = { valid: schemaValid, why: faults[0] ? `${faults[0].code} ${faults[0].path}` : '', words };
  }
process.stdout.write(JSON.stringify(out));
