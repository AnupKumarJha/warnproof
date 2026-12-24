/** Two or more languages of one alert, next to each other, so that a person can compare them. */

import type { InterfaceLanguage } from '../../core/index.ts';
import { type Info, momentName, type PhoneView } from '../../core/index.ts';
import type { Words } from '../i18n.ts';

interface Props {
  infos: readonly Info[];
  phones: readonly PhoneView[];
  names: readonly string[];
  /** Numbers that are in one language and not in the other, as the check found them. */
  differ: readonly string[];
  /** Some languages seem to be about something else, so the checks did not compare them. */
  apart: boolean;
  t: Words;
  language: InterfaceLanguage;
}

export function Compare({ infos, phones, names, differ, apart, t, language }: Props) {
  const rows: [string, (k: number) => string, boolean][] = [
    [t.onPhone, (k) => phones[k]?.text ?? '', true],
    [t.todo, (k) => infos[k]?.instruction ?? '', true],
    [t.area, (k) => infos[k]?.areas.map((a) => a.desc).join('; ') ?? '', true],
    [
      t.ends,
      (k) => {
        const end = infos[k]?.expires;
        return end ? momentName(end, language) : '';
      },
      false,
    ],
  ];
  return (
    <div class="compare">
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a table that scrolls sideways must be reachable by keyboard */}
      <section class="scroll" tabIndex={0} aria-label={t.side}>
        <table>
          <thead>
            <tr>
              <td />
              {names.map((name, k) => (
                <th scope="col" key={infos[k]?.index}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, value, words]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {infos.map((info, k) => (
                  <td
                    key={info.index}
                    lang={words ? info.language : undefined}
                    dir={words ? 'auto' : undefined}
                  >
                    {value(k) || <span class="hole">{t.empty}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {differ.map((line) => (
        <p class="pencil" key={line}>
          {line}
        </p>
      ))}
      <p>{apart ? t.apart : t.sideAbout}</p>
    </div>
  );
}
