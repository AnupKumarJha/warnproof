/**
 * The opening example is invented. Until 25 December 2026 it was a real alert made anonymous, and the history still
 * holds that one. No version of it may keep a language tag with a region or a time in its local zone: either is enough
 * to find the alert and the office that sent it. No file of today may quote it.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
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

describe('the opening example', () => {
  it('would be caught if it kept either trace', () => {
    expect(traces('<language>xx-XX</language>')).toEqual(['a language tag with a region']);
    expect(traces('<sent>2001-02-03T04:05:06+01:00</sent>')).toEqual(['a time in a local zone']);
    expect(traces('<sent>2001-02-03T04:05:06-00:00</sent><language>xx</language>')).toEqual([]);
  });
  it('is not quoted by any file of today', () => {
    // Its words in halves, so that this file does not quote it either.
    const words = ['Very Dense' + ' Fog', 'at a few places' + ' over', '4 districts of' + ' the State'];
    let files: string[];
    try {
      files = git('ls-files').split('\n').filter(Boolean);
    } catch {
      return; // Not a git checkout.
    }
    const text = files.filter((f) => !/\.(png|woff2|mp4)$/.test(f) && existsSync(f));
    const quoting = text.filter((f) => {
      const content = readFileSync(f, 'utf8');
      return words.some((w) => content.includes(w));
    });
    expect(quoting).toEqual([]);
  });
  it('says of itself that it is invented', () => {
    const example = readFileSync('data/examples/landslide.cap', 'utf8');
    expect(example).toContain('This alert is invented. Every slip in it was seen in a real one.');
    expect(example).toContain('<status>Exercise</status>');
  });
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
