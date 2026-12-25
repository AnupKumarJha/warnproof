/** The strip above and below every page. */
import type { ComponentChildren } from 'preact';
import type { InterfaceLanguage } from '../core/index.ts';
import type { Words } from './i18n.ts';

type PageName = 'index' | 'rewrite' | 'rules' | 'proof' | 'snapshot';

interface Props {
  page: PageName;
  t: Words;
  language: InterfaceLanguage;
  onLanguage: () => void;
  action?: ComponentChildren;
  children: ComponentChildren;
}

export function Shell({ page, t, language, onLanguage, action, children }: Props) {
  const links = (
    <>
      {(
        [
          ['index', './', t.home],
          ['rewrite', './rewrite', t.rewrite],
          ['rules', './rules', t.rules],
          ['proof', './proof', t.proof],
          ['snapshot', './snapshot', t.snapshot],
        ] as const
      )
        .filter(([name]) => name !== 'index' || page !== 'index')
        .map(([name, href, label]) => (
          <a key={name} href={href} aria-current={name === page ? 'page' : undefined}>
            {label}
          </a>
        ))}
    </>
  );
  return (
    <>
      <header class="top">
        <a class="name" href="./">
          Warnproof
        </a>
        <p class="tag">{t.tagline}</p>
        <nav aria-label={t.nav}>{links}</nav>
        <button type="button" class="language" lang={language === 'en' ? 'hi' : 'en'} onClick={onLanguage}>
          {t.otherLanguage}
        </button>
        {action}
      </header>
      {children}
      <footer class="foot">
        <nav aria-label={`${t.nav} 2`}>
          {links}
          <a href="https://github.com/AnupKumarJha/warnproof">{t.source}</a>
        </nav>
        <p>{t.footPrivate}</p>
        <p>{t.footWho}</p>
        {t.footHindi && <p>{t.footHindi}</p>}
      </footer>
    </>
  );
}

/** Trim marks, registration crosses and the colour bar of a printer's sheet. */
export function PrinterMarks({ crosses = true }: { crosses?: boolean }) {
  return (
    <div class="printer" aria-hidden="true">
      <span class="bar">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
      {['tl', 'tr', 'bl', 'br'].map((c) => (
        <svg key={c} class={`trim ${c}`} aria-hidden="true" viewBox="0 0 20 20">
          <path d="M0 16.5H12M16.5 0V12" />
        </svg>
      ))}
      {(crosses ? ['left', 'right', 'foot'] : ['foot']).map((c) => (
        <svg key={c} class={`cross ${c}`} aria-hidden="true" viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="5.5" />
          <path d="M0 10H20M10 0V20" />
        </svg>
      ))}
    </div>
  );
}
