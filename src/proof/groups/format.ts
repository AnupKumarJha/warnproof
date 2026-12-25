import schema from '../../../data/oracle/schema.json';
import { readAlert } from '../../core/index.ts';
import { millis } from '../../core/time.ts';
import type { Check, Group } from '../harness.ts';
import { australia, CAP, file, GOOGLE, GOOGLE_FILES, isValid, WMO } from '../material.ts';

const valid = (
  id: string,
  claim: string,
  name: string,
  source: Check['source'],
  expected = 'valid',
): Check => ({
  id,
  claim,
  source,
  expected,
  run: () => (isValid(file(name)) ? 'valid' : 'not valid'),
});
/** The schema passes these, so only the words of the standard refuse them. */
const broken = (id: string, claim: string, where: string, change: (xml: string) => string): Check => ({
  id,
  claim,
  source: CAP(where),
  expected: 'schema yes, rules no',
  run: () => {
    const { schemaValid, validCap } = readAlert(australia(change));
    return `schema ${schemaValid ? 'yes' : 'no'}, rules ${validCap ? 'yes' : 'no'}`;
  },
});
const withLanguage = (tag: string): string =>
  australia((x) => x.replace(/(<(?:\w+:)?language>)[^<]*/, `$1${tag}`));
const GOOD = 'en EN fr-CA en-scouse i-klingon x-pig-latin de-1901 sgn-CH-de zh-cmn-Hans zh-Hans-HK'.split(
  ' ',
);
const BAD = ['12345', 'toolonglang', 'en_US', '??'];

