/**
 * The opening example is invented. Whatever stood in its place, in any version of this repository, must not say who sent
 * it: no language tag with a region and no time in a local zone. And no file of today may quote it.
 */
import { execFileSync } from 'node:child_process';
import * as crypto from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Where the examples of the site are kept. The flood warning is a public one of the United States and may name its sender. */
const KEPT = ['data/examples', 'data/golden', 'data/examples.json'];
const PUBLIC = /flash-flood/;

/** Every example in a file: the file itself, or each one inside the packed file. */
function examplesIn(path: string, text: string): string[] {
  if (PUBLIC.test(path)) return [];
  if (!path.endsWith('examples.json')) return [text];
  const packed = Object.entries(JSON.parse(text) as Record<string, string | { base64: string }>);
  return packed
    .filter(([name]) => !PUBLIC.test(name))
    .map(([, one]) => (typeof one === 'string' ? one : Buffer.from(one.base64, 'base64').toString('utf8')));
}

function traces(text: string): string[] {
  const regions = text.match(/\b[a-z]{2,3}[-_][A-Z]{2}\b/g) ?? [];
  const times = text.match(/\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?(?:[+-]\d\d:?\d\d|Z)?/g) ?? [];
  return [
    ...regions.map(() => 'a language tag with a region'),
    ...times.filter((t) => !t.endsWith('-00:00')).map(() => 'a time in a local zone'),
  ];
}

const git = (...args: string[]): string =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });

/**
 * Phrases that no file may hold, as fingerprints, so that this file does not give them away: letters in a row, SHA-256.
 * The senders that once stood in examples and tests are among them. Small and capital letters make no difference to those.
 */
const PHRASES: Record<number, string[]> = {
  3: ['b3c84039de2aff1d', '8c5c5ea86e6eaecf', 'dc5449053a844835'],
  5: ['16b36acf928f00dc', 'da85a0697ab6e594'],
  6: ['cfdd5cdc22aa5323'],
  8: ['8e3e1b785415c34b'],
  13: ['2c4e5fc79793b9a6'],
};
/** Eleven million times for this repository, so the quick way where Node has it (from 20.12). */
const sha256: (words: string) => string = crypto.hash
  ? (words) => crypto.hash('sha256', words)
  : (words) => crypto.createHash('sha256').update(words).digest('hex');
const fingerprint = (words: string): string => sha256(words).slice(0, 16);

/** The words of a text with one space between them, and where each begins. */
function inARow(text: string): { row: string; from: number[] } {
  const words = text.match(/[\p{L}\p{N}]+/gu) ?? [];
  const from = [0];
  for (const word of words) from.push((from.at(-1) as number) + word.length + 1);
  return { row: words.join(' '), from };
}
function quotes(text: string, phrases = PHRASES): boolean {
  const [as, small] = [inARow(text), inARow(text.toLowerCase())];
  const phrase = ({ row, from }: typeof as, k: number, length: number) =>
    k + length < from.length ? row.slice(from[k], (from[k + length] as number) - 1) : undefined;
  return Object.entries(phrases).some(([n, prints]) => {
    const holds = (words: string | undefined) => words !== undefined && prints.includes(fingerprint(words));
    for (let k = 0; k < Math.max(as.from.length, small.from.length); k++) {
      const [one, two] = [phrase(as, k, Number(n)), phrase(small, k, Number(n))];
      if (holds(one) || (two !== one && holds(two))) return true;
    }
    return false;
  });
}

describe('the opening example', () => {
  it('would be caught if it kept either trace', () => {
    expect(traces('<language>xx-XX</language>')).toEqual(['a language tag with a region']);
    expect(traces('<sent>2001-02-03T04:05:06+01:00</sent>')).toEqual(['a time in a local zone']);
    expect(traces('<sent>2001-02-03T04:05:06-00:00</sent><language>xx</language>')).toEqual([]);
  });
  it('would be caught in any case and on any line', () => {
    const phrases = { 3: [fingerprint('northfield disaster office')] };
    expect(quotes('From:\nNORTHFIELD Disaster\nOffice, Easton', phrases)).toBe(true);
    expect(quotes('Northfield Office', phrases)).toBe(false);
  });
  it('is the only one that any file of today quotes', () => {
    let files: string[];
    try {
      files = git('ls-files').split('\n').filter(Boolean);
    } catch {
      return; // Not a git checkout.
    }
    const quoting = files
      .filter((f) => !/\.(png|woff2|mp4)$/.test(f) && existsSync(f))
      .filter((f) => quotes(readFileSync(f, 'utf8')));
    expect(quoting).toEqual([]);
  }, 240_000); // It reads every file, and a build machine is several times slower than a laptop.
  it('says of itself that it is invented', () => {
    const example = readFileSync('data/examples/landslide.cap', 'utf8');
    expect(example).toContain('This alert is invented. Every slip in it was seen in a real one.');
    expect(example).toContain('<status>Exercise</status>');
  });
  it('and every version of it are without a trace of a sender', () => {
    let commits: string[];
    try {
      commits = git('log', '--all', '--format=%H', '--', ...KEPT)
        .split('\n')
        .filter(Boolean);
    } catch {
      return; // Not a git checkout, for example a downloaded archive. There is no history to publish.
    }
    // The message names the commit only. The trace itself is never printed.
    for (const commit of commits)
      for (const path of git('ls-tree', '-r', '--name-only', commit, '--', ...KEPT)
        .split('\n')
        .filter(Boolean))
        for (const text of examplesIn(path, git('show', `${commit}:${path}`)))
          expect(traces(text), `commit ${commit.slice(0, 7)}`).toEqual([]);
  });
});
