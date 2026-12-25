/** How long an alert runs, and whether its area can be drawn. */
import { feetToMetres, proofread } from '../../core/index.ts';
import { polygonFault } from '../../core/place.ts';
import { millis } from '../../core/time.ts';
import type { Check, Group } from '../harness.ts';
import { alertIn, australia, CAP, file, GOOGLE, marksOn, textOf, WMO } from '../material.ts';

const lasts = (
  id: string,
  claim: string,
  name: string,
  expected: number,
  unit: 'minutes' | 'hours',
  source: Check['source'],
): Check => ({
  id,
  claim,
  source,
  expected,
  unit,
  run: () => {
    const alert = alertIn(file(name));
    const info = alert.infos[0];
    // CAP 1.2 section 3.2.2: without an effective time, the alert takes effect when it is sent.
    const start = millis(info?.effective ?? alert.sent);
    return (millis(info?.expires) - start) / (unit === 'hours' ? 3_600_000 : 60_000);
  },
});

const shape = (
  id: string,
  claim: string,
  polygon: string,
  expected: string,
  source: Check['source'],
): Check => ({
  id,
  claim,
  source,
  expected,
  run: () => polygonFault(polygon)?.reason ?? 'no fault',
});

export const placeAndTime: Group = {
  id: 'place-time',
  title: 'Time and place',
  about:
    'Two numbers decide whether a warning reaches the right people at the right moment: when it ends, and where its edge runs. The height field is in feet, which surprises people who write metres in the text.',
  checks: [
    lasts(
      'time-a2',
      'The standard’s thunderstorm alert runs for 63 minutes.',
      'oasis/a2-severe-thunderstorm.cap',
      63,
      'minutes',
      CAP('Appendix A.2, sent "2003-06-17T14:57:00-07:00", expires "2003-06-17T16:00:00-07:00"'),
    ),
    lasts(
      'time-sc',
      'The weather organisation’s first test alert runs for 6 hours.',
      'wmo/sc-valid.xml',
      6,
      'hours',
      WMO('sc/valid.xml, effective "2024-05-19T17:30:00+04:00", expires "2024-05-19T23:30:00+04:00"'),
    ),
    lasts(
      'time-tg',
      'Its second runs for 5 hours.',
      'wmo/tg-valid.xml',
      5,
      'hours',
      WMO('tg/valid.xml, effective "2024-06-06T17:00:00+00:00", expires "2024-06-06T22:00:00+00:00"'),
    ),
    {
      id: 'time-order',
      claim: 'An alert that ends before it starts is marked.',
      source: GOOGLE('GoogleProfileTest.java, EFFECTIVE_NOT_AFTER_EXPIRES'),
      expected: true,
      run: () =>
        proofread(
          australia((x) => x.replace(/(<(?:\w+:)?expires>)[^<]*/g, '$12011-10-04T23:04:00+10:00')),
        ).marks.some((m) => m.check === 'WHEN-1' && m.weight === 'mend'),
    },
    {
      id: 'time-words',
      claim:
        'The words of a real US flood warning say "until 7:15 PM EST". The file agrees. Moved by two hours, it no longer does.',
      source: {
        title: 'US National Weather Service, a flash flood warning of 23 December 2026',
        where: 'data/examples/flash-flood.cap, expires 19:15-05:00, phone text and headline',
        url: 'https://github.com/AnupKumarJha/warnproof/blob/main/data/examples/flash-flood.cap',
      },
      expected: 'as sent 0, moved 1',
      unit: 'questions about the English hours',
      run: () => {
        const ask = (xml: string) =>
          proofread(xml).marks.filter((m) => m.check === 'WHEN-2' && m.info === 0).length;
        const xml = textOf('flash-flood.cap');
        const moved = xml.replaceAll('2026-12-23T19:15:00-05:00', '2026-12-23T21:15:00-05:00');
        return `as sent ${ask(xml)}, moved ${ask(moved)}`;
      },
    },
    {
      id: 'place-closed',
      claim: 'The shape in the standard’s example has 5 points and is closed.',
      source: CAP(
        'Appendix A.2, polygon "38.47,-120.14 38.34,-119.95 38.52,-119.74 38.62,-119.89 38.47,-120.14"',
      ),
      expected: '5 points, no fault',
      run: () => {
        const polygon =
          alertIn(file('oasis/a2-severe-thunderstorm.cap')).infos[0]?.areas[0]?.polygons[0] ?? '';
        return `${polygon.split(/\s+/).filter(Boolean).length} points, ${polygonFault(polygon)?.reason ?? 'no fault'}`;
      },
    },
    shape(
      'place-open',
      'A shape that does not close is marked.',
      '1,2 3,4 5,6 7,8',
      'shape.open',
      GOOGLE('CapValidatorTest.java, INVALID_POLYGON'),
    ),
    shape(
      'place-three',
      'A shape with three points is marked.',
      '1,2 3,4 1,2',
      'shape.points',
      CAP('Section 3.2.4, polygon: "A minimum of 4 coordinate pairs MUST be present"'),
    ),
    {
      id: 'place-none',
      claim: 'An alert without an area is marked.',
      source: GOOGLE('GoogleProfileTest.java, AREA_IS_REQUIRED'),
      expected: true,
      run: () =>
        marksOn(
          australia((x) => x.replace(/<((?:\w+:)?area)>[\s\S]*?<\/\1>/g, '')),
          /^area\./,
        ) > 0,
    },
    {
      id: 'place-feet',
      claim: '2600 in the height field means 792.48 metres, not 2,600.',
      source: {
        title: 'NIST SP 811, Appendix B, with CAP 1.2 section 3.2.4',
        where:
          'NIST: "1 ft = 0.3048 m". CAP, altitude: "The altitude measure is in feet above mean sea level"',
        url: 'https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors',
      },
      expected: 792.48,
      tolerance: 0.005,
      toleranceReason: 'Binary floating point only; the factor is exact.',
      unit: 'metres',
      run: () => feetToMetres(2600),
    },
  ],
};
