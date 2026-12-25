// @vitest-environment happy-dom
/** A link that carries the words of a desk: whoever opens it has a Spanish text held to them. */
import { act } from 'preact/test-utils';
import { expect, it, vi } from 'vitest';

const open = async (address: string) => {
  (window as unknown as { happyDOM: { setURL: (url: string) => void } }).happyDOM.setURL(address);
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  document.body.innerHTML = '<div id="app"></div>';
  vi.resetModules();
  await act(() => import('../src/web/pages/rewrite.tsx').then(() => {}));
  return document.querySelector('.oneline') as HTMLElement;
};
const used = (section: HTMLElement) => section.querySelector('.used q')?.textContent;

it('opens with the words in the address and leaves the rest of the address alone', async () => {
  const section = await open('http://localhost/rewrite?lang=en&words=Advertencia,vigilancia,aviso');
  expect(used(section)).toContain('Warning = advertencia, Watch = vigilancia, Advisory = aviso');
  expect(section.querySelector('.held')).not.toBeNull();
  // The desk that keeps this address has its boxes at the top. The case is for those who come without one.
  expect(document.querySelector('.case')).toBeNull();
  const stop = section.querySelector<HTMLButtonElement>('.held button');
  await act(() => stop?.click());
  expect(location.search).toBe('?lang=en');
});

it('passes over words that it cannot use', async () => {
  const section = await open('http://localhost/rewrite?words=aviso,aviso,<b>');
  expect(section.querySelector('.held')).toBeNull();
  expect(document.querySelector('.case')).not.toBeNull();
  expect(section.innerHTML).not.toContain('<b>');
});
