// @vitest-environment happy-dom
/**
 * The hidden lines a screen reader finds. They must describe the alert that is on the sheet now: "0 marks left" under
 * an alert that still has marks is a false all-clear that a sighted tester never sees.
 */
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/web/App.tsx';

const $ = <E extends HTMLElement>(selector: string) => document.querySelector<E>(selector);
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const button = (name: string | RegExp) =>
  all('button').find((b) => {
    const text = b.textContent?.trim() ?? '';
    return typeof name === 'string' ? text === name : name.test(text);
  }) as HTMLButtonElement;
const press = (name: string | RegExp) => act(() => button(name).click());

/** What a person hears on the way down the page: every count of marks left, seen or hidden. */
const hidden = () => $('.below > p.vh[role="status"]')?.textContent ?? '';
const shown = () => $('.thumb span')?.textContent ?? '';
const agree = () => {
  const seen = Number(/^(\d+) to look at/.exec(shown())?.[1] ?? 0);
  if (hidden()) expect(hidden()).toBe(`${seen} ${seen === 1 ? 'mark' : 'marks'} left`);
};

async function paste(text: string) {
  await press('Check your own alert');
  await act(() => {
    const box = $<HTMLTextAreaElement>('#paste') as HTMLTextAreaElement;
    box.value = text;
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(() => {
    $('.entry form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

/** Opens each mark that waits for a decision and says it is fine. */
async function letAllStand() {
  for (let k = 0; k < 20 && !shown().startsWith('No marks'); k++) {
    if (!button('This is fine')) await press('Next mark');
    await press('This is fine');
    agree();
  }
  expect(hidden()).toBe('0 marks left');
}

async function fillBlank(word: string) {
  for (let k = 0; k < 20 && !$('.slot input'); k++) await press('Next mark');
  await act(() => {
    const box = $<HTMLInputElement>('.slot input') as HTMLInputElement;
    box.value = word;
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(() => {
    $('.slot input')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
}

const BLANK = 'FLOOD ALERT: heavy rain in [DISTRICT]. Stay safe';
const tabs = () => all('.tabs button');

beforeEach(async () => {
  sessionStorage.clear();
  localStorage.clear();
  // The test page has no font loading and no layout. The pencil lines need both, these lines need neither.
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: Object.assign(new EventTarget(), { ready: Promise.resolve(), load: async () => [] }),
  });
  globalThis.scrollTo = () => {};
  document.body.innerHTML = '<div id="app"></div>';
  Element.prototype.scrollIntoView = () => {};
  await act(() => render(h(App, {}), $('#app') as HTMLElement));
});
afterEach(() => act(() => render(null, $('#app') as HTMLElement)));

describe('the line that says how many marks are left', () => {
  it('speaks after a repair, with the number that is on the page', async () => {
    await paste(BLANK);
    expect(hidden()).toBe('');
    await fillBlank('Patna');
    expect(hidden()).toMatch(/^\d+ marks? left$/);
    agree();
  });

  it('does not carry "0 marks left" over to the next alert', async () => {
    await paste(BLANK);
    await fillBlank('Patna');
    await letAllStand();
    await paste(BLANK);
    expect(shown()).toMatch(/^[1-9]\d* to look at/);
    expect(document.body.textContent?.includes('0 marks left')).toBe(false);
    expect(hidden()).toBe('');
  });

  it('counts again when a repair is undone', async () => {
    await paste(BLANK);
    await fillBlank('Patna');
    await letAllStand();
    await press('Undo the last repair');
    expect(shown()).toMatch(/^[1-9]\d* to look at/);
    expect(document.body.textContent?.includes('0 marks left')).toBe(false);
    expect(hidden()).toMatch(/^[1-9]\d* marks? left$/);
    agree();
  });

  it('does not follow the reader to another language of the alert', async () => {
    await letAllStand();
    await act(() => tabs()[1]?.click());
    expect(shown()).toMatch(/^[1-9]\d* to look at/);
    expect(document.body.textContent?.includes('0 marks left')).toBe(false);
    await press('Side by side');
    expect(hidden()).toBe('');
    await act(() => tabs()[0]?.click());
    agree();
  });

  it('is said in the language of the page', async () => {
    await letAllStand();
    await press('हिन्दी');
    expect(document.body.textContent?.includes('marks left')).toBe(false);
    expect(hidden()).toBe('0 निशान बाक़ी');
  });
});

describe('the line that says what a button did', () => {
  it('does not call an alert copied after it has changed', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => {} },
    });
    await paste(BLANK);
    await fillBlank('Patna');
    await press('Copy the text');
    await act(async () => {});
    const said = () => $('.saidhere')?.textContent;
    expect(said()).toBe('Copied, marked DRAFT');
    await press('Undo the last repair');
    expect(said()).toBe('');
    await fillBlank('Gaya');
    expect(said()).toBe('');
  });
});
