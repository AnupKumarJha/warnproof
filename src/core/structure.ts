/**
 * The shape of a CAP 1.2 file, written from the data dictionary (OASIS CAP 1.2 section 3.2) and checked against the
 * schema in section 3.4. The schema file itself is not bundled.
 */
import { circleFault, polygonFault } from './place.ts';
import type { FileFault } from './types.ts';
import { LIMITS, type XmlNode } from './xml.ts';

export const CAP12 = 'urn:oasis:names:tc:emergency:cap:1.2';
const SIGNATURE = 'http://www.w3.org/2000/09/xmldsig#';

export type SimpleKind = 'string' | 'date' | 'language' | 'integer' | 'decimal' | 'uri';
interface Rule {
  name: string;
  required: boolean;
  repeatable: boolean;
  /** A simple kind, a list of allowed codes, or the rules of the fields inside. */
  kind: SimpleKind | { codes: readonly string[] } | { fields: readonly Rule[] };
}

const one = (name: string, kind: Rule['kind'] = 'string'): Rule => ({
  name,
  kind,
  required: false,
  repeatable: false,
});
const must = (name: string, kind: Rule['kind'] = 'string'): Rule => ({ ...one(name, kind), required: true });
const many = (name: string, kind: Rule['kind'] = 'string'): Rule => ({
  ...one(name, kind),
  repeatable: true,
});

export const CODES = {
  status: ['Actual', 'Exercise', 'System', 'Test', 'Draft'],
  msgType: ['Alert', 'Update', 'Cancel', 'Ack', 'Error'],
  scope: ['Public', 'Restricted', 'Private'],
  category: [
    'Geo',
    'Met',
    'Safety',
    'Security',
    'Rescue',
    'Fire',
    'Health',
    'Env',
    'Transport',
    'Infra',
    'CBRNE',
    'Other',
  ],
  responseType: [
    'Shelter',
    'Evacuate',
    'Prepare',
    'Execute',
    'Avoid',
    'Monitor',
    'Assess',
    'AllClear',
    'None',
  ],
  urgency: ['Immediate', 'Expected', 'Future', 'Past', 'Unknown'],
  severity: ['Extreme', 'Severe', 'Moderate', 'Minor', 'Unknown'],
  certainty: ['Observed', 'Likely', 'Possible', 'Unlikely', 'Unknown'],
} as const;

const PAIR = { fields: [must('valueName'), must('value')] };
const RESOURCE = {
  fields: [
    must('resourceDesc'),
    must('mimeType'),
    one('size', 'integer'),
    one('uri', 'uri'),
    one('derefUri'),
    one('digest'),
  ],
};
const AREA = {
  fields: [
    must('areaDesc'),
    many('polygon'),
    many('circle'),
    many('geocode', PAIR),
    one('altitude', 'decimal'),
    one('ceiling', 'decimal'),
  ],
};
const INFO = {
  fields: [
    one('language', 'language'),
    { ...must('category', { codes: CODES.category }), repeatable: true },
    must('event'),
    many('responseType', { codes: CODES.responseType }),
    must('urgency', { codes: CODES.urgency }),
    must('severity', { codes: CODES.severity }),
    must('certainty', { codes: CODES.certainty }),
    one('audience'),
    many('eventCode', PAIR),
    one('effective', 'date'),
    one('onset', 'date'),
    one('expires', 'date'),
    one('senderName'),
    one('headline'),
    one('description'),
    one('instruction'),
    one('web', 'uri'),
    one('contact'),
    many('parameter', PAIR),
    many('resource', RESOURCE),
    many('area', AREA),
  ],
};
const ALERT: readonly Rule[] = [
  must('identifier'),
  must('sender'),
  must('sent', 'date'),
  must('status', { codes: CODES.status }),
  must('msgType', { codes: CODES.msgType }),
  one('source'),
  must('scope', { codes: CODES.scope }),
  one('restriction'),
  one('addresses'),
  many('code'),
  one('note'),
  one('references'),
  one('incidents'),
  many('info', INFO),
];

/** True for the one date form CAP allows: 2026-12-24T18:00:00+05:30, no "Z", no fractions, offsets up to 14:00. */
export function validDate(value: string): boolean {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)[-+](\d\d):(\d\d)$/.exec(value);
  if (!m) return false;
  const [year, month, day, hour, minute, second, offsetHour, offsetMinute] = m.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  if (year === 0 || month < 1 || month > 12 || day < 1) return false;
  // Date.UTC reads years below 100 as 19xx. Adding 400 keeps the leap years in place.
  if (day > new Date(Date.UTC(year < 100 ? year + 400 : year, month, 0)).getUTCDate()) return false;
  const endOfDay = hour === 24 && minute === 0 && second === 0;
  if (!(hour < 24 || endOfDay) || minute > 59 || second > 59 || offsetMinute > 59) return false;
  return offsetHour < 14 || (offsetHour === 14 && offsetMinute === 0);
}

