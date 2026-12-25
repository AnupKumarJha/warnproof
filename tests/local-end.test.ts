// @vitest-environment happy-dom
/**
 * A file in UTC does not know the clock on the wall. "Until 5:30 pm" copied from 17:30 UTC would tell people in a place
 * five and a half hours ahead that a flood is over long before it is. The real page is run here.
 */
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { report } from '../src/cli/report.ts';
import { momentName, proofread } from '../src/core/index.ts';
import { App } from '../src/web/App.tsx';
import { clockOfEnd, fromDateBox, OFFSETS, untilInEnglish } from '../src/web/repair/edits.ts';

const file = (zone: string, language = 'en-US', headline = `${FLOOD} in next 3 hours. ${REST}`) =>
  '<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2"><identifier>a</identifier><sender>b</sender>' +
  `<sent>2026-12-25T11:30:00${zone}</sent><status>Actual</status><msgType>Alert</msgType><scope>Public</scope>` +
  `<info><language>${language}</language><category>Met</category><event>Flash flood</event><urgency>Expected</urgency>` +
  `<severity>Severe</severity><certainty>Likely</certainty><effective>2026-12-25T11:30:00${zone}</effective>` +
  `<expires>2026-12-25T17:30:00${zone}</expires><headline>${headline}</headline>` +
  '<instruction>Move to higher ground now.</instruction><area><areaDesc>Rampur</areaDesc>' +
  '<geocode><valueName>P</valueName><value>1</value></geocode></area></info></alert>';
const FLOOD = 'Flash flood in Rampur';
const REST = 'Move to higher ground now. District Disaster Management Authority';
const HINDI = 'ज़िला आपदा प्रबंधन प्राधिकरण: रामपुर में अगले 3 घंटों में बाढ़। अभी ऊँची जगह पर जाएँ।';

describe('words made from a time in the file', () => {
  it('are refused for a file in UTC, however it is written', () => {
    for (const zone of ['-00:00', '+00:00', 'Z', '+0000'])
      expect(untilInEnglish(`2026-12-25T17:30:00${zone}`), zone).toBeUndefined();
  });
  it('are converted once somebody names the local clock', () => {
    const until = (offset: number) => untilInEnglish('2026-12-25T17:30:00-00:00', offset);
    expect(until(330)).toBe('until 11:00 pm on 25 December');
    expect(until(-300)).toBe('until 12:30 pm on 25 December');
    expect(until(8 * 60)).toBe('until 1:30 am on 26 December');
    expect(until(0)).toBe('until 5:30 pm on 25 December');
  });
  it('need no question when the file has a clock of its own', () => {
    expect(untilInEnglish('2026-12-25T17:30:00+05:30')).toBe('until 5:30 pm on 25 December');
    expect(untilInEnglish('2026-12-25T17:30:00-06:00')).toBe('until 5:30 pm on 25 December');
  });
  it('can be had for every clock in use', () => {
    expect(new Set(OFFSETS).size).toBe(OFFSETS.length);
    expect(Math.min(...OFFSETS)).toBe(-720);
    expect(Math.max(...OFFSETS)).toBe(840);
    // Every zone this computer knows is in the list.
    for (const timeZone of Intl.supportedValuesOf('timeZone'))
      for (const time of ['2026-01-15T12:00:00Z', '2026-07-15T12:00:00Z']) {
        const parts = new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'longOffset' }).format(
          new Date(time),
        );
        const m = /GMT(?:([+-])(\d\d):(\d\d))?$/.exec(parts);
        const offset = (m?.[1] === '-' ? -1 : 1) * (Number(m?.[2] ?? 0) * 60 + Number(m?.[3] ?? 0));
        expect(
          OFFSETS.some((o) => o === offset),
          `${timeZone} ${parts}`,
        ).toBe(true);
      }
  });
});

describe('a time that is shown', () => {
  it('always names its zone', () => {
    expect(momentName('2026-12-25T17:30:00-00:00')).toBe('17:30 UTC on 25 December');
    expect(momentName('2026-12-25T17:30:00Z')).toBe('17:30 UTC on 25 December');
    expect(momentName('2026-12-25T17:30:00+05:30')).toBe('17:30 UTC+05:30 on 25 December');
    expect(momentName('2026-12-25T17:30:00-06:00')).toBe('17:30 UTC-06:00 on 25 December');
    expect(momentName('2026-12-25T17:30:00-00:00', 'hi')).toBe('25 दिसंबर, 17:30 बजे (UTC)');
  });
  it('does so on the command line, in both languages', () => {
    const proof = proofread(file('-00:00'));
    expect(report('a', proof)).toContain('The file ends at 17:30 UTC on 25 December');
    expect(report('a', proof, 'hi')).toContain('25 दिसंबर, 17:30 बजे (UTC)');
  });
});

