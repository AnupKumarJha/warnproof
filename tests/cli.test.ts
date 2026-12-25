/** The command line, end to end: the built tool is run as a user runs it. */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { printable } from '../src/cli/report.ts';

let folder = '';
beforeAll(() => {
  execFileSync('node', ['scripts/build-lib.mjs', '--quiet']);
  folder = mkdtempSync(join(tmpdir(), 'warnproof-'));
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const run = (args: string[], input?: string | Buffer) =>
  spawnSync('node', ['bin/cli.js', ...args], { encoding: 'utf8', input: input ?? '' });
const write = (name: string, content: string | Buffer) => {
  const path = join(folder, name);
  writeFileSync(path, content);
  return path;
};

describe('warnproof on the two examples', () => {
  it('marks what the opening example lacks and exits 1', () => {
    const { stdout, status } = run(['data/examples/landslide.cap']);
    expect(status).toBe(1);
    expect(stdout).toContain('Passes the CAP 1.2 schema and the rules we can check. Status: Exercise.');
    expect(stdout).toContain('en  1 message, 109 characters, GSM-7');
    expect(stdout).toContain('roads near  during the next');
    expect(stdout).toContain('es  2 messages, 131 characters, 16-bit');
    expect(stdout).toContain('mend  WHERE-1  Where? The place is missing after "near".');
    expect(stdout).toContain('not judged: WHO-1, WHERE-2');
    expect(stdout).toContain('3 kinds of mark to mend, 3 to ask. Not checked:');
  });

  it('finds nothing to mend in the flood warning and exits 0, or 1 when --strict finds a question', () => {
    const { stdout, status } = run(['data/examples/flash-flood.cap']);
    expect(status).toBe(0);
    // The Spanish half of it was not judged whole, so the end may not say that no problem was found.
    expect(stdout).toContain(
      'Nothing in the English. In the Spanish, 2 of the 14 checks could not be made. Not checked:',
    );
    expect(stdout).not.toContain('No problems found');
  });

  it('gives a program the whole result', () => {
    const data = JSON.parse(run(['--json', 'data/examples/landslide.cap']).stdout);
    expect(data.reading.validCap).toBe(true);
    expect(data.marks[0].explanation.note).toContain('Where?');
    expect(data.notChecked).toHaveLength(7);
    const both = run(['--json', 'data/examples/landslide.cap', 'data/examples/flash-flood.cap']);
    expect(JSON.parse(both.stdout)).toHaveLength(2);
  });

  it('prints a difference between two languages under both of them', () => {
    const { stdout, status } = run(['tests/two-ends.cap']);
    expect(status).toBe(1);
    const [, english, hindi] = stdout.split(/^(?:en|hi) {2}/m);
    for (const block of [english, hindi]) {
      expect(block).toContain('mend  LANG-2   English ends at 18:00');
      expect(block).toContain('ask   LANG-2   These numbers differ between the languages: 6, 5.');
    }
    // Shown twice, counted once.
    expect(stdout).toContain('1 kind of mark to mend, 1 to ask.');
  });

  it('explains in Hindi', () => {
    expect(run(['--hindi', 'data/examples/landslide.cap']).stdout).toMatch(/निशान सुधारने हैं/);
  });
});

describe('warnproof on input from real life', () => {
  it('reads plain text from standard input', () => {
    const { stdout, status } = run(['-'], '\ufeffFlash flood warning.\r\nBe careful.\r\n');
    expect(stdout).toContain('Plain text, read as "en".');
    expect(status).toBe(1);
  });

  it.each([
    ['an empty file', 'empty.txt', ''],
    ['a zip such as a Word file', 'alert.docx', Buffer.from('PK\u0003\u0004 and more')],
    ['a program', 'thing.bin', Buffer.from([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0, 0, 0])],
  ])('exits 2 on %s and says why', (_, name, content) => {
    const { stdout, status } = run([write(name, content)]);
    expect(status).toBe(2);
    expect(stdout.length).toBeGreaterThan(20);
  });

  it('says no problem was found only when every check could be made', () => {
    const { stdout, status } = run(
      ['-'],
      'Northfield Disaster Office: Flood in Easton district until 6 pm. Move to higher ground now.',
    );
    expect(status).toBe(0);
    expect(stdout).toMatch(/No problems found by the \d+ checks that apply here\. The other \d+ had nothing/);
  });

  it('exits 1 on a file that was cut off', () => {
    const { stdout, status } = run([
      write('cut.cap', '<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2"><sent>'),
    ]);
    expect(status).toBe(1);
    expect(stdout).toContain('Does not pass the CAP 1.2 schema.');
    expect(stdout).not.toContain('No problems found');
  });

  it.each([
    [['no-such-file.cap'], 'There is no such file.'],
    [['.'], 'This is a folder.'],
    [['--colour', 'x'], 'Run "warnproof --help".'],
    [['--phone', 'all', 'x'], '--phone takes'],
    [[], 'There is nothing here.'],
  ])('exits 2 for %j', (args, message) => {
    const { stdout, stderr, status } = run(args);
    expect(status).toBe(2);
    expect(stdout + stderr).toContain(message);
  });

  it('goes on to the next file when one cannot be read', () => {
    const { stdout, status } = run(['no-such-file.cap', 'data/examples/landslide.cap']);
    expect(status).toBe(2);
    expect(stdout).toContain('WHERE-1');
  });

  it('does not let an alert drive the terminal', () => {
    expect(printable('Flood\u001b[2J\u202enow\n here')).toBe('Flood[2Jnow  here');
  });

  it('has help that names no package registry', () => {
    const { stdout, status } = run(['--help']);
    expect(status).toBe(0);
    expect(stdout).toContain('warnproof [options] file ...');
    expect(stdout).not.toMatch(/npx|npm|install/);
  });
});

describe('warnproof rewrite', () => {
  const alert = 'data/examples/flash-flood.cap';
  const good =
    'Flash flood warning for parts of Henry, Houston and Early counties until 6:15 p.m. Central. Turn around, do not drown.';

  it('finds a changed level and hour, shows both values and exits 1', () => {
    const story = write('bad.txt', good.replace('warning', 'watch').replace('6:15 p.m.', '7:15 p.m.'));
    const { stdout, status } = run(['rewrite', alert, story]);
    expect(status).toBe(1);
    expect(stdout).toContain('mend  Level       The official text says Warning. Yours says Watch.');
    expect(stdout).toMatch(
      /mend {2}Until when {2}The same clock time in another time zone\..*7:15PM EST.*7:15 p\.m\. Central/,
    );
    expect(stdout).toContain('A short rewrite has to leave things out.');
  });
  it('exits 0 when only questions are left, and 1 with --strict', () => {
    const story = write('good.txt', good);
    const { stdout, status } = run(['rewrite', alert, story]);
    expect(stdout).toMatch(/^0 to mend/m);
    expect(status).toBe(0);
    expect(run(['rewrite', '--strict', alert, story]).status).toBe(1);
  });
  it('gives a program the facts with their words, and reads the story from a pipe', () => {
    const data = JSON.parse(run(['rewrite', '--json', alert, '-'], good).stdout);
    expect(data.files).toEqual({ official: alert, rewrite: 'standard input' });
    expect(data.facts.find((f: { kind: string }) => f.kind === 'end')).toMatchObject({
      outcome: 'kept',
      explanation: expect.stringContaining('The same end.'),
    });
  });
  it('prints the question for a second AI with --ask, and nothing else', () => {
    const { stdout, status } = run(['rewrite', '--ask', alert, '-'], good);
    expect(status).toBe(0);
    expect(stdout).toMatch(/^You are the last reader before a news desk publishes/);
    expect(stdout).toContain(`THE TEXT\n<<<\n${good}\n>>>`);
    expect(stdout).not.toContain('<alert');
  });
  it('holds a Spanish story to your own words for the levels with --words', () => {
    const story =
      'Aviso de inundación repentina para el condado de Henry hasta las 6:15 p. m., hora del centro.';
    const level = (...own: string[]) => run(['rewrite', ...own, alert, '-'], story).stdout.split('\n')[2];
    expect(level()).toContain('kept  Level');
    expect(level('--words', 'aviso,vigilancia,advertencia')).toContain('the word on your list for it');
    expect(level('--words', 'advertencia,vigilancia,aviso')).toMatch(
      /^ {2}mend {2}Level .*which your list has for Advisory/,
    );
  });
  it('explains in Hindi and says when it cannot judge a language', () => {
    expect(run(['rewrite', '--hindi', alert, '-'], good).stdout).toContain('अंत का समय वही है।');
    const french = run(['rewrite', '--lang', 'fr', alert, '-'], 'Crues soudaines à 19 h 15');
    expect(french.stdout).toContain('We cannot judge French. Only digits');
  });
  it.each([
    [['rewrite', alert], 'Name two files'],
    [['rewrite', '-', '-'], 'Name two files'],
    [['rewrite', alert, 'no-such-story.txt'], 'no-such-story.txt: There is no such file.'],
    [['--ask', alert], '--ask goes with "rewrite"'],
    [['names', '--ask', alert], '--ask does not go with "names"'],
    [['rewrite', '--words', 'aviso,alarma,advertencia', alert, '-'], '--words takes three different words'],
    [['--words', 'aviso,vigilancia,advertencia', alert], '--words goes with "rewrite"'],
    [['rewrite', '--phone', 'headline', alert, '-'], '--phone does not go with "rewrite"'],
    [['rewrite', alert, '-'], 'standard input: There are no words in it.'],
  ])('%s is refused in plain words', (args, message) => {
    const { stderr, status } = run(args as string[]);
    expect(status).toBe(2);
    expect(stderr).toContain(message);
  });
});

describe('warnproof names', () => {
  it('finds an old alert name in a program and exits 1', () => {
    const program = write('alerts.py', 'WATCHED = ["Excessive Heat Warning", "Flood Watch"]');
    const { stdout, status } = run(['names', program]);
    expect(status).toBe(1);
    expect(stdout).toContain('The Service now sends "Extreme Heat Warning"');
    expect(run(['names', program, '-'], 'Extreme Heat Warning').status).toBe(0);
    expect(JSON.parse(run(['names', '--json', program]).stdout).files[0].names).toHaveLength(2);
  });
  it.each([
    [['names'], 'Name the files'],
    [['names', '-', '-'], 'Name the files'],
    [['names', 'no-such-program.py'], 'no-such-program.py: There is no such file.'],
    [['names', '--lang', 'es', '-'], '--lang does not go with "names"'],
  ])('%s is refused in plain words', (args, message) => {
    const { stderr, status } = run(args as string[]);
    expect(status).toBe(2);
    expect(stderr).toContain(message);
  });
});
