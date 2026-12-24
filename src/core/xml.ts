/**
 * A small, safe XML reader. Browsers and Node do not share a parser, and none of them gives plain errors with line
 * numbers. This one opens nothing, expands no entity beyond the five XML names and numeric references, refuses every
 * DOCTYPE, and stops at fixed sizes.
 */

export const LIMITS = { bytes: 8_000_000, elements: 200_000, attributes: 100, depth: 32, faults: 100 };

export interface XmlNode {
  /** Name without its prefix. */
  name: string;
  /** Name as written, prefix included. */
  written: string;
  namespace: string;
  attributes: Map<string, string>;
  children: XmlNode[];
  text: string;
  line: number;
}

export interface XmlFault {
  code: 'xml' | 'doctype' | 'second-alert' | 'limit';
  message: string;
  line: number;
}

export interface XmlResult {
  /** Present whenever a first tag could be read, even if the file is broken further on. */
  root?: XmlNode;
  faults: XmlFault[];
}

const ENTITIES = new Map([
  ['lt', '<'],
  ['gt', '>'],
  ['amp', '&'],
  ['quot', '"'],
  ['apos', "'"],
]);
const NAME = /[\p{L}_][\p{L}\p{N}\p{M}_.-]*(?::[\p{L}_][\p{L}\p{N}\p{M}_.-]*)?/uy;
const DECLARATION =
  /^<\?xml\s+version\s*=\s*("1\.\d+"|'1\.\d+')(\s+encoding\s*=\s*("[A-Za-z][\w.-]*"|'[A-Za-z][\w.-]*'))?(\s+standalone\s*=\s*("(yes|no)"|'(yes|no)'))?\s*\?>/;