export const format: Group = {
  id: 'format',
  title: 'It reads the format the way the standard does',
  about:
    'An alert that breaks the format is dropped by the systems it passes through. These are the example alerts of the standard itself, and the test files of two organisations that publish checkers.',
  checks: [
    valid(
      'fmt-a1',
      'The standard’s homeland security example is valid.',
      'oasis/a1-homeland-security.cap',
      CAP('Appendix A.1, "Homeland Security Advisory System Alert"'),
    ),
    valid(
      'fmt-a2',
      'The standard’s thunderstorm example is valid.',
      'oasis/a2-severe-thunderstorm.cap',
      CAP('Appendix A.2, "Severe Thunderstorm Warning"'),
    ),
    valid(
      'fmt-a3',
      'The standard’s earthquake example is valid.',
      'oasis/a3-earthquake.cap',
      CAP('Appendix A.3, "Earthquake Report (Update Message)"'),
    ),
    valid(
      'fmt-a4',
      'The standard’s missing child example, in two languages, is valid.',
      'oasis/a4-amber.cap',
      CAP('Appendix A.4, "AMBER Alert (Multilingual Message)"'),
    ),
    valid(
      'fmt-wmo-sc',
      'The weather organisation’s first valid test alert is accepted.',
      'wmo/sc-valid.xml',
      WMO('sc/valid.xml'),
    ),
    valid('fmt-wmo-tg', 'Its second valid test alert is accepted.', 'wmo/tg-valid.xml', WMO('tg/valid.xml')),
    valid(
      'fmt-wmo-sc-bad',
      'Its first broken test alert is refused.',
      'wmo/sc-invalid_schema.xml',
      WMO('sc/invalid_schema.xml'),
      'not valid',
    ),
    valid(
      'fmt-wmo-tg-bad',
      'Its second broken test alert is refused.',
      'wmo/tg-invalid_schema.xml',
      WMO('tg/invalid_schema.xml'),
      'not valid',
    ),
    {
      id: 'fmt-utc-z',
      claim: 'A time that ends in Z is refused, because the standard wants an offset such as -00:00.',
      source: CAP('Section 3.2.1, sent: "Alphabetic timezone designators such as ‘Z’ MUST NOT be used."'),
      expected: 'not valid',
      run: () =>
        isValid(australia((x) => x.replace(/(<cap:sent>)[^<]*/, '$12002-05-30T14:30:10Z')))
          ? 'valid'
          : 'not valid',
    },
    {
      id: 'fmt-utc-equal',
      claim: '09:30:10-05:00 and 14:30:10-00:00 are the same moment.',
      source: CAP('Section 3.3.2, "2002-05-30T09:30:10-05:00" and "2002-05-30T14:30:10-00:00"'),
      expected: 0,
      unit: 'seconds apart',
      run: () => (millis('2002-05-30T09:30:10-05:00') - millis('2002-05-30T14:30:10-00:00')) / 1000,
    },
    broken(
      'fmt-rule-id',
      'An identifier with a space in it breaks the standard, though the schema allows it.',
      'Section 3.2.1, identifier: "MUST NOT include spaces, commas or restricted characters"',
      (x) => x.replace(/(<cap:identifier>)/, '$1a b'),
    ),
    broken(
      'fmt-rule-sender',
      'So does a sender with a comma.',
      'Section 3.2.1, sender: "MUST NOT include spaces, commas or restricted characters"',
      (x) => x.replace(/(<cap:sender>)/, '$1a,b'),
    ),
    broken(
      'fmt-rule-utc',
      'So does +00:00 for UTC.',
      'Section 3.2.1, sent: "The timezone for UTC MUST be represented as ‘-00:00’."',
      (x) => x.replace(/(<cap:sent>)[^<]*/, '$12002-05-30T14:30:10+00:00'),
    ),
    broken(
      'fmt-rule-circle',
      'So does a circle without a radius.',
      'Section 3.2.4, circle: "followed by a space character and a radius value in kilometers"',
      (x) => x.replace(/(<\/cap:areaDesc>)/, '$1<cap:circle>32.9,-115.5</cap:circle>'),
    ),
    broken(
      'fmt-rule-private',
      'So does a private alert that names no address.',
      'Section 3.2.1, addresses: "Required when <scope> is ‘Private’"',
      (x) => x.replace(/(<cap:scope>)[^<]*/, '$1Private'),
    ),
    {
      id: 'fmt-entity',
      claim: 'A file that tries to pull in other files is refused, not opened.',
      source: GOOGLE_FILES('testdata/xee.cap'),
      expected: 'refused',
      run: () => {
        const { alert, faults } = readAlert(file('google/xee.cap'));
        return !alert && faults.length > 0 ? 'refused' : 'read';
      },
    },
    {
      id: 'fmt-lang-good',
      claim: 'Ten well-formed language labels are accepted.',
      source: GOOGLE('CapValidatorTest.java, testInfoParseErrors'),
      expected: GOOD.length,
      run: () => GOOD.filter((tag) => isValid(withLanguage(tag))).length,
    },
    {
      id: 'fmt-lang-bad',
      claim: 'Four badly formed ones are refused.',
      source: GOOGLE('CapValidatorTest.java, testInfoParseErrors'),
      expected: BAD.length,
      run: () => BAD.filter((tag) => !isValid(withLanguage(tag))).length,
    },
    {
      id: 'fmt-old',
      claim: 'An alert in version 1.1 of the format is named as an older one.',
      source: GOOGLE_FILES('testdata/weather.cap, "urn:oasis:names:tc:emergency:cap:1.1" in its first tag'),
      expected: 'older-version',
      run: () => readAlert(file('google/weather.cap')).faults[0]?.code ?? 'none',
    },
    {
      id: 'fmt-oracle',
      claim: 'On 22 public files the answer is the same as that of libxml2 with the official schema.',
      source: {
        title: 'libxml2 2.14.6 with CAP-v1.2.xsd',
        where: 'data/oracle/schema.json, made with research/compare_with_libxml2.py',
        url: 'https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2.xsd',
      },
      expected: 22,
      run: () => Object.entries(schema.valid).filter(([name, ok]) => isValid(file(name)) === ok).length,
    },
  ],
};
