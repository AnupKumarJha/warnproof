/** The question for a second AI and the reading of its answer. What models find with it is counted in study/second-reader. */
import { describe, expect, it } from 'vitest';
import { askSecondReader, readSecondReader } from '../src/core/index.ts';

const official = 'Gale Warning until December 25 at 12:00AM CST.\nGusts up to 60 kt.';
const story = 'Gale warning until Friday. Gusts up to 60 mph.';

describe('the question', () => {
  const question = askSecondReader(`\n${official}\n\n`, story);

  it('holds both texts whole, the official one first, each in its own box', () => {
    expect(question).toContain(`THE OFFICIAL ALERT\n<<<\n${official}\n>>>`);
    expect(question).toContain(`THE TEXT\n<<<\n${story}\n>>>`);
    expect(question.indexOf(official)).toBeLessThan(question.indexOf(story));
  });

  it('says that leaving out is no fault, and asks for a number first', () => {
    expect(question).toContain('something is left out, however important it is;');
    expect(question).toContain('First line: the number of faults, as a digit.');
  });

  it('changes neither text: dollar signs and backslashes stay as they are', () => {
    const odd = 'Call $1 or $& for \\n help';
    expect(askSecondReader(odd, odd).split(odd)).toHaveLength(3);
  });
});

describe('the answer', () => {
  it('is read when it keeps to the form', () => {
    expect(readSecondReader('1\n"60 mph" | "60 kt" | 60 knots are 69 miles per hour, not 60.')).toEqual({
      count: 1,
      faults: [{ rewrite: '60 mph', official: '60 kt', why: '60 knots are 69 miles per hour, not 60.' }],
    });
    expect(readSecondReader('0')).toEqual({ count: 0, faults: [] });
    expect(readSecondReader(' **2** \n- a | b | c\n2. d | e | f | g')).toEqual({
      count: 2,
      faults: [
        { rewrite: 'a', official: 'b', why: 'c' },
        { rewrite: 'd', official: 'e', why: 'f | g' },
      ],
    });
  });

  it('has no number when the model talks first', () => {
    expect(readSecondReader('The text looks fine to me.').count).toBeUndefined();
    expect(readSecondReader('').count).toBeUndefined();
  });
});
