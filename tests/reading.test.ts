import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import schema from '../data/oracle/schema.json';
import { type Alert, explain, fieldText, proofread, readAlert } from '../src/core/index.ts';
import { escapeXml, LIMITS, parseXml } from '../src/core/xml.ts';
import { bytesOf, cap, utf8 } from './helpers.ts';

const codes = (input: string | Uint8Array) => readAlert(input).faults.map((f) => f.code);
const headline = (input: string | Uint8Array) => readAlert(input).alert?.infos[0]?.headline;

describe('the format', () => {
  it('agrees with libxml2 and the official schema on all 22 public files', () => {
    const wrong = Object.entries(schema.valid).filter(([name, valid]) => {
      const reading = readAlert(bytesOf(name));
      return reading.schemaValid !== valid;
    });
    expect(wrong).toEqual([]);
    expect(Object.keys(schema.valid)).toHaveLength(22);
  });
  it('says what is missing, where, and on which line', () => {
    expect(readAlert(cap({ event: '' })).faults).toEqual([
      { code: 'missing', path: '/alert[1]/info[1]', line: 13, message: '<event> is missing.' },
    ]);
  });
  it('refuses a time that ends in Z and says how to write it', () => {
    const [fault] = readAlert(cap({ sent: '2026-12-24T10:00:00Z' })).faults;
    expect(fault).toMatchObject({ code: 'value', path: '/alert[1]/sent[1]', line: 5 });
    expect(fault?.message).toContain('-00:00 for UTC');
  });
});

describe('how the file is written does not matter', () => {
  const expected = headline(cap());
  const xml = cap();
  it('byte order marks and encodings', () => {
    expect(headline(utf8(`\ufeff${xml}`))).toBe(expected);
    expect(headline(`\ufeff${xml}`)).toBe(expected);
    const wide = xml.replace('UTF-8', 'UTF-16');
    const little = new Uint8Array(Buffer.from(`\ufeff${wide}`, 'utf16le'));
    expect(headline(little)).toBe(expected);
    const big = little.slice().map((_, i, all) => all[i ^ 1] as number);
    expect(headline(big)).toBe(expected);
    const latin = cap({ headline: 'Überschwemmung in Köln' }).replace('UTF-8', 'ISO-8859-1');
    expect(headline(new Uint8Array(Buffer.from(latin, 'latin1')))).toBe('Überschwemmung in Köln');
  });
  it('bytes that do not fit the declared encoding are still read, and reported', () => {
    const wrong = new Uint8Array(Buffer.from(cap({ headline: 'Überschwemmung in Köln' }), 'latin1'));
    expect(headline(wrong)).toBe('Überschwemmung in Köln');
    expect(codes(wrong)).toEqual(['bad-bytes']);
  });
  it('line ends', () => {
    const lines = cap({ headline: 'Flood in Araria\nMove now' });
    for (const end of ['\r\n', '\r'])
      expect(headline(lines.replaceAll('\n', end))).toBe('Flood in Araria\nMove now');
    expect(headline(cap({ headline: 'Flood in Araria&#13;&#10;Move now' }))).toBe(
      'Flood in Araria\nMove now',
    );
  });
  it('character data, comments, a stylesheet line and prefixes', () => {
    expect(headline(cap({ headline: '<![CDATA[Flood & "rain" <now>]]>' }))).toBe('Flood & "rain" <now>');
    expect(headline(cap({ headline: 'Flood<!-- x --> in Araria' }))).toBe('Flood in Araria');
    const styled = xml.replace(
      '<alert',
      '<?xml-stylesheet type="text/xsl" href="x.xsl"?>\n<!-- a -->\n<alert',
    );
    expect(readAlert(styled)).toMatchObject({ validCap: true });
    const prefixed = xml.replaceAll(/<(\/?)(?=[a-zA-Z])/g, '<$1c:').replace('xmlns=', 'xmlns:c=');
    expect(readAlert(prefixed)).toMatchObject({ validCap: true });
    expect(headline(prefixed)).toBe(expected);
  });
  it('two hyphens inside a comment break the file, as XML says', () => {
    const commented = (inside: string) => codes(cap().replace('<info>', `<!--${inside}--><info>`));
    expect(commented(' a - b ')).toEqual([]);
    expect(commented(' a -- b ')).toHaveLength(1);
    expect(commented(' a -')).toHaveLength(1);
  });
  it('a no-break space between tags is text, as it is for every XML reader', () => {
    expect(codes(xml.replace('</event>', '</event>\u00a0'))).toEqual(['text']);
  });
});

