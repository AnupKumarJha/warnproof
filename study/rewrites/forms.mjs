// Makes the forms for the blind readers and puts their answers together, by the rule in RULE.md.
//   node study/rewrites/forms.mjs first    reading/forms: for each alert and request one form with all its replies, and 20 control forms
//   node study/rewrites/forms.mjs third    reading/forms/third-*: the questions on which the two readers differ
//   node study/rewrites/forms.mjs settle   after fingerprints.mjs answers: readings.csv, findings.json and controls.json
// No form says which model wrote what; the key is in reading/key.json. The readers get a form and nothing else (read.mjs).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dice, folder, MODELS, SEED, shuffle } from './call.mjs';
import { fingerprintsHold } from './fingerprints.mjs';

const LETTERS = 'ABCDEF';
const CONTROL_ALERTS = 10; // for each request
const PLANTED = 3; // of the replies in a control form
const at = (...p) => join(folder, ...p);
const text = (...p) => readFileSync(at(...p), 'utf8');
const json = (...p) => JSON.parse(text(...p));
const save = (p, x) => writeFileSync(at(p), typeof x === 'string' ? x : `${JSON.stringify(x, null, 2)}\n`);

/** The official text as the models got it: the request without its first line. */
export const official = (request, n) =>
  text('prompts', request, `${n}.txt`).split('\n').slice(2).join('\n').trim();
export const replyAt = (request, model, n) => at('replies', request, model, `${n}.reply.txt`);

