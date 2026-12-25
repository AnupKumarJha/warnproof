// @vitest-environment happy-dom
/** The rewrite page as a person uses it: paste, compare, go back. */
import { act } from 'preact/test-utils';
import { beforeAll, expect, it } from 'vitest';

const official = 'High Wind Warning until 4 PM CST Friday.\n\nWind gusts up to 60 mph in Dunn County.';
const rewrite = 'High wind watch until 4 p.m. Friday in Dunn County.';
const one = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector) as T;
const put = (id: string, text: string) =>
  act(() => {
    one<HTMLTextAreaElement>(id).value = text;
    one(id).dispatchEvent(new Event('input', { bubbles: true }));
  });
/** What a browser does when Back or Forward is pressed. */
const travel = (state: unknown) => act(() => void dispatchEvent(new PopStateEvent('popstate', { state })));

beforeAll(async () => {
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  document.body.innerHTML = '<div id="app"></div>';
  await act(() => import('../src/web/pages/rewrite.tsx').then(() => {}));
});

it('keeps both pasted texts when the Back button is pressed on the result', async () => {
  const before = history.length;
  await put('#official', official);
  await put('#yours', rewrite);
  await act(() => void one('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(one('.tallies').textContent).toContain('1 to mend');
  expect(history.length).toBe(before + 1);
  expect(history.state).toEqual({ shown: true });

  // The long texts are boxes that scroll, so the keyboard can reach them and hears what they are.
  const boxes = [...document.querySelectorAll('.words')];
  expect(boxes.map((b) => [b.getAttribute('tabindex'), b.getAttribute('aria-label')])).toEqual([
    ['0', 'What you are about to publish'],
    ['0', 'The official alert'],
  ]);

  await travel({ shown: false });
  expect(one('.tallies')).toBeNull();
  expect(one<HTMLTextAreaElement>('#official').value).toBe(official);
  expect(one<HTMLTextAreaElement>('#yours').value).toBe(rewrite);
  await travel({ shown: true });
  expect(one('.tallies').textContent).toContain('1 to mend');
});

it('checks a list of alert names as it is typed, and keeps the other two boxes out of it', async () => {
  await travel({ shown: false });
  expect(one('.names [role="status"]').textContent).toBe('');
  await put('#names', 'Excessive Heat Warning\nHeat Warning\nFlood Watch');
  expect(one('.names [role="status"]').textContent).toBe('1 to mend, 1 to ask yourself, 1 in use');
  const items = [...document.querySelectorAll('.names li')].map((li) => li.textContent);
  expect(items).toHaveLength(2);
  expect(items[0]).toContain('The Service now sends "Extreme Heat Warning"');
  expect(one<HTMLTextAreaElement>('#official').value).toBe(official);
});
