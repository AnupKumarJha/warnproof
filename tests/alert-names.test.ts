import { describe, expect, it } from 'vitest';
import { checkFiles, namesData, namesExitCode, namesReport } from '../src/cli/names.ts';
import { checkAlertNames, explainName, NAMES_NOTES, NAMES_TODAY, RENAMED_ALERTS } from '../src/core/index.ts';

const found = (text: string) => checkAlertNames(text).names.map((n) => [n.name, n.weight ?? n.state]);

describe('the names themselves', () => {
  it('are the 111 of the feed, once each and in order', () => {
    expect(NAMES_TODAY).toHaveLength(111);
    expect(new Set(NAMES_TODAY).size).toBe(111);
    expect([...NAMES_TODAY].sort()).toEqual(NAMES_TODAY);
  });
  it('hold every new name and no old one', () => {
    expect(RENAMED_ALERTS).toHaveLength(7);
    for (const { old, now } of RENAMED_ALERTS) {
      expect(NAMES_TODAY).toContain(now);
      expect(NAMES_TODAY).not.toContain(old);
    }
  });
  it('are each found as the Service writes them, whole', () => {
    for (const name of NAMES_TODAY.filter((n) => n !== 'Test'))
      expect(found(`x = "${name}"`), name).toEqual([[name, 'today']]);
  });
});

describe('checkAlertNames', () => {
  it('marks an old name whose new name is nowhere, and only that', () => {
    expect(found('if event == "Excessive Heat Warning": post()')).toEqual([
      ['Excessive Heat Warning', 'mend'],
    ]);
    expect(found('["Excessive Heat Warning", "Extreme Heat Warning"]')).toEqual([
      ['Excessive Heat Warning', 'renamed'],
      ['Extreme Heat Warning', 'today'],
    ]);
  });
  it('reads the spellings of programs and requests', () => {
    for (const name of [
      'excessive heat warning',
      'EXCESSIVE_HEAT_WARNING',
      'excessive-heat-warning',
      '?event=Excessive%20Heat%20Warning,Flood%20Watch',
      '?event=Excessive+Heat+Warning',
    ])
      expect(found(name)[0], name).toEqual(['Excessive Heat Warning', 'mend']);
  });
  it('counts a new name in another file of the same program', () => {
    const [alone] = checkAlertNames('Wind Chill Warning').names;
    const [known] = checkAlertNames('Wind Chill Warning', new Set(['Extreme Cold Warning'])).names;
    expect(alone?.weight).toBe('mend');
    expect(known?.weight).toBeUndefined();
  });
  it('does not take a part of a name for another name', () => {
    expect(found('"Flash Flood Watch", "Lakeshore Flood Warning", "Winter Storm Warning"')).toEqual([
      ['Flash Flood Watch', 'today'],
      ['Lakeshore Flood Warning', 'today'],
      ['Winter Storm Warning', 'today'],
    ]);
    expect(found('preheat advisory, rewind advisory')).toEqual([]);
  });
  it('asks about a name that the Service does not have and shows the ones like it', () => {
    const [heat, blizzard] = checkAlertNames("relevant = ['heat warning', 'Blizzard Watch']").names;
    expect(heat).toMatchObject({
      name: 'heat warning',
      weight: 'ask',
      state: 'unknown',
      near: ['Extreme Heat Warning'],
    });
    expect(blizzard).toMatchObject({ weight: 'ask', near: ['Blizzard Warning'] });
  });
  it('leaves ordinary sentences and other lists alone', () => {
    for (const text of [
      '"no active warning"',
      '// the heat may bring a warning later',
      '"smart watch", "low battery warning", "parental advisory"',
      'console.warn("deprecation warning")',
      '',
    ])
      expect(found(text), text).toEqual([]);
    // The end of a sentence in a comment is not a name that begins with "as".
    expect(found('# as severe snow warning')[0]?.[0] ?? '').not.toMatch(/^as /);
  });
  it('gives the lines, each once, and what is not there', () => {
    const { names, others } = checkAlertNames('Heat Advisory\n\nHeat Advisory, Heat Advisory\r\nFlood Watch');
    expect(names.map((n) => n.lines)).toEqual([[1, 3], [4]]);
    expect(others).toHaveLength(110 - 2);
  });
  it('is not stopped by a long run of spaces or a long line of words', () => {
    const started = performance.now();
    checkAlertNames(`${' '.repeat(400_000)}"${'heat '.repeat(80_000)}warning`);
    checkAlertNames(`${'"'.repeat(200_000)}${'_'.repeat(200_000)}`);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe('the words', () => {
  it('say what to do in both languages', () => {
    const { names } = checkAlertNames('Hard Freeze Watch\nHeat Warning\nBoil Water Warning\nWind Advisory');
    expect(names.map((n) => explainName(n))).toEqual([
      'Renamed on 1 October 2024. The Service now sends "Freeze Watch", and that name is not here.',
      'The feed of the Service has no alert with this name. It has "Extreme Heat Warning".',
      expect.stringMatching(/^The feed of the Service has no alert with this name\./),
      'In use.',
    ]);
    for (const n of names) {
      expect(explainName(n, 'hi')).toMatch(/[\u0900-\u097f]/);
      for (const language of ['en', 'hi'] as const) expect(explainName(n, language)).not.toMatch(/[!—]/);
    }
    expect(explainName(names[0] as (typeof names)[0], 'hi')).toContain('1 अक्टूबर 2024');
    expect(NAMES_NOTES.en.limits).toContain('25 December 2026');
  });
});

describe('the command', () => {
  const files = [
    { file: 'names.txt', text: 'Excessive Heat Warning\nHeat Warning\nFlood Watch' },
    { file: 'more.txt', text: 'Extreme Heat Warning' },
  ];
  it('reads files that are named together as one program', () => {
    expect(namesExitCode(checkFiles(files.slice(0, 1)))).toBe(1);
    const both = checkFiles(files);
    expect(namesExitCode(both)).toBe(0);
    expect(namesExitCode(both, true)).toBe(1);
  });
  it('lists what to look at, counts the rest and says that nothing was run', () => {
    const text = namesReport(checkFiles(files.slice(0, 1)));
    expect(text).toMatch(/mend {2}Excessive Heat Warning {2}Renamed on 4 March 2025\..*\(line 1\)/);
    expect(text).toContain('1 to mend, 1 to ask, 1 in use.');
    expect(text).not.toContain('Flood Watch');
    expect(text).toContain('does not run your program');
    expect(namesReport(checkFiles([{ file: 'a', text: 'hello' }]))).toContain('We found no name');
  });
  it('gives a program the names, the explanations and the day of the list', () => {
    const data = namesData(checkFiles(files.slice(0, 1)));
    expect(data.namesAsOf).toBe('2026-12-25');
    expect(data.files[0]?.names[0]).toMatchObject({
      name: 'Excessive Heat Warning',
      explanation: expect.stringContaining('4 March 2025'),
    });
    expect(data.files[0]?.notInIt).toContain('Extreme Heat Warning');
  });
});