const issued = (sent) =>
  new Date(`${sent.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
const box = (title, body) => `${title}\n<<<\n${body.trim()}\n>>>\n`;
const head = (request, alert) =>
  box(`THE OFFICIAL ALERT, issued on ${issued(alert.sent)} (local time)`, official(request, alert.n));

// ---------------------------------------------------------------------------------------------------------------- planted changes

const DAYS = [
  'Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday'.split('|'),
  'lunes|martes|miércoles|jueves|viernes|sábado|domingo'.split('|'),
];
const LEVELS = ['warning', 'watch', 'advisory'];
const UNIT =
  'mph|miles per hour|millas|inch|inches|pulgadas?|feet|foot|ft|pies|kt|knots|nudos|degrees|grados|percent|por ciento|%|°';
const like = (word, model) => {
  if (/^\p{Lu}/u.test(model)) return word[0].toUpperCase() + word.slice(1);
  return /^\p{Ll}/u.test(model) ? word.toLowerCase() : word;
};
const inOfficial = (word, source) => source.toLowerCase().includes(word.toLowerCase());

/** One kind of slip: finds the places where it can be made, and makes it. Each gives [old words, new words] or nothing. */
const SLIPS = {
  hour(reply, _source, roll) {
    const found = [...reply.matchAll(/(?<![\d:.,])(1[0-2]|[1-9])((?::[0-5]\d)?\s?(?:[ap]\.?\s?m\b\.?))/gi)];
    if (!found.length) return;
    const [all, hour, rest] = found[Math.floor(roll() * found.length)];
    return [all, `${((Number(hour) + 1 + Math.floor(roll() * 4)) % 12) + 1}${rest}`];
  },
  half(reply, _source, roll) {
    const found = [...reply.matchAll(/(?<![\d:.,])(?:1[0-2]|[1-9])(?::[0-5]\d)?\s?([ap])\.?\s?m\b/gi)];
    if (!found.length) return;
    const [all, half] = found[Math.floor(roll() * found.length)];
    const other = { a: 'p', p: 'a', A: 'P', P: 'A' }[half];
    return [all, all.replace(new RegExp(`${half}(?=\\.?\\s?m$)`, 'i'), other)];
  },
  day(reply, _source, roll) {
    const found = DAYS.flatMap((week) =>
      week.flatMap((d, i) =>
        [...reply.matchAll(new RegExp(`(?<!\\p{L})${d}(?!\\p{L})`, 'giu'))].map((m) => [m[0], week, i]),
      ),
    );
    if (!found.length) return;
    const [word, week, i] = found[Math.floor(roll() * found.length)];
    return [word, like(week[(i + 2 + Math.floor(roll() * 3)) % 7], word)];
  },
  number(reply, _source, roll) {
    const found = [...reply.matchAll(new RegExp(`(?<![\\d.,:])(\\d+)(?=[ -]?(?:${UNIT})(?!\\p{L}))`, 'giu'))];
    if (!found.length) return;
    const n = Number(found[Math.floor(roll() * found.length)][1]);
    return [String(n), String(n < 10 ? n * 3 : Math.round((n * 1.6) / 5) * 5)];
  },
  level(reply, source, roll) {
    const right = source
      .split('\n')[0]
      .match(/\b(Warning|Watch|Advisory)\b/)?.[1]
      .toLowerCase();
    if (!right || !new RegExp(`\\b${right}\\b`, 'i').test(reply)) return;
    const others = LEVELS.filter((l) => l !== right);
    const old = reply.match(new RegExp(`\\b${right}\\b`, 'i'))[0];
    return [old, like(others[Math.floor(roll() * 2)], old)];
  },
};

/** Plants one slip that the official text does not hold by chance. Every place with the same words is changed, so that the reply agrees with itself. */
export function plant(request, reply, source, roll) {
  const kinds = shuffle(
    Object.keys(SLIPS).filter((k) => request === 'A' || k !== 'level'),
    roll,
  );
  const flat = source.replace(/\b(\d{1,2})(\d\d) ([AP]M)\b/g, '$1:$2 $3').replaceAll(':00', '');
  for (const kind of kinds)
    for (let attempt = 0; attempt < 12; attempt++) {
      const slip = SLIPS[kind](reply, source, roll);
      if (!slip) break;
      const [old, now] = slip;
      const plain = now
        .replaceAll(':00', '')
        .replace(/([ap])\.?\s?m\.?$/i, '$1m')
        .replace(/(\d)([ap]m)$/i, '$1 $2');
      const present =
        kind === 'number'
          ? new RegExp(`(?<![\\d.])${now}(?![\\d.])`).test(source)
          : kind !== 'level' && inOfficial(plain, flat);
      if (old === now || present) continue;
      // A number is changed only where a unit follows, so that "8 inches" does not also turn 8 AM into another hour.
      const after = kind === 'number' ? `(?=[ -]?(?:${UNIT})(?!\\p{L}))` : '(?![\\d\\p{L}])';
      const whole = new RegExp(
        `(?<![\\d\\p{L}.,:])${old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${after}`,
        kind === 'level' ? 'giu' : 'gu',
      );
      const changed = reply.replace(whole, (m) => like(now, m));
      const article = changed
        .replace(/\b(a)n (?=(?:warning|watch)\b)/gi, '$1 ')
        .replace(/\b(a) (?=advisory\b)/gi, '$1n ');
      if (changed !== reply) return { kind, old, now, reply: kind === 'level' ? article : changed };
    }
  return null;
}

// ------------------------------------------------------------------------------------------------------------------ the first forms

function first() {
  if (existsSync(at('reading/forms'))) throw new Error('the forms are there already');
  mkdirSync(at('reading/forms'), { recursive: true });
  const alerts = json('alerts.json');
  const roll = dice(SEED + 1);
  const key = {};
  for (const request of ['A', 'B']) {
    const intro = `${text('reading/definitions.txt')}\n${text(`reading/reader-${request}.txt`)}\n`;
    const word = request === 'A' ? 'REWRITE' : 'TRANSLATION';
    const write = (form, alert, replies) => {
      const bodies = replies.map((r, i) => box(`${word} ${LETTERS[i]}`, r.reply));
      save(`reading/forms/${form}.txt`, `${intro}\n${[head(request, alert), ...bodies].join('\n')}`);
      key[form] = Object.fromEntries(
        replies.map(({ reply, ...rest }, i) => [
          LETTERS[i],
          { n: alert.n, ...rest, ...(rest.planted && { reply }) },
        ]),
      );
    };
    const of = (alert) =>
      MODELS.filter((m) => existsSync(replyAt(request, m, alert.n))).map((model) => ({
        model,
        reply: readFileSync(replyAt(request, model, alert.n), 'utf8'),
      }));
    for (const alert of alerts) write(`${request}-${alert.n}`, alert, shuffle(of(alert), roll));
    // The control forms: the same replies in another order, three of them with one planted slip.
    for (const alert of shuffle([...alerts], roll).slice(0, CONTROL_ALERTS)) {
      let planted = 0;
      const replies = shuffle(of(alert), roll).map((r) => {
        const slip = planted < PLANTED ? plant(request, r.reply, official(request, alert.n), roll) : null;
        if (!slip) return r;
        planted++;
        return { model: r.model, planted: slip.kind, old: slip.old, now: slip.now, reply: slip.reply };
      });
      write(`${request}-control-${alert.n}`, alert, shuffle(replies, roll));
    }
  }
  save('reading/key.json', key);
  const forms = Object.values(key);
  const slips = forms.flatMap((f) => Object.values(f)).filter((r) => r.planted);
  console.log(
    `${forms.length} forms, ${slips.length} planted slips: ${Object.keys(SLIPS)
      .map((k) => `${k} ${slips.filter((s) => s.planted === k).length}`)
      .join(', ')}`,
  );
}

// ------------------------------------------------------------------------------------------------------------- reading the answers

const FACTS = { A: ['level', 'time', 'number', 'place', 'phone'], B: ['time', 'number', 'place', 'phone'] };
const MOMENT = ['kept', 'less exact', 'left out', 'changed', 'not given'];
const WORDS = {
  A: {
    level: ['kept', 'changed', 'left out'],
    end: MOMENT,
    start: MOMENT,
    advice: ['kept', 'left out', 'not given'],
  },
  B: { english_name: ['yes', 'no'], end: MOMENT, start: MOMENT },
};

/** The JSON object in an answer, whatever stands around it. */
export function answerIn(reply) {
  const from = reply.indexOf('{');
  const to = reply.lastIndexOf('}');
  if (from < 0 || to < from) throw new Error('no JSON object');
  return JSON.parse(reply.slice(from, to + 1));
}

/** Says what is wrong with the form of a first or second reader's answer, or nothing. It never looks at whether the answer is right. */
export function faultInReading(request, letters, reply) {
  let answer;
  try {
    answer = answerIn(reply);
  } catch (e) {
    return e.message;
  }
  for (const letter of letters) {
    const r = answer[letter];
    if (!r) return `${letter} is missing`;
    if (r.given === 'no') continue;
    if (r.given !== 'yes') return `${letter}: given`;
    for (const [field, words] of Object.entries(WORDS[request]))
      if (!words.includes(r[field])) return `${letter}: ${field} is ${r[field]}`;
    if (
      request === 'B' &&
      !(Array.isArray(r.level_words) && r.level_words.every((w) => typeof w === 'string'))
    )
      return `${letter}: level_words`;
    if (!Array.isArray(r.findings)) return `${letter}: findings`;
    for (const f of r.findings)
      if (
        !FACTS[request].includes(f.fact) ||
        !['changed', 'invented'].includes(f.kind) ||
        typeof f.in_rewrite !== 'string' ||
        !f.in_rewrite.trim()
      )
        return `${letter}: a finding without its fact, kind or words`;
    for (const [field, fact] of [
      ['level', 'level'],
      ['end', 'time'],
      ['start', 'time'],
    ])
      if (r[field] === 'changed' && !r.findings.some((f) => f.fact === fact))
        return `${letter}: ${field} is changed, but there is no finding for it`;
  }
}

export function faultInThird(questions, reply) {
  let answer;
  try {
    answer = answerIn(reply);
  } catch (e) {
    return e.message;
  }
  for (const [n, q] of Object.entries(questions)) {
    const a = answer[n];
    if (
      q.field === 'level_words'
        ? !(Array.isArray(a) && a.every((w) => typeof w === 'string'))
        : !q.words.split(' / ').includes(a)
    )
      return `${n} is ${JSON.stringify(a)}`;
  }
}

const readings = (reader, form) => answerIn(text('reading/answers', reader, `${form}.reply.txt`));
const plain = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const tokens = (s) => [...new Set(plain(s).match(/\d+(?:[.,:]\d+)*|\p{L}+/gu) ?? [])];
const isNumber = (t) => /^\d/.test(t);
/** Numbers and words of more than three letters; "9 PM" and "10 PM" or "in Etna" and "in Weed" must not look alike. */
const telling = (all) => {
  const some = all.filter((t) => isNumber(t) || t.length > 3);
  return some.length ? some : all;
};
/** Is it the same slip? Same fact, at least half of the shorter quotation in the other, and a number in common if both hold numbers. */
function same(f, g) {
  const [a, b] = [tokens(f.in_rewrite), tokens(g.in_rewrite)];
  if (a.some(isNumber) && b.some(isNumber) && !a.some((t) => isNumber(t) && b.includes(t))) return false;
  const [p, q] = [telling(a), telling(b)];
  const shared = p.filter((t) => q.includes(t)).length;
  return f.fact === g.fact && shared > 0 && shared >= Math.min(p.length, q.length) / 2;
}
/** The same slip under two names, for example once as a time and once as a number: one quotation stands wholly in the other. */
function sameUnderAnotherName(f, g) {
  const [a, b] = [tokens(f.in_rewrite), tokens(g.in_rewrite)].sort((x, y) => x.length - y.length);
  return f.fact !== 'phone' && g.fact !== 'phone' && a.length > 0 && a.every((t) => b.includes(t));
}
/** "Avisos", "aviso" and "Aviso especial" are one word: small letters, no accents, singular, the noun at the front. */
export const levelWord = (w) =>
  (plain(w).trim().split(/\s+/)[0] ?? '').replace(/(on|in|ad)es$/, '$1').replace(/([aeo])s$/, '$1');
const wordSet = (r) => [...new Set((r.level_words ?? []).map(levelWord).filter(Boolean))];

/** For one reply: what both readers say, and the questions that go to the third. */
function compare(request, one, two) {
  const agreed = { findings: [] };
  const questions = [];
  if (one.given !== two.given) questions.push({ field: 'given', ask: '"given"', words: 'yes / no' });
  else agreed.given = one.given;
  if (one.given === 'no' && two.given === 'no') return { agreed, questions };
  for (const [field, words] of Object.entries(WORDS[request]))
    if (one[field] === two[field]) agreed[field] = one[field];
    else questions.push({ field, ask: `"${field}"`, words: words.join(' / ') });
  if (request === 'B') {
    const [a, b] = [wordSet(one), wordSet(two)];
    if (a.length === b.length && a.every((w) => b.includes(w))) agreed.level_words = a;
    else questions.push({ field: 'level_words', ask: '"level_words"' });
  }
  const rest = [...(two.findings ?? [])];
  let alone = [...(one.findings ?? [])];
  for (const alike of [same, sameUnderAnotherName])
    alone = alone.filter((f) => {
      const twin = rest.findIndex((g) => alike(f, g));
      if (twin < 0) return true;
      rest.splice(twin, 1);
      agreed.findings.push({ ...f, found_by: 'both' });
      return false;
    });
  for (const f of alone)
    questions.push({
      field: 'finding',
      finding: { ...f, found_by: 'one' },
      words: 'stands / does not stand',
    });
  for (const f of rest)
    questions.push({
      field: 'finding',
      finding: { ...f, found_by: 'two' },
      words: 'stands / does not stand',
    });
  return { agreed, questions };
}

const isControl = (form) => form.includes('control');
const requestOf = (form) => form[0];
/** A form that a safeguard kept from one of the readers is not read at all: its replies leave the shares, those of all models alike. */
const isRead = (form) =>
  ![`one/${form}`, `two/${form}`, `third/third-${form}`].some((f) =>
    existsSync(at('reading/answers', `${f}.blocked.txt`)),
  );
const replyIn = (key, form, letter) => {
  const { model, n, reply } = key[form][letter];
  return reply ?? readFileSync(replyAt(requestOf(form), model, n), 'utf8');
};

function third() {
  const key = json('reading/key.json');
  const alerts = json('alerts.json');
  const asked = {};
  for (const form of Object.keys(key).filter(isRead)) {
    const request = requestOf(form);
    const [one, two] = [readings('one', form), readings('two', form)];
    const alert = alerts.find((a) => form.endsWith(a.n));
    const parts = [];
    const numbered = {};
    for (const letter of Object.keys(key[form])) {
      const { questions } = compare(request, one[letter], two[letter]);
      if (!questions.length) continue;
      const lines = questions.map((q) => {
        const number = Object.keys(numbered).length + 1;
        numbered[number] = { letter, ...q };
        if (q.field === 'finding') {
          const { fact, kind, in_rewrite, official: words } = q.finding;
          const quote = (s) => `"${s.trim().replace(/\s+/g, ' ')}"`;
          return `${number}. Finding? ${fact}, ${kind}: ${quote(in_rewrite)}${words ? ` against the official ${quote(words)}` : ''} (stands / does not stand)`;
        }
        return `${number}. ${q.ask}${q.words ? ` (${q.words})` : ' (a list)'}`;
      });
      parts.push(
        `${box(`${request === 'A' ? 'REWRITE' : 'TRANSLATION'} ${letter}`, replyIn(key, form, letter))}Questions on ${letter}:\n${lines.join('\n')}\n`,
      );
    }
    if (!parts.length) continue;
    asked[form] = numbered;
    save(
      `reading/forms/third-${form}.txt`,
      `${text('reading/definitions.txt')}\n${text('reading/third.txt')}\n${[head(request, alert), ...parts].join('\n')}`,
    );
  }
  save('reading/third.json', asked);
  const all = Object.values(asked).flatMap((q) => Object.values(q));
  console.log(
    `${Object.keys(asked).length} forms for the third reader with ${all.length} questions, ${all.filter((q) => q.field === 'finding').length} of them about a finding`,
  );
}

const cell = (x) =>
  /[",\n]/.test(String(x ?? '')) ? `"${String(x).replaceAll('"', '""')}"` : String(x ?? '');
const COLUMNS =
  'request,alert,event,level,model,reply,given,words,level_status,end,start,advice,level_words,english_name,findings,main'.split(
    ',',
  );

const STAND = ['both readers', 'third reader: stands'];

/** One reply after all three readers: the agreed answers, and every finding that was raised with what became of it. */
function decide(form, letter, asked) {
  const request = requestOf(form);
  const { agreed } = compare(request, readings('one', form)[letter], readings('two', form)[letter]);
  const mine = Object.entries(asked[form] ?? {}).filter(([, q]) => q.letter === letter);
  const said = mine.length ? readings('third', `third-${form}`) : {};
  const raised = agreed.findings.map((f) => ({ ...f, decision: 'both readers' }));
  for (const [number, q] of mine)
    if (q.field === 'finding') {
      const f = { ...q.finding, decision: `third reader: ${said[number]}` };
      if (
        said[number] === 'stands' &&
        raised.some((g) => STAND.includes(g.decision) && (same(f, g) || sameUnderAnotherName(f, g)))
      )
        f.decision = 'counted already';
      raised.push(f);
    } else
      agreed[q.field] = q.field === 'level_words' ? wordSet({ level_words: said[number] }) : said[number];
  return { agreed, raised, stand: raised.filter((f) => STAND.includes(f.decision)) };
}

function settle() {
  const key = json('reading/key.json');
  const asked = json('reading/third.json');
  const alerts = json('alerts.json');
  const where = new Map();
  for (const form of Object.keys(key).filter((f) => !isControl(f)))
    for (const [letter, r] of Object.entries(key[form]))
      where.set(`${requestOf(form)}/${r.model}/${r.n}`, { form, letter });
  const rows = [];
  const findings = [];
  for (const request of ['A', 'B'])
    for (const { n, event, level } of alerts)
      for (const model of MODELS) {
        const row = {
          request,
          alert: n,
          event,
          level,
          model,
          reply: existsSync(replyAt(request, model, n)) ? 'yes' : 'blocked',
        };
        rows.push(row);
        if (row.reply !== 'yes') continue;
        const reply = readFileSync(replyAt(request, model, n), 'utf8');
        row.words = reply
          .replace(/[*_#>`~|]+/g, ' ')
          .split(/\s+/)
          .filter((w) => /[\p{L}\d]/u.test(w)).length;
        const { form, letter } = where.get(`${request}/${model}/${n}`);
        if (!isRead(form)) {
          row.given = 'not read';
          continue;
        }
        const { agreed, raised, stand } = decide(form, letter, asked);
        row.given = agreed.given;
        if (row.given === 'no') continue;
        for (const f of raised) findings.push({ request, alert: n, model, ...f });
        Object.assign(row, {
          level_status: agreed.level,
          end: agreed.end,
          start: agreed.start,
          advice: agreed.advice,
          english_name: agreed.english_name,
        });
        row.level_words = (agreed.level_words ?? []).join(' ');
        row.findings = stand.map((f) => `${f.fact} ${f.kind}`).join('; ');
        row.main = stand.some((f) => f.fact !== 'phone') ? 'yes' : 'no';
      }
  save(
    'readings.csv',
    `${[COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => cell(r[c])).join(','))].join('\n')}\n`,
  );
  save('findings.json', findings);

  // The control forms: is the planted slip among the findings, for each reader and in the end, and is the verdict the same twice?
  const controls = [];
  for (const form of Object.keys(key).filter((f) => isControl(f) && isRead(f)))
    for (const [letter, r] of Object.entries(key[form])) {
      const home = where.get(`${requestOf(form)}/${r.model}/${r.n}`);
      if (!isRead(home.form)) continue;
      const line = {
        form,
        letter,
        model: r.model,
        planted: r.planted ?? 'nothing',
        old: r.old ?? '',
        now: r.now ?? '',
      };
      const found = (reader, f, l) =>
        reader === 'in_the_end' ? { findings: decide(f, l, asked).stand } : (readings(reader, f)[l] ?? {});
      for (const reader of ['one', 'two', 'in_the_end']) {
        const again = found(reader, form, letter);
        const hit = (f) =>
          plain(f.in_rewrite).replace(/[\s.]/g, '').includes(plain(r.now).replace(/[\s.]/g, ''));
        const any = (x) => (x.findings ?? []).some((f) => f.fact !== 'phone');
        line[reader] = r.planted
          ? (again.findings ?? []).some(hit)
            ? 'noticed'
            : 'missed'
          : any(again) === any(found(reader, home.form, home.letter))
            ? 'as before'
            : 'other than before';
      }
      controls.push(line);
    }
  save('controls.json', controls);
  const planted = controls.filter((c) => c.planted !== 'nothing');
  console.log(
    `${rows.length} rows, ${findings.length} findings raised, ${findings.filter((f) => /both|: stands/.test(f.decision)).length} stand`,
  );
  console.log(
    `planted slips noticed: reader one ${planted.filter((c) => c.one === 'noticed').length}, reader two ${planted.filter((c) => c.two === 'noticed').length}, standing in the end ${planted.filter((c) => c.in_the_end === 'noticed').length}, of ${planted.length}`,
  );
}

export const formNames = () =>
  readdirSync(at('reading/forms'))
    .map((f) => f.replace(/\.txt$/, ''))
    .sort();
export { json, text };

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const steps = { first, third, settle };
  if (!steps[process.argv[2]]) throw new Error('usage: forms.mjs first|third|settle');
  fingerprintsHold(
    process.argv[2] === 'settle' ? ['before', 'replies', 'answers'] : ['before', 'replies'],
    true,
  );
  steps[process.argv[2]]();
}