describe('a new end time', () => {
  it('is read by the clock of the old one, or of the sending when there is none', () => {
    const info = { expires: '2026-12-25T17:30:00+05:30' } as never;
    expect(clockOfEnd(info, '2026-12-25T11:30:00-00:00')).toBe('2026-12-25T17:30:00+05:30');
    expect(clockOfEnd({} as never, '2026-12-25T11:30:00-00:00')).toBe('2026-12-25T11:30:00-00:00');
    expect(fromDateBox('2026-12-25T23:00', '2026-12-25T17:30:00+0530')).toBe('2026-12-25T23:00:00+05:30');
    expect(fromDateBox('2026-12-25T23:00', '2026-12-25T17:30:00Z')).toBe('2026-12-25T23:00:00-00:00');
  });
});

describe('the page', () => {
  const $ = <E extends HTMLElement>(selector: string) => document.querySelector<E>(selector) as E;
  const button = (name: string | RegExp) =>
    [...document.querySelectorAll('button')].find((b) =>
      typeof name === 'string' ? b.textContent?.trim() === name : name.test(b.textContent ?? ''),
    ) as HTMLButtonElement;
  const press = (name: string | RegExp) => act(() => button(name).click());
  const page = () => document.body.textContent ?? '';

  /** Pastes a file and opens the mark on its hours. */
  async function open(text: string) {
    await press('Check your own alert');
    await act(() => {
      $<HTMLTextAreaElement>('#paste').value = text;
      $('#paste').dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(() => {
      $('.entry form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    for (let k = 0; k < 9 && !button(/^3 hours is right/); k++) await press('Next mark');
  }
  async function choose(offset: string) {
    await act(() => {
      $<HTMLSelectElement>('.repair select').value = offset;
      $('.repair select').dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  beforeEach(async () => {
    sessionStorage.clear();
    localStorage.clear();
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: Object.assign(new EventTarget(), { ready: Promise.resolve(), load: async () => [] }),
    });
    globalThis.scrollTo = () => {};
    Element.prototype.scrollIntoView = () => {};
    document.body.innerHTML = '<div id="app"></div>';
    await act(() => render(h(App, {}), $('#app')));
  });
  afterEach(() => act(() => render(null, $('#app'))));

  it('offers no clock time from a file in UTC until the local clock is chosen, then shows the words first', async () => {
    await open(file('-00:00'));
    expect(page()).toContain('17:30 UTC on 25 December');
    expect(page()).toContain('The end becomes 14:30 UTC on 25 December');
    expect(page()).not.toMatch(/until \d+:\d\d [ap]m/);
    await press('Put this in the words');
    expect(page()).toContain('in next 3 hours');

    await choose('330');
    expect(page()).toContain('The words become "until 11:00 pm on 25 December"');
    await press('Put this in the words');
    expect(page()).toContain('Flash flood in Rampur until 11:00 pm on 25 December. Move');
    expect(page()).not.toContain('5:30 pm');
  });
  it('asks nothing when the file has a clock of its own', async () => {
    await open(file('+05:30'));
    expect($('.repair select')).toBeNull();
    await press(/^The file is right/);
    expect(page()).toContain('Flash flood in Rampur until 5:30 pm on 25 December. Move');
  });
  it('tells the writer of a Hindi warning the local end, and leaves the words to them', async () => {
    await open(file('-00:00', 'hi', HINDI));
    await choose('330');
    expect(page()).toContain('By that clock it ends at 23:00 UTC+05:30 on 25 December');
    expect(button('Put this in the words')).toBeUndefined();
    expect($('.repair textarea')).not.toBeNull();
  });
  it('asks the same of the alert that is open at the start', async () => {
    for (let k = 0; k < 9 && !button(/^3 hours is right/); k++) await press('Next mark');
    expect(page()).toContain('01:00 UTC on 11 December');
    expect(page()).not.toMatch(/until \d+:\d\d [ap]m/);
  });
});
