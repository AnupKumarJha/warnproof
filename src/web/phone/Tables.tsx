/** The same message with the alphabet table that the text message standard has for ten languages. */
import { useState } from 'preact/hooks';
import type { Part, PhoneView, TableSms } from '../../core/index.ts';
import type { Words } from '../i18n.ts';

/** Numbers of the tables in 3GPP TS 23.038, Annex A. */
const NUMBER: Record<string, number> = {
  bn: 4,
  gu: 5,
  hi: 6,
  kn: 7,
  ml: 8,
  or: 9,
  pa: 10,
  ta: 11,
  te: 12,
  ur: 13,
};

/** Written in English, because it goes to an engineer at a network. */
function providerNote(phone: PhoneView, table: TableSms, name: string): string {
  const number = NUMBER[table.language];
  return [
    `Question about ${name} text messages`,
    '',
    `3GPP TS 23.038, clause 6.2.1.2 and Annex A, defines national language shift tables. ${name} is language ${number}.`,
    'A message says which table it uses in its user data header: information element 24 hex (single shift) and 25 hex (locking shift), 3GPP TS 23.040.',
    '',
    `One of our warnings takes ${phone.sms.parts.length} messages in UCS-2 today. With ${table.locking && table.single ? 'both tables' : 'the table'} it would take ${table.parts.length}.`,
    '',
    `1. Does your network carry messages that use language ${number}?`,
    '2. Does your gateway let us set these information elements?',
    '3. Can we test it together, first on the oldest phones in use, before any real warning is sent this way?',
    '',
    'A phone without the table would show wrong letters.',
    '',
    'Counted with Warnproof, https://warnproof.vercel.app',
  ].join('\n');
}

function Strip({ label, parts }: { label: string; parts: readonly Part[] }) {
  return (
    <div class="strip">
      <p>
        {label}: <b>{parts.length}</b>
      </p>
      <div aria-hidden="true">
        {parts.map((p, k) => (
          <span key={p.from} style={{ '--k': k }}>
            <i style={{ width: `${(100 * p.used) / p.room}%` }} />
          </span>
        ))}
      </div>
    </div>
  );
}

export function Tables({
  phone,
  table,
  name,
  t,
}: {
  phone: PhoneView;
  table: TableSms;
  name: string;
  t: Words;
}) {
  const [open, setOpen] = useState(false);
  // Kept with the phone text it is about, so that "Copied" goes when another message is on the screen.
  const [told, setTold] = useState<{ text: string; copied: boolean }>();
  const today = phone.sms.parts.length;
  // One message leaves 160 characters less the header that names the tables. TS 23.038 prints 155 and 152.
  const room = table.locking && table.single ? 152 : 155;
  const copy = () =>
    navigator.clipboard.writeText(providerNote(phone, table, name)).then(
      () => setTold({ text: phone.text, copied: true }),
      () => setTold({ text: phone.text, copied: false }),
    );
  const said = told?.text !== phone.text ? '' : told.copied ? t.copied.split(',')[0] : t.copyFailed;
  return (
    <section class="tables">
      <h2>{t.tablesTitle(today, table.parts.length, name)}</h2>
      <p>{t.tablesAbout(name, room)}</p>
      <p>{t.tablesAsk}</p>
      <div class="buttons">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t.hideHow : t.showHow}
        </button>
        <button type="button" onClick={copy}>
          {t.copyProvider}
        </button>
        <span role="status">{said}</span>
      </div>
      {open && (
        <div class="how">
          <Strip label={t.today} parts={phone.sms.parts} />
          <Strip label={t.withTable} parts={table.parts} />
          <h3>{t.unsettled}</h3>
          {t.unsettledText.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}
    </section>
  );
}
