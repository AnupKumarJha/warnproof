/** Where the message ends up: three screens, the count, and the alphabet table that few people know about. */
import { useState } from 'preact/hooks';
import type { InterfaceLanguage } from '../../core/index.ts';
import {
  countBroadcast,
  countSms,
  type Info,
  languageName,
  type PhoneSource,
  type PhoneView,
} from '../../core/index.ts';
import { Marked } from '../galley/Marked.tsx';
import type { Words } from '../i18n.ts';
import { Keypad } from './Keypad.tsx';
import { Listen } from './Listen.tsx';
import { Tables } from './Tables.tsx';

type Screen = 'keypad' | 'smart' | 'cell';

interface Props {
  phone: PhoneView;
  info: Info;
  source: PhoneSource;
  onSource: (source: PhoneSource) => void;
  plain: boolean;
  t: Words;
  language: InterfaceLanguage;
}

function Smartphone({ phone, info, t }: { phone: PhoneView; info: Info; t: Words }) {
  return (
    <div class="slab">
      <div class="bubble" lang={info.language} dir="auto">
        {phone.text ? (
          <Marked text={phone.text} spots={[]} cuts={phone.sms.parts} cutLabel={t.cut} />
        ) : (
          <i>{t.nothing}</i>
        )}
      </div>
    </div>
  );
}

function Broadcast({ phone, info, t }: { phone: PhoneView; info: Info; t: Words }) {
  const given = (name: string) => info.parameters.find((p) => p[0] === name && p[1])?.[1];
  const [short, long] = [given('CMAMtext'), given('CMAMlongtext')];
  const boxes: { title: string; text: string; count?: string }[] =
    short || long
      ? [
          ...(short
            ? [{ title: t.shortText, text: short, count: t.of(countSms(short).characters, 90) }]
            : []),
          ...(long ? [{ title: t.longText, text: long, count: t.of(countSms(long).characters, 360) }] : []),
        ]
      : [{ title: '', text: phone.text }];
  const { pages, encoding } = countBroadcast(phone.text);
  return (
    <>
      {phone.text && <p class="count">{t.pages(pages.length, encoding === 'GSM-7' ? 93 : 41)}</p>}
      <div class="slab dark">
        {boxes.map((b) => (
          <div key={b.title}>
            {b.title && (
              <p class="boxnote">
                {b.title}. {b.count}
              </p>
            )}
            <div class="alertbox">
              <p>
                <svg viewBox="0 0 24 22" aria-hidden="true">
                  <path d="M12 2L23 21H1Z M12 9v6 M12 17.6v.4" />
                </svg>
                {t.warning}
              </p>
              <p lang={info.language} dir="auto" class="said">
                {b.text || <i>{t.nothing}</i>}
              </p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** The characters that cost the room, only when most of the text would have fitted the plain alphabet. */
function alphabet(phone: PhoneView, t: Words): string {
  if (phone.sms.encoding === 'GSM-7') return t.plainAlphabet;
  const chars = [...new Set(phone.sms.forcing.map((f) => f.char))];
  return chars.length <= 4 && phone.sms.forcing.length * 4 < phone.sms.characters
    ? t.forced(chars.join(' '))
    : t.wideAlphabet;
}

export function Phone({ phone, info, source, onSource, plain, t, language }: Props) {
  const [screen, setScreen] = useState<Screen>('keypad');
  const names: Record<Screen, string> = { keypad: t.keypad, smart: t.smart, cell: t.cell };
  const showing = phone.source.startsWith('CMAM')
    ? t.sourceUs
    : phone.source === 'headline'
      ? t.sourceHeadline
      : phone.source === 'headline+instruction'
        ? t.sourceBoth
        : t.sourceOther;
  const canChoose =
    !plain && info.headline !== '' && info.instruction !== '' && !phone.source.startsWith('CMAM');
  return (
    <aside class="ends-up">
      <fieldset class="screens">
        <legend class="vh">{t.phoneTabs}</legend>
        {(Object.keys(names) as Screen[]).map((s) => (
          <button type="button" key={s} aria-pressed={screen === s} onClick={() => setScreen(s)}>
            {names[s]}
          </button>
        ))}
      </fieldset>
      {screen !== 'cell' && (
        <p class="count">
          <b>{t.count(phone.text ? phone.sms.parts.length : 0, phone.sms.characters)}</b>{' '}
          {phone.text && alphabet(phone, t)}
        </p>
      )}
      {screen === 'keypad' && <Keypad phone={phone} t={t} />}
      {screen === 'smart' && <Smartphone phone={phone} info={info} t={t} />}
      {screen === 'cell' && <Broadcast phone={phone} info={info} t={t} />}
      <div class="under">
        {canChoose ? (
          <label class="choose">
            {t.showing}
            <select
              value={source === 'headline+instruction' ? 'headline+instruction' : 'headline'}
              onChange={(e) => onSource(e.currentTarget.value as PhoneSource)}
            >
              <option value="headline">{t.sourceHeadline}</option>
              <option value="headline+instruction">{t.sourceBoth}</option>
            </select>
          </label>
        ) : (
          !plain && (
            <p class="caption">
              {t.showing} {showing}
              {language === 'hi' ? '।' : '.'} {phone.source.startsWith('CMAM') ? '' : t.sourceAbout}
            </p>
          )
        )}
        {screen === 'keypad' && <p class="caption">{t.caption}</p>}
        {phone.text && <Listen text={phone.text} tag={info.language} t={t} language={language} />}
      </div>
      {phone.withTables && (
        <Tables
          phone={phone}
          table={phone.withTables}
          name={languageName(phone.withTables.language, language)}
          t={t}
        />
      )}
    </aside>
  );
}