/** XML blank space only. JavaScript's trim() would also remove no-break spaces, which XML counts as text. */
const collapse = (s: string): string => s.replace(/[\t\n\r ]+/g, ' ').replace(/^ | $/g, '');
const hasText = (s: string): boolean => /[^\t\n\r ]/.test(s);

function problemWith(kind: SimpleKind, raw: string): string | undefined {
  const v = collapse(raw);
  switch (kind) {
    case 'string':
      return undefined;
    case 'date':
      if (validDate(v)) return undefined;
      return v.endsWith('Z')
        ? 'must not end in "Z". Write the offset, for example +05:30, or -00:00 for UTC'
        : 'must look like 2026-12-24T18:00:00+05:30';
    case 'language':
      return raw === '' || /^[A-Za-z]{1,8}(-[A-Za-z0-9]{1,8})*$/.test(v)
        ? undefined
        : 'is not a language code such as hi or en-US';
    case 'integer':
      return /^[-+]?\d+$/.test(v) ? undefined : 'must be a whole number';
    case 'decimal':
      return /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(v) ? undefined : 'must be a number';
    case 'uri': {
      const badCharacter = /[{}|\\^`]|%(?![0-9a-f]{2})/i.test(v);
      const badScheme = /^(?![a-z][a-z0-9+.-]*:)[^/?#]*:/i.test(v);
      const hashes = v.match(/#/g)?.length ?? 0;
      return badCharacter || badScheme || hashes > 1 ? 'is not a web address' : undefined;
    }
  }
}

/** Would CAP accept this value in a field of this kind? */
export const accepts = (kind: SimpleKind, value: string): boolean => problemWith(kind, value) === undefined;

const isDeclaration = (name: string): boolean =>
  name === 'xmlns' || name.startsWith('xmlns:') || name.startsWith('xsi:');

class StructureCheck {
  readonly faults: FileFault[] = [];

  private add(code: string, path: string, line: number, message: string): void {
    if (this.faults.length < LIMITS.faults) this.faults.push({ code, path, line, message });
  }

  private checkAttributes(node: XmlNode, path: string): void {
    for (const name of node.attributes.keys())
      if (!isDeclaration(name))
        this.add(
          'attribute',
          path,
          node.line,
          `<${node.name}> has an attribute "${name}" that CAP does not define.`,
        );
  }

  walk(node: XmlNode, rules: readonly Rule[], path: string, maySign: boolean): void {
    if (hasText(node.text))
      this.add('text', path, node.line, `<${node.name}> holds loose text outside its fields.`);
    this.checkAttributes(node, path);
    const count = new Map<string, number>();
    const reported = new Set<string>();
    const missing = (rule: Rule, line: number): void => {
      if (!rule.required || count.get(rule.name) || reported.has(rule.name)) return;
      reported.add(rule.name);
      this.add('missing', path, line, `<${rule.name}> is missing.`);
    };
    // CAP fixes the order of its fields, so `reached` only moves forward.
    let reached = 0;
    for (const child of node.children) {
      if (maySign && child.namespace === SIGNATURE) {
        for (const rule of rules.slice(reached)) missing(rule, child.line);
        reached = rules.length;
        continue;
      }
      const position = rules.findIndex((r) => r.name === child.name);
      const n = (count.get(child.name) ?? 0) + 1;
      const childPath = `${path}/${child.name}[${n}]`;
      const rule = rules[position];
      if (!rule || child.namespace !== CAP12) {
        const why = rule ? ' in this namespace' : '';
        this.add('unknown', childPath, child.line, `<${child.name}> is not part of CAP 1.2${why}.`);
        continue;
      }
      count.set(child.name, n);
      if (position < reached) {
        const before = rules[Math.min(reached, rules.length - 1)] as Rule;
        this.add(
          'order',
          childPath,
          child.line,
          `<${child.name}> is in the wrong place. CAP needs it before <${before.name}>.`,
        );
      } else {
        // A field that turns up later is out of order, not missing. It is reported once, when it is met.
        for (const skipped of rules.slice(reached, position))
          if (!node.children.some((c) => c.name === skipped.name)) missing(skipped, child.line);
        reached = position;
      }
      if (n > 1 && !rule.repeatable)
        this.add('repeated', childPath, child.line, `<${child.name}> may appear only once here.`);
      this.checkValue(child, rule, childPath);
    }
    for (const rule of rules.slice(reached)) missing(rule, node.line);
  }

  private checkValue(node: XmlNode, rule: Rule, path: string): void {
    const { kind } = rule;
    if (typeof kind === 'object' && 'fields' in kind) {
      this.walk(node, kind.fields, path, false);
      return;
    }
    if (node.children.length)
      this.add('markup', path, node.line, `<${node.name}> must hold plain text, not other tags.`);
    const problem =
      typeof kind === 'string'
        ? problemWith(kind, node.text)
        : kind.codes.includes(node.text)
          ? undefined
          : `must be one of ${kind.codes.join(', ')}`;
    if (problem)
      this.add(
        'value',
        path,
        node.line,
        `<${node.name}> ${problem}. It says "${collapse(node.text).slice(0, 60)}".`,
      );
    this.checkAttributes(node, path);
  }
}

export const isOlderCap = (namespace: string): boolean =>
  /^(?:urn:oasis:names:tc:emergency:cap:1\.[01]|http:\/\/www\.incident\.com\/cap\/1\.0)$/.test(namespace);

export function checkStructure(root: XmlNode): FileFault[] {
  if (root.name !== 'alert' || root.namespace !== CAP12) {
    const message = isOlderCap(root.namespace)
      ? 'This is an older CAP version. Warnproof checks 1.2.'
      : 'This alert does not say it is CAP 1.2. Its first tag needs xmlns="urn:oasis:names:tc:emergency:cap:1.2".';
    const code = isOlderCap(root.namespace) ? 'older-version' : 'namespace';
    return [{ code, path: `/${root.name}`, line: root.line, message }];
  }
  const check = new StructureCheck();
  check.walk(root, ALERT, '/alert[1]', true);
  return check.faults;
}

const SHAPE_RULE = {
  'shape.pair': 'must be a list of points, each written as latitude,longitude',
  'shape.points': 'needs at least 4 points',
  'shape.open': 'must end at the point where it starts',
  'shape.earth': 'has a point that is not on Earth. Latitude comes first',
  'shape.same': 'has fewer than 3 different points, so it encloses nothing',
  'circle.form': 'must be latitude,longitude, a space and a radius in kilometres',
  'circle.earth': 'has a centre that is not on Earth. Latitude comes first',
};

/**
 * Section 4.2 of the standard asks for more than the schema: a message must also keep the mandatory rules of the data
 * dictionary. These are the ones a program can read off the file. Each is reported with the code "rule".
 */
export function checkRules(root: XmlNode): FileFault[] {
  const faults: FileFault[] = [];
  const text = (node: XmlNode, name: string) =>
    collapse(node.children.find((c) => c.name === name)?.text ?? '');
  const visit = (node: XmlNode, path: string): void => {
    const count = new Map<string, number>();
    const say = (message: string) => {
      if (faults.length < LIMITS.faults) faults.push({ code: 'rule', path, line: node.line, message });
    };
    const value = collapse(node.text);
    const shown = `It says "${value.slice(0, 60)}".`;
    if ((node.name === 'identifier' || node.name === 'sender') && /[\s,<&]/.test(value))
      say(`<${node.name}> must not hold spaces, commas, < or &. ${shown}`);
    if (/^(?:sent|effective|onset|expires)$/.test(node.name) && value.endsWith('+00:00'))
      say(`<${node.name}> must write UTC as -00:00, not +00:00. ${shown}`);
    const shape =
      node.name === 'polygon' ? polygonFault(value) : node.name === 'circle' ? circleFault(value) : undefined;
    if (shape) say(`<${node.name}> ${SHAPE_RULE[shape.reason]}. ${shown}`);
    if (node === root && text(node, 'scope') === 'Private' && !text(node, 'addresses'))
      say('<addresses> is missing. CAP requires it when <scope> is Private.');
    for (const child of node.children) {
      if (child.namespace !== CAP12) continue;
      const n = (count.get(child.name) ?? 0) + 1;
      count.set(child.name, n);
      visit(child, `${path}/${child.name}[${n}]`);
    }
  };
  if (root.namespace === CAP12) visit(root, '/alert[1]');
  return faults;
}

export const isSigned = (root: XmlNode): boolean => root.children.some((c) => c.namespace === SIGNATURE);
