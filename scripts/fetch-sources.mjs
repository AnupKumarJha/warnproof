// Downloads the published documents this project was checked against, for anyone who wants to repeat the work.
//   node scripts/fetch-sources.mjs [name ...]
// Files go to data/private/, which git ignores: some of them may be read by everyone but not passed on.
// Every file is compared with the SHA-256 of the copy we used on 24 and 25 December 2026.
// Then `node scripts/check-citations.mjs` looks up every passage the proof page and the rules page name.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ETSI = 'https://www.etsi.org/deliver/etsi_ts/123000_123099';
const GOOGLE =
  'https://raw.githubusercontent.com/google/cap-library/67dcf20373834725b15c5325a73f615d92a708fa/java/test/com/google/publicalerts/cap';
const SOURCES = [
  {
    name: 'ts_123038v180000p.pdf',
    about: 'ETSI TS 123 038 V18.0.0, alphabets of text messages and the national tables',
    url: `${ETSI}/123038/18.00.00_60/ts_123038v180000p.pdf`,
    sha256: 'c0eacd73a76acc1b37f757d013a75117dd11b70bc5d1ce997d1412bc244fd047',
  },
  {
    name: 'ts_123040v180000p.pdf',
    about: 'ETSI TS 123 040 V18.0.0, messages in several parts',
    url: `${ETSI}/123040/18.00.00_60/ts_123040v180000p.pdf`,
    sha256: '3d624f5fa179e40cdfa96c0b9124f7115bb6b28310574168a3d0a953287e96fe',
  },
  {
    name: 'ts_123041v180800p.pdf',
    about: 'ETSI TS 123 041 V18.8.0, cell broadcast',
    url: `${ETSI}/123041/18.08.00_60/ts_123041v180800p.pdf`,
    sha256: '290e5ea1db12e9ba9a43d5ea8ea92c7f68593766efc1b8b7ae8f47fc704bf9e6',
  },
  {
    name: 'CAP-v1.2.xsd',
    about: 'OASIS, the official schema of CAP 1.2',
    url: 'https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2.xsd',
    sha256: 'b7798ef25868b068c97b268bda02d067c7d4ba9373adc5638bf37105804ee723',
  },
  {
    name: 'GsmAlphabet.java',
    about: 'Android 10, the national tables as phones carry them (Apache-2.0)',
    url: 'https://raw.githubusercontent.com/aosp-mirror/platform_frameworks_base/android-10.0.0_r1/telephony/java/com/android/internal/telephony/GsmAlphabet.java',
    sha256: 'bc77b4836df808d2949083f5247da53f68228fae85341c475a689efb17b52735',
  },
  {
    name: 'fcc-templates.docx',
    about: 'US Federal Communications Commission, alert templates in 15 languages',
    url: 'https://www.fcc.gov/sites/default/files/FillableAlertTemplates-WEA-MultilingualOrder.docx',
    sha256: '1af1d63f45152a9de76282a038880dcfacd967f7b5e2ec384fafc1463aba2caf',
  },
  {
    name: 'language-subtag-registry.txt',
    about: 'IANA, the official list of language codes (changes often; ours is dated 2026-11-30)',
    url: 'https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry',
    sha256: '8e63b8727190f7cf5749eab38213958292d08d81da84efadf252ad2186aad113',
  },
  {
    name: 'CAP-v1.2-os.html',
    about: 'OASIS, Common Alerting Protocol 1.2, the text of the standard',
    url: 'https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2-os.html',
    sha256: 'f60183dc4f4bb587bac86902e84503ba99ca5ea59a481d11c23f3394ae29a2ac',
  },
  {
    name: 'CapValidatorTest.java',
    about: 'Google cap-library, tests of the validator (Apache-2.0)',
    url: `${GOOGLE}/CapValidatorTest.java`,
    sha256: 'd489d843a9fee7f241e415847b3e51a1c710610a616ffa57cb6103e194d1b613',
  },
  {
    name: 'GoogleProfileTest.java',
    about: 'Google cap-library, tests of the Google profile (Apache-2.0)',
    url: `${GOOGLE}/profile/GoogleProfileTest.java`,
    sha256: '873f148d7e64110086281926f8aecf6e90656a1ffba8505f15989b75560dc3e0',
  },
  {
    name: 'index.test.js',
    about: 'Twilio, tests of message-segment-calculator 1.3.1 (MIT)',
    url: 'https://raw.githubusercontent.com/TwilioDevEd/message-segment-calculator/v1.3.1/tests/index.test.js',
    sha256: '7372b0dcc9b7ec8de908d9590899b00c3fd7b9aa6c531d32320a59698b3ce086',
  },
  {
    name: 'NIST.TN.1827.pdf',
    about: 'NIST Technical Note 1827, on the wording of short alerts',
    url: 'https://nvlpubs.nist.gov/nistpubs/TechnicalNotes/NIST.TN.1827.pdf',
    sha256: '06de42e669051ae4d19a3f13ae30ac8fc44048a43c5afff9a6d0de53c2979926',
  },
  {
    name: 'CAP_Alert_Elements.pdf',
    about: 'WMO, CAP Alert Elements',
    url: 'https://etrp.wmo.int/pluginfile.php/18132/mod_resource/content/1/CAP_Alert_Elements.pdf',
    sha256: 'c67ee9c5d95d4aa06fa3d9fc41c50bc44854203d8639f21df2f7f57628e5c99d',
  },
  // These three are web pages with menus that change, so there is no checksum: check-citations.mjs looks for the words.
  {
    name: 'cfr-10.420.html',
    about: 'United States, 47 CFR 10.420, the parts of a phone alert',
    url: 'https://www.law.cornell.edu/cfr/text/47/10.420',
  },
  {
    name: 'cfr-10.430.html',
    about: 'United States, 47 CFR 10.430, its length',
    url: 'https://www.law.cornell.edu/cfr/text/47/10.430',
  },
  {
    name: 'nist-sp811-b.html',
    about: 'NIST Guide to the SI, Appendix B, conversion factors',
    url: 'https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors',
  },
];

const wanted = process.argv.slice(2);
mkdirSync('data/private', { recursive: true });
let trouble = 0;
for (const s of SOURCES.filter((x) => !wanted.length || wanted.includes(x.name))) {
  const path = `data/private/${s.name}`;
  try {
    if (!existsSync(path)) {
      const answer = await fetch(s.url, { signal: AbortSignal.timeout(120_000) });
      if (!answer.ok) throw new Error(`the server answered ${answer.status}`);
      writeFileSync(path, Buffer.from(await answer.arrayBuffer()));
    }
    const sum = createHash('sha256').update(readFileSync(path)).digest('hex');
    const same = !s.sha256 || sum === s.sha256;
    console.log(
      `${!s.sha256 ? 'a live page    ' : same ? 'same as ours   ' : 'DIFFERS from ours'}  ${s.name}  ${s.about}`,
    );
    if (!same) trouble++;
  } catch (e) {
    trouble++;
    console.log(
      `not downloaded  ${s.name}  ${e instanceof Error ? e.message : e}\n                open it in a browser: ${s.url}`,
    );
  }
}
process.exit(trouble ? 1 : 0);
