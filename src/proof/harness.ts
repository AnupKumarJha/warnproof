/**
 * The proof harness. The same list of checks runs in three places: the test suite, the command line
 * (`npm run proof`) and the Proof page in a visitor's own browser. What you see on the page is what CI runs.
 */

export interface Source {
  /** Human title of the publication, standard or dataset. */
  title: string;
  /** Where in it the expected value is printed: page, table, example or record number. */
  where: string;
  url: string;
  /**
   * Set when nobody else published the expected value: it comes from our own labels, our own sentences, or our own
   * reading of a published text. The page and the totals say so.
   */
  own?: 'labels' | 'sentences' | 'reading';
}

export interface Check {
  /** Stable id, for example "fao56-ex17". Never reused for a different check. */
  id: string;
  /** One sentence a layperson can follow. */
  claim: string;
  source: Source;
  /** The published value, or our own where `source.own` says so. */
  expected: number | string | boolean;
  /**
   * The run compares answers that were stored when an earlier version of the code gave them. It shows that the record
   * is intact and what it scored, not what the code of today answers.
   */
  stored?: boolean;
  /** Largest accepted absolute difference for numeric checks. Zero means exact. */
  tolerance?: number;
  /** Why the tolerance is what it is, for example "the source rounds to one decimal". Required when tolerance > 0. */
  toleranceReason?: string;
  unit?: string;
  /** Known, explained disagreement with the source. Reported as "differs", never hidden, and does not fail the run. */
  knownDifference?: string;
  /** Runs the real library code and returns the value to compare. */
  run: () => number | string | boolean | Promise<number | string | boolean>;
}

export interface Group {
  id: string;
  title: string;
  /** What this group establishes and why it matters to a user. */
  about: string;
  checks: Check[];
}

export type Verdict = 'match' | 'differs' | 'fail' | 'error';

export interface Result {
  check: Check;
  verdict: Verdict;
  actual?: number | string | boolean;
  difference?: number;
  error?: string;
  ms: number;
}

const now = () => (typeof performance === 'undefined' ? 0 : performance.now());

export async function runCheck(check: Check): Promise<Result> {
  const start = now();
  try {
    const actual = await check.run();
    const ms = now() - start;
    let ok: boolean;
    let difference: number | undefined;
    if (typeof check.expected === 'number' && typeof actual === 'number') {
      difference = Math.abs(actual - check.expected);
      // A hair of slack for binary floating point so that 0.1 + 0.2 style noise at the exact edge is not a failure.
      ok =
        Number.isFinite(actual) &&
        difference <= (check.tolerance ?? 0) + 1e-12 * Math.max(1, Math.abs(check.expected));
    } else {
      ok = actual === check.expected;
    }
    return {
      check,
      verdict: ok ? 'match' : check.knownDifference ? 'differs' : 'fail',
      actual,
      difference,
      ms,
    };
  } catch (e) {
    return { check, verdict: 'error', error: e instanceof Error ? e.message : String(e), ms: now() - start };
  }
}

/** Runs every check in order, reporting each result as it lands. Yields so a browser can paint between checks. */
export async function runAll(
  groups: Group[],
  onResult?: (r: Result, group: Group) => void,
): Promise<Result[]> {
  const out: Result[] = [];
  for (const g of groups) {
    for (const c of g.checks) {
      const r = await runCheck(c);
      out.push(r);
      onResult?.(r, g);
      if (onResult) await new Promise((done) => setTimeout(done, 0));
    }
  }
  return out;
}

export interface Summary {
  total: number;
  match: number;
  differs: number;
  fail: number;
  error: number;
}

export function summarise(results: Result[]): Summary {
  const s: Summary = { total: results.length, match: 0, differs: 0, fail: 0, error: 0 };
  for (const r of results) s[r.verdict]++;
  return s;
}

/** The totals as the page writes them on its root element, where a script can read them. A crash counts as a failure. */
export function totals(results: Result[]): Record<'total' | 'match' | 'differs' | 'fail', number> {
  const { total, match, differs, fail, error } = summarise(results);
  return { total, match, differs, fail: fail + error };
}

export interface Basis {
  total: number;
  /** Checks whose expected value is in somebody else's publication, or counted from it. */
  published: number;
  /** Checks whose expected value is our own. */
  own: number;
  stored: number;
}

/** Whose values the checks compare with, counted from the list itself so that no page can claim more. */
export function basisOf(groups: Group[]): Basis {
  const all = groups.flatMap((g) => g.checks);
  const own = all.filter((c) => c.source.own).length;
  return { total: all.length, published: all.length - own, own, stored: all.filter((c) => c.stored).length };
}

/** The same count in words, for the command line and the documents. */
export const basisLine = (b: Basis): string =>
  `${b.published} of the ${b.total} checks compare with a value from somebody else's publication: printed in it, or ` +
  `counted from it in the way the row says. ${b.own} use our own labels, sentences or reading, and say so. ` +
  `${b.stored} of those show stored answers from an earlier version of the word lists.`;

/** Structural mistakes in the check list itself. The test suite asserts this is empty. */
export function lintChecks(groups: Group[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const g of groups) {
    for (const c of g.checks) {
      if (seen.has(c.id)) problems.push(`duplicate id ${c.id}`);
      seen.add(c.id);
      if (!/^https?:\/\//.test(c.source.url)) problems.push(`${c.id}: source needs a URL`);
      if (!c.source.where.trim()) problems.push(`${c.id}: say where in the source the value is printed`);
      if ((c.tolerance ?? 0) > 0 && !c.toleranceReason) problems.push(`${c.id}: tolerance without a reason`);
      // A row that says "ours" in words must be counted as ours, and the other way round.
      const saysOurs = /^Our own\b/.test(c.source.title) || /^Read by us\b/.test(c.source.where);
      if (saysOurs !== Boolean(c.source.own))
        problems.push(
          `${c.id}: the source must say "Our own" or "Read by us" exactly when it is marked as ours`,
        );
      if (/\bstored\b/.test(c.source.where) !== Boolean(c.stored))
        problems.push(`${c.id}: say "stored" in the source exactly when the answers are stored ones`);
      if (c.stored && !c.source.own) problems.push(`${c.id}: stored answers are our own`);
      if (typeof c.expected === 'number' && !Number.isFinite(c.expected))
        problems.push(`${c.id}: expected is not finite`);
    }
  }
  return problems;
}
