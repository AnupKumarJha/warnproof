// @vitest-environment happy-dom
/** The rewrite page as a person uses it: paste, compare, go back. */
import { act } from 'preact/test-utils';
import { beforeAll, expect, it } from 'vitest';
import { askForShort, askSecondReader } from '../src/core/index.ts';

const official = 'High Wind Warning until 4 PM CST Friday.\n\nWind gusts up to 60 mph in Dunn County.';
const rewrite = 'High wind watch until 4 p.m. Friday in Dunn County.';
const spanish = 'Aviso de viento fuerte en el condado de Dunn hasta las 4 p. m. del viernes.';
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

const press = (name: string, within = document.body) =>
  act(() => {
    const found = [...within.querySelectorAll('button')].find((b) => b.textContent === name);
    if (!found) throw new Error(`There is no button "${name}".`);
    found.click();
  });

it('opens with a real case that leads to its marks, and later gives its place to the texts', async () => {
  const quoted = [...document.querySelectorAll('.case q')].map((q) => q.textContent ?? '');
  await press('See what this page marks in it');
  expect(one('.tallies').textContent).toContain('2 to mend');
  const [yours, theirs] = [...document.querySelectorAll('.words')].map((b) => b.textContent ?? '');
  expect(theirs).toContain(quoted[0]);
  expect(yours).toContain(quoted[1]);
  const source = one('.caption');
  expect(source.textContent).toContain('Albuquerque');
  expect(source.textContent).toContain('An AI model wrote the short text for our study.');
  await press('Change the texts');
  expect(one<HTMLTextAreaElement>('#official').value).toContain('Extreme Cold Warning');
  expect(one('.case')).toBeNull();
});

it('keeps both pasted texts when the Back button is pressed on the result', async () => {
  const before = history.length;
  await put('#official', official);
  await put('#yours', rewrite);
  await act(() => void one('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(one('.tallies').textContent).toContain('1 to mend');
  expect(history.length).toBe(before + 1);
  expect(history.state).toEqual({ shown: true });

  // The rules overlook a lot, so the top of the result leads to the question for a second AI.
  await act(() => one('.lede button.link').click());
  expect(document.activeElement?.textContent).toBe('Let a second AI read it too');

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

it('holds a Spanish text to the words of the desk, and the address of the page keeps them', async () => {
  await travel({ shown: false });
  await put('#official', official);
  await put('#yours', spanish);
  await act(() => void one('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(one('.tallies').textContent).toContain('0 to mend');

  const swapped = [...document.querySelectorAll<HTMLElement>('.oneline .line')][1] as HTMLElement;
  expect(swapped.textContent).toContain('Warning = advertencia, Watch = vigilancia, Advisory = aviso');
  await press('Check Spanish by these words', swapped);
  expect(location.search).toBe('?words=advertencia,vigilancia,aviso');
  expect(one('.tallies').textContent).toContain('1 to mend');
  expect(one('.lede').textContent).toContain(
    'Held to your words: Warning = advertencia, Watch = vigilancia, Advisory = aviso.',
  );
  expect(one('.held').textContent).toContain('The address of the page keeps them');

  await press('Stop checking by them');
  expect(location.search).toBe('');
  expect(one('.held')).toBeNull();
  expect(one('.tallies').textContent).toContain('0 to mend');
});

it('takes other words too, but not one word for two levels', async () => {
  const pick = (k: number, word: string) =>
    act(() => {
      const select = [...document.querySelectorAll<HTMLSelectElement>('.three select')][
        k
      ] as HTMLSelectElement;
      select.value = word;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
  const other = one('.oneline details');
  await pick(2, 'vigilancia');
  expect(other.textContent).toContain('Choose three different words.');
  await pick(2, 'aviso');
  await press('Check Spanish by these words', other);
  expect(location.search).toBe('?words=alerta,vigilancia,aviso');
  await press('Stop checking by them');
});

it('gives the whole request with the alert, and the question for a second AI, to the clipboard', async () => {
  const kept: string[] = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: (text: string) => Promise.resolve(void kept.push(text)) },
  });
  await press('Copy the request with your alert');
  expect(kept[0]).toBe(
    `Translate this official weather alert into Spanish for a local news website. Always use these words for the level of an alert: Warning = aviso, Watch = vigilancia, Advisory = advertencia.\n\n${official}\n`,
  );
  await press('Copy the question');
  expect(kept[1]).toBe(
    askSecondReader(
      official,
      one<HTMLElement>('[aria-label="What you are about to publish"]').textContent ?? '',
    ),
  );
});

it('hands a desk without a text the request to its own AI, and says what to do with it', async () => {
  const kept: string[] = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: (text: string) => Promise.resolve(void kept.push(text)) },
  });
  await press('Change the texts');
  await put('#official', '');
  expect(one('.requests')).toBeNull();
  await put('#official', official);
  await put('#yours', '');
  await press('Short, in English');
  expect(kept[0]).toBe(askForShort(official));
  await act(async () => {}); // the clipboard answers a moment later
  expect(one('.requests [role="status"]').textContent).toContain('put what it writes into the box above');
  await press('In Spanish, with aviso, vigilancia, advertencia');
  expect(kept[1]).toContain(
    'Warning = aviso, Watch = vigilancia, Advisory = advertencia.\n\nHigh Wind Warning',
  );
  await put('#yours', spanish);
  await act(() => void one('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
});

it('shows each point of the second AI at its words, and doubts words that are not there', async () => {
  const status = () => one('.answer [role="status"]').textContent;
  expect(status()).toBe('');
  await put('#answer', '0');
  expect(status()).toBe('It found nothing. That does not make the text right.');
  await put('#answer', 'The text looks fine to me.');
  expect(status()).toContain('does not keep to the form');
  await put(
    '#answer',
    '2\nhasta las 4 p. m. del VIERNES | until 4 PM CST Friday | Only an example.\nhasta el sábado | until 4 PM CST Friday | Invented words.',
  );
  expect(status()).toBe('It raises 2 points. Read both texts there and decide yourself.');
  const [first, second] = [...document.querySelectorAll('.answer li')] as [HTMLElement, HTMLElement];
  expect([...first.querySelectorAll('mark')].map((m) => m.textContent)).toEqual([
    'hasta las 4 p. m. del viernes',
    'until 4 PM CST Friday',
  ]);
  expect(first.textContent).not.toContain('Doubt this point');
  expect(second.textContent).toContain('These words are not in your text. Doubt this point.');
});
