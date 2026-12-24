/**
 * The opening example is a real alert made anonymous. No version of it, in the files or in the history that is
 * published with them, may keep a language tag with a region or a time in its local zone: either is enough to find the
 * alert and the office that sent it.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const FILES = ['data/examples/fog.cap', 'data/examples.json', 'data/golden/fog.json'];

/** The words of the fog example in one of its three forms. The packed file also holds the US example, which is public. */
function fogIn(path: string, text: string): string {
  if (!path.endsWith('examples.json')) return text;
  const packed = (JSON.parse(text) as Record<string, string | { base64: string }>)['fog.cap'] ?? '';
  return typeof packed === 'string' ? packed : Buffer.from(packed.base64, 'base64').toString('utf8');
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

describe('the anonymised example', () => {
  it('would be caught if it kept either trace', () => {
    expect(traces('<language>xx-XX</language>')).toEqual(['a language tag with a region']);
    expect(traces('<sent>2001-02-03T04:05:06+01:00</sent>')).toEqual(['a time in a local zone']);
    expect(traces('<sent>2001-02-03T04:05:06-00:00</sent><language>xx</language>')).toEqual([]);
  });
  for (const path of FILES)
    it(`${path} keeps no trace today`, () =>
      expect(traces(fogIn(path, readFileSync(path, 'utf8')))).toEqual([]));
  for (const path of FILES)
    it(`${path} never kept one in the history`, () => {
      let commits: string[];
      try {
        commits = git('log', '--all', '--format=%H', '--', path).split('\n').filter(Boolean);
      } catch {
        return; // Not a git checkout, for example a downloaded archive. There is no history to publish.
      }
      for (const commit of commits) {
        let text: string;
        try {
          text = git('show', `${commit}:${path}`);
        } catch {
          continue; // The commit removed the file.
        }
        // The message names the commit only. The trace itself is never printed.
        expect(traces(fogIn(path, text)), `commit ${commit.slice(0, 7)}`).toEqual([]);
      }
    });
});
