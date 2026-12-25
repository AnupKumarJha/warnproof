/** A real warning that names every part must come out with nothing to mend. */
import { proofread } from '../../core/index.ts';
import type { Check, Group } from '../harness.ts';
import { alertIn, CFR, file } from '../material.ts';

const phoneText = (id: string, name: string, limit: number): Check => ({
  id,
  claim: `The ${limit === 90 ? 'short' : 'long'} phone text of a real US warning keeps within ${limit} characters.`,
  source: CFR('10.430', `"a maximum of ${limit} characters of alphanumeric text"`),
  expected: limit === 90 ? '72 of 90' : '251 of 360',
  unit: 'characters',
  run: () => {
    const value = alertIn(file('flash-flood.cap')).infos[0]?.parameters.find(([n]) => n === name)?.[1] ?? '';
    return `${[...value].length} of ${limit}`;
  },
});

export const nothingToMend: Group = {
  id: 'nothing-to-mend',
  title: 'A real warning with nothing to mend',
  about:
    'A checker that marks everything is no help. This is a flash flood warning of the US National Weather Service, unaltered, which names the sender, the hazard, the end time and what to do. It still gets notes that are worth knowing, and the page shows them.',
  checks: [
    phoneText('wea-90', 'CMAMtext', 90),
    phoneText('wea-360', 'CMAMlongtext', 360),
    {
      id: 'wea-five',
      claim: 'Nothing in it is marked as needing a mend.',
      source: { ...CFR('10.420', 'Read by us: this warning holds each part the rule lists'), own: 'reading' },
      expected: 0,
      unit: 'marks to mend',
      run: () => proofread(file('flash-flood.cap')).marks.filter((m) => m.weight === 'mend').length,
    },
  ],
};