describe('things people paste by mistake', () => {
  const say = (input: string | Uint8Array) =>
    readAlert(input)
      .faults.map((f) => f.message)
      .join(' ');
  it('gets a sentence that says what to do instead', () => {
    expect(say('')).toContain('nothing here');
    expect(say(' \n\t ')).toContain('nothing here');
    expect(say('{"event": "Flood"}')).toContain('JSON');
    expect(say('<!DOCTYPE html><html><body><p>x</body></html>')).toContain('web page');
    expect(say('<html><body>x</body></html>')).toContain('web page');
    expect(say('<rss version="2.0"><channel/></rss>')).toContain('list of alerts');
    expect(say('<feed xmlns="http://www.w3.org/2005/Atom"/>')).toContain('list of alerts');
    expect(say('<note>x</note>')).toContain('<note>');
    expect(say(utf8('%PDF-1.7 x'))).toContain('PDF');
    expect(say(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0]))).toContain('Word');
    expect(say(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))).toContain('picture');
  });
  it('a truncated file still shows its words, with the fault first', () => {
    const whole = cap();
    const reading = readAlert(whole.slice(0, whole.indexOf('</headline>') - 5));
    expect(reading.validCap).toBe(false);
    expect(reading.alert?.infos[0]?.event).toBe('Flood');
    expect(reading.faults.length).toBeGreaterThan(0);
    expect(proofread(whole.slice(0, whole.indexOf('</instruction>'))).phones[0]?.text).toContain('Araria');
  });
  it('two alerts in one file: the first is read and the second reported', () => {
    const one = cap().replace(/^<\?xml.*\?>\n/, '');
    const reading = readAlert(one + one.replaceAll('Araria', 'Purnia'));
    expect(reading.validCap).toBe(false);
    expect(reading.alert?.infos).toHaveLength(1);
    expect(reading.alert?.infos[0]?.headline).toContain('Araria');
    expect(reading.faults[0]?.message).toMatch(/one|second|first/i);
  });
  it('an alert without a message', () => {
    const empty = cap().replace(/<info>[\s\S]*<\/info>/, '');
    const proof = proofread(empty);
    expect(proof.reading).toMatchObject({ validCap: true });
    expect(proof.reading.notices.map((n) => n.code)).toEqual(['no-message']);
    expect(proof.marks).toEqual([]);
    expect(proof.outcomes.every((o) => o.outcome === 'does not apply')).toBe(true);
  });
  it('web code and odd characters in the words are told, not hidden', () => {
    const reading = readAlert(
      cap({ headline: '&lt;script&gt;alert(1)&lt;/script&gt; Flood in Araria&amp;nbsp;now' }),
    );
    expect(reading.alert?.infos[0]?.headline).toContain('<script>');
    expect(reading.notices.map((n) => n.code)).toEqual(['web-code']);
    expect(readAlert('Flood \ud800 in Araria').notices.map((n) => n.code)).toEqual(['odd-characters']);
  });
});

describe('files made to do harm', () => {
  it('a DOCTYPE is refused, so nothing outside the file is ever opened', () => {
    const bomb = `<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol">${Array.from(
      { length: 9 },
      (_, i) => `<!ENTITY lol${i} "${`&lol${i - 1 < 0 ? '' : i - 1};`.repeat(10)}">`,
    ).join('')}]><alert>&lol8;</alert>`;
    for (const input of [bomb, bytesOf('google/xee.cap')]) {
      const reading = readAlert(input);
      expect(reading.alert).toBeUndefined();
      expect(reading.faults[0]?.message).toContain('DOCTYPE');
    }
  });
  it('size, depth and count have limits', () => {
    expect(readAlert(new Uint8Array(LIMITS.bytes + 1)).faults[0]?.message).toContain('8 MB');
    expect(readAlert('a'.repeat(LIMITS.bytes + 1)).faults[0]?.message).toContain('8 MB');
    const deep = `<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">${'<a>'.repeat(40)}${'</a>'.repeat(40)}</alert>`;
    expect(
      readAlert(deep)
        .faults.map((f) => f.message)
        .join(),
    ).toContain('deep');
    const many = `<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">${'<a/>'.repeat(LIMITS.elements + 5)}</alert>`;
    expect(
      readAlert(many)
        .faults.map((f) => f.message)
        .join(),
    ).toContain('too many');
  });
  it('faults and notices stay a list a person can read', () => {
    const many = cap({}, '<x/>'.repeat(5000));
    expect(readAlert(many).faults.length).toBeLessThanOrEqual(2 * LIMITS.faults);
  });
});