const DECLARED_ENCODING = /^\s*(?:\u00ef\u00bb\u00bf)?\s*<\?xml[^>]*encoding\s*=\s*["']([\w.-]+)["']/;

export interface Decoded {
  text: string;
  encoding: string;
  /** The bytes do not fit the encoding the file names. The text is then a readable guess. */
  badBytes: boolean;
}

export function decode(input: Uint8Array | string): Decoded {
  if (typeof input === 'string')
    return { text: input.replace(/^\ufeff/, ''), encoding: 'text', badBytes: false };
  const [a, b] = [input[0], input[1]];
  let encoding = '';
  if ((a === 0xff && b === 0xfe) || (a === 0x3c && b === 0)) encoding = 'utf-16le';
  else if ((a === 0xfe && b === 0xff) || (a === 0 && b === 0x3c)) encoding = 'utf-16be';
  let mislabelled = false;
  if (!encoding) {
    const head = String.fromCharCode(...input.subarray(0, 200));
    encoding = DECLARED_ENCODING.exec(head)?.[1]?.toLowerCase() ?? 'utf-8';
    // The first tag was readable byte by byte, so a file that calls itself UTF-16 here is not.
    if (/^(?:utf-?16|ucs-?2)/.test(encoding)) {
      encoding = 'utf-8';
      mislabelled = true;
    }
  }
  try {
    const text = new TextDecoder(encoding, { fatal: true }).decode(input).replace(/^\ufeff/, '');
    return { text, encoding, badBytes: mislabelled };
  } catch {
    return { text: new TextDecoder('windows-1252').decode(input), encoding: 'windows-1252', badBytes: true };
  }
}

/** XML 1.0 section 2.11: every kind of line end reads as one line feed. */
export const normaliseLines = (text: string): string => text.replace(/\r\n?/g, '\n');

const isXmlCharacter = (c: number): boolean =>
  c === 9 ||
  c === 10 ||
  c === 13 ||
  (c >= 0x20 && c < 0xd800) ||
  (c > 0xdfff && c < 0xfffe) ||
  (c >= 0x10000 && c <= 0x10ffff);

class Reader {
  readonly faults: XmlFault[] = [];
  root?: XmlNode;
  private readonly lineStarts: number[] = [0];
  private readonly open: { node: XmlNode; scope: Map<string, string> }[] = [];
  private elements = 0;
  private at = 0;

  constructor(private readonly source: string) {
    for (let k = source.indexOf('\n'); k >= 0; k = source.indexOf('\n', k + 1)) this.lineStarts.push(k + 1);
  }

  private line(at: number): number {
    let low = 0;
    let high = this.lineStarts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if ((this.lineStarts[middle] as number) <= at) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  }

  private fault(message: string, at: number, code: XmlFault['code'] = 'xml'): false {
    if (this.faults.length < LIMITS.faults) this.faults.push({ code, message, line: this.line(at) });
    return false;
  }

  /** Replaces the references XML allows and reports the others. */
  private unescape(raw: string, at: number): string {
    if (!raw.includes('&')) return raw;
    return raw.replace(
      /&(#x[0-9a-f]+|#\d+|[\w.-]+)?(;?)/gi,
      (whole, name: string, end: string, k: number) => {
        if (!name || !end) {
          this.fault('An "&" must be written as "&amp;" in XML.', at + k);
          return whole;
        }
        if (name.startsWith('#')) {
          const c = /^#x/i.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
          if (isXmlCharacter(c)) return String.fromCodePoint(c);
          this.fault(`"${whole.slice(0, 20)}" is not a character XML allows.`, at + k);
          return '';
        }
        const known = ENTITIES.get(name);
        if (known === undefined)
          this.fault(`"${whole.slice(0, 40)}" is not defined in XML. Write the character itself.`, at + k);
        return known ?? whole;
      },
    );
  }

  read(): XmlResult {
    this.checkStart();
    const { source } = this;
    while (this.at < source.length) {
      const next = source.indexOf('<', this.at);
      const stop = next < 0 ? source.length : next;
      if (stop > this.at) this.readText(this.at, stop);
      if (next < 0) break;
      this.at = next;
      if (!this.readMarkup()) break;
    }
    const unclosed = this.open.at(-1);
    if (!this.faults.length && unclosed)
      this.fault(`<${unclosed.node.written}> is never closed. The file may be cut off.`, source.length);
    if (!this.root && !this.faults.length) this.fault('There is no XML here.', 0);
    return { root: this.root, faults: this.faults };
  }

  private checkStart(): void {
    const { source } = this;
    // biome-ignore lint/suspicious/noControlCharactersInRegex: finding them is the point.
    const control = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.exec(source);
    if (control) this.fault('There is a control character that XML does not allow.', control.index);
    if (/^\s+<\?xml\s/.test(source)) this.fault('There is blank space before "<?xml".', 0);
    else if (/^<\?xml\s/.test(source) && !DECLARATION.test(source))
      this.fault('The first line, "<?xml ...?>", is not written correctly.', 0);
  }

  private readText(from: number, to: number): void {
    const raw = this.source.slice(from, to);
    const top = this.open.at(-1)?.node;
    if (top) {
      if (raw.includes(']]>')) this.fault('"]]>" is not allowed in text.', from);
      top.text += this.unescape(raw, from);
    } else if (raw.trim()) {
      this.fault(
        this.root ? 'There is text after the end of the alert.' : 'There is text before the first tag.',
        from,
      );
    }
  }

  private readComment(): boolean {
    const { source, at } = this;
    const dashes = source.indexOf('--', at + 4);
    if (dashes >= 0 && source[dashes + 2] !== '>') this.fault('A comment may not contain "--".', dashes);
    return this.skipPast('-->', 4, 'A comment is never closed.');
  }

  /** Reads one tag, comment, CDATA block or instruction. False means reading cannot go on. */
  private readMarkup(): boolean {
    const { source, at } = this;
    if (source.startsWith('<!--', at)) return this.readComment();
    if (source.startsWith('<![CDATA[', at)) {
      const end = source.indexOf(']]>', at);
      if (end < 0) return this.fault('A CDATA block is never closed.', at);
      const top = this.open.at(-1)?.node;
      if (top) top.text += source.slice(at + 9, end);
      else this.fault('There is a CDATA block outside the alert.', at);
      this.at = end + 3;
      return true;
    }
    if (source.startsWith('<?', at)) return this.readInstruction();
    if (source.startsWith('<!', at)) {
      this.root = undefined;
      return this.fault(
        'This file contains a DOCTYPE. CAP does not use one, and it can hide unsafe content, so it was not read.',
        at,
        'doctype',
      );
    }
    return source[at + 1] === '/' ? this.readClosingTag() : this.readOpeningTag();
  }

  private skipPast(end: string, offset: number, message: string): boolean {
    const found = this.source.indexOf(end, this.at + offset);
    if (found < 0) return this.fault(message, this.at);
    this.at = found + end.length;
    return true;
  }

  private readInstruction(): boolean {
    const { source, at } = this;
    NAME.lastIndex = at + 2;
    const name = NAME.exec(source);
    const after = name ? source.slice(NAME.lastIndex, NAME.lastIndex + 2) : '';
    if (
      source.indexOf('?>', at) >= 0 &&
      (!/^(\s|\?>)/.test(after) || (/^xml$/i.test(name?.[0] ?? '') && at > 0))
    )
      this.fault('A processing instruction is not written correctly.', at);
    return this.skipPast('?>', 0, 'A processing instruction is never closed.');
  }

  private readClosingTag(): boolean {
    const { source, at } = this;
    const end = source.indexOf('>', at);
    if (end < 0) return this.fault('A closing tag is cut off.', at);
    const name = source.slice(at + 2, end).trimEnd();
    const top = this.open.pop();
    if (top?.node.written !== name)
      return this.fault(
        top
          ? `</${name.slice(0, 40)}> does not match <${top.node.written}>.`
          : `</${name.slice(0, 40)}> closes nothing.`,
        at,
      );
    this.at = end + 1;
    return true;
  }

  private readOpeningTag(): boolean {
    const { source, at } = this;
    NAME.lastIndex = at + 1;
    const written = NAME.exec(source)?.[0];
    if (!written) return this.fault('A "<" must be written as "&lt;" in text.', at);
    const attributes = new Map<string, string>();
    const end = this.readAttributes(NAME.lastIndex, attributes);
    if (!end) return this.fault(`The tag <${written.slice(0, 40)}> is not written correctly.`, at);
    if (attributes.size > LIMITS.attributes)
      return this.fault('A tag has too many attributes to read safely.', at, 'limit');

    // A new map only when a prefix is declared: copying it for every element would let a small file cost a lot of work.
    let scope = this.open.at(-1)?.scope ?? new Map([['xml', 'http://www.w3.org/XML/1998/namespace']]);
    const declared = [...attributes].filter(([k]) => k === 'xmlns' || k.startsWith('xmlns:'));
    if (declared.length) {
      scope = new Map(scope);
      for (const [k, v] of declared) scope.set(k.slice(6), v);
    }
    const colon = written.indexOf(':');
    const prefix = colon < 0 ? '' : written.slice(0, colon);
    if (prefix && !scope.has(prefix))
      this.fault(`The prefix "${prefix.slice(0, 40)}:" is never declared.`, at);
    const node: XmlNode = {
      name: written.slice(colon + 1),
      written,
      namespace: scope.get(prefix) ?? '',
      attributes,
      children: [],
      text: '',
      line: this.line(at),
    };
    if (++this.elements > LIMITS.elements)
      return this.fault('This file has too many elements to read safely.', at, 'limit');
    const parent = this.open.at(-1)?.node;
    if (parent) parent.children.push(node);
    else if (this.root)
      return this.fault(
        'There is a second alert after the first one. Only the first was read.',
        at,
        'second-alert',
      );
    else this.root = node;
    if (!end.selfClosing) {
      this.open.push({ node, scope });
      if (this.open.length > LIMITS.depth)
        return this.fault('This file is nested too deeply to read safely.', at, 'limit');
    }
    this.at = end.at;
    return true;
  }

  /** Reads attributes up to the end of the tag. Undefined when the tag is malformed. */
  private readAttributes(
    start: number,
    into: Map<string, string>,
  ): { at: number; selfClosing: boolean } | undefined {
    const { source } = this;
    const skipSpace = (p: number): number => {
      let q = p;
      while (q < source.length && /\s/.test(source[q] as string)) q++;
      return q;
    };
    let at = start;
    while (at < source.length) {
      const before = at;
      at = skipSpace(at);
      if (source[at] === '>') return { at: at + 1, selfClosing: false };
      if (source.startsWith('/>', at)) return { at: at + 2, selfClosing: true };
      NAME.lastIndex = at;
      const name = at > before ? NAME.exec(source)?.[0] : undefined;
      if (!name) return undefined;
      at = skipSpace(NAME.lastIndex);
      if (source[at] !== '=') return undefined;
      at = skipSpace(at + 1);
      const quote = source[at];
      if (quote !== '"' && quote !== "'") return undefined;
      const end = source.indexOf(quote, at + 1);
      if (end < 0) return undefined;
      const value = source.slice(at + 1, end);
      if (value.includes('<')) this.fault('"<" is not allowed inside an attribute.', at);
      if (into.has(name)) this.fault(`The attribute ${name.slice(0, 40)} is repeated.`, at);
      into.set(name, this.unescape(value, at + 1));
      at = end + 1;
    }
    return undefined;
  }
}

export function parseXml(source: string): XmlResult {
  return new Reader(normaliseLines(source)).read();
}

/** Writes text so that `parseXml` gives the same text back. Characters XML cannot hold become U+FFFD. */
export function escapeXml(text: string): string {
  return (
    text
      // biome-ignore lint/suspicious/noControlCharactersInRegex: these are the characters XML forbids.
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|\p{Surrogate}/gu, '\ufffd')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/\r/g, '&#13;')
  );
}