describe('whatever goes in', () => {
  const tag = fc.constantFrom('alert', 'info', 'headline', 'area', 'areaDesc', 'c:info', 'b');
  const chunk = fc.oneof(
    fc.string({ unit: 'binary', maxLength: 12 }),
    tag.map((t) => `<${t}>`),
    tag.map((t) => `</${t}>`),
    fc.constantFrom(
      '<!--',
      '-->',
      '<![CDATA[',
      ']]>',
      '<?',
      '?>',
      '&amp;',
      '&#x',
      '&#0;',
      '&lt;',
      '="',
      "'",
      '<!DOCTYPE',
    ),
    fc.constantFrom('<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">', '<a xmlns:c="x" b="1" b="2"/>'),
  );
  const soup = fc.array(chunk, { maxLength: 60 }).map((a) => a.join(''));

  it('the XML reader never throws and always ends', async () => {
    await fc.assert(
      fc.property(soup, (s) => {
        parseXml(s);
        parseXml(`<alert>${s}</alert>`);
      }),
      { numRuns: 4000 },
    );
  });
  it('text written with escapeXml comes back the same', async () => {
    await fc.assert(
      fc.property(fc.string({ unit: 'grapheme-composite', maxLength: 60 }), (s) => {
        const back = parseXml(`<a>${escapeXml(s)}</a>`);
        expect(back.faults).toEqual([]);
        expect(back.root?.text).toBe(
          // biome-ignore lint/suspicious/noControlCharactersInRegex: these are the characters XML forbids.
          s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '\ufffd'),
        );
      }),
      { numRuns: 2000 },
    );
  });

  const words = fc
    .array(
      fc.oneof(
        fc.string({ unit: 'binary', maxLength: 6 }),
        fc.constantFrom(
          ' over  in ',
          ' near .',
          'A, , B',
          '[LOCATION]',
          '[TIME]',
          '[الوقت]',
          '{{place}}',
          'XXX',
          'null',
          '____',
          'until ',
          'next 3 hours',
          'अगले तीन घंटे',
          'में , ',
          'move to higher ground. ',
          'take care ',
          'Avoid ',
          '१२,०००',
          'constructor',
          '__proto__',
          '\r\n',
          '🌊',
        ),
      ),
      { maxLength: 14 },
    )
    .map((a) => a.join(''));

  const sound = (input: string | Uint8Array, language?: string) => {
    const proof = proofread(input, { language });
    const alert = proof.reading.alert as Alert;
    for (const mark of proof.marks) {
      const text = fieldText(alert, proof.phones, mark);
      expect(mark.from).toBeGreaterThanOrEqual(0);
      expect(mark.from).toBeLessThanOrEqual(mark.to);
      expect(mark.to, `${mark.reason} in ${mark.field}`).toBeLessThanOrEqual(text.length);
      for (const l of ['en', 'hi'] as const) {
        const e = explain(mark, l);
        for (const s of [e.note, e.detail, e.why, e.repair, e.rule.text]) expect(s, mark.reason).toBeTruthy();
      }
    }
    // Every check answers for every block, once.
    expect(proof.outcomes).toHaveLength(alert ? 14 * Math.max(1, alert.infos.length) : 0);
    for (const o of proof.outcomes)
      if (o.outcome === 'marked' && o.check !== 'LANG-2')
        expect(proof.marks.some((m) => m.check === o.check && m.info === o.info)).toBe(true);
    return proof;
  };
  it('any text gives marks that lie inside the text and can be explained', async () => {
    await fc.assert(
      fc.property(
        words,
        fc.constantFrom(undefined, 'en', 'hi', 'pa', 'constructor', ''),
        (s, l) => void sound(s, l),
      ),
      { numRuns: 4000 },
    );
  });
  it('any CAP file does too', async () => {
    const field = words.map(escapeXml);
    await fc.assert(
      fc.property(
        fc.record({
          headline: field,
          description: field,
          instruction: field,
          areaDesc: field,
          event: field,
          senderName: field,
          expires: fc.constantFrom('', 'soon', '2026-12-24T16:00:00+05:30', '2020-01-01T00:00:00-00:00'),
          language: fc.constantFrom('', 'en', 'hi', 'PN', 'pa', 'ar', 'en_US', 'constructor'),
          msgType: fc.constantFrom('Alert', 'Cancel', 'Ack', 'x'),
        }),
        field,
        fc.constantFrom('hi', 'fr', 'en'),
        (fields, other, language) => {
          const second = `<info><language>${language}</language><category>Met</category><event>x</event><urgency>Past</urgency><severity>Minor</severity><certainty>Likely</certainty><headline>${other}</headline></info>`;
          sound(cap(fields, second));
        },
      ),
      { numRuns: 3000 },
    );
  });
  it('any bytes do too', async () => {
    await fc.assert(
      fc.property(fc.uint8Array({ maxLength: 400 }), fc.boolean(), (bytes, inside) => {
        sound(bytes);
        if (inside)
          sound(
            new Uint8Array([
              ...utf8('<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2"><info><headline>'),
              ...bytes,
            ]),
          );
      }),
      { numRuns: 3000 },
    );
    const big = new Uint8Array(100_000).map((_, i) => (i * 7919) % 251);
    sound(big);
  });
  it('Object names are never mistaken for data', () => {
    for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty'])
      sound(cap({ language: name, event: name, headline: `${name} ${name}`, areaDesc: name }));
  });
});
