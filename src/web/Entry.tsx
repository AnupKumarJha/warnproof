/** The blank sheet where a person puts their own alert. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { type InterfaceLanguage, languageName } from '../core/index.ts';
import type { ExampleId } from './examples.ts';
import type { Words } from './i18n.ts';

const TEXT_LANGUAGES = [
  'en',
  'hi',
  'bn',
  'gu',
  'kn',
  'ml',
  'mr',
  'or',
  'pa',
  'ta',
  'te',
  'ur',
  'es',
  'fr',
  'ar',
  'pt',
];

interface Props {
  t: Words;
  language: InterfaceLanguage;
  start: string;
  /** Why the last attempt could not be read. */
  problem: string;
  onRead: (input: string | Uint8Array, language?: string) => void;
  onExample: (id: ExampleId) => void;
  onBack: () => void;
}

export function Entry({ t, language, start, problem, onRead, onExample, onBack }: Props) {
  const [text, setText] = useState(start);
  const [tag, setTag] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => box.current?.focus(), []);
  const plain = text.trim() !== '' && !/^\s*</.test(text);
  const examples: [ExampleId, string, string][] = [
    ['landslide', t.exInvented, t.exInventedAbout],
    ['flood', t.exFlood, t.exFloodAbout],
    ['hindi', t.exHindi, t.exHindiAbout],
  ];
  return (
    <div class="entry">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onRead(text, plain && tag ? tag : undefined);
          else box.current?.focus();
        }}
      >
        <label for="paste">{t.paste}</label>
        {problem && (
          <p class="problem" role="alert">
            {language === 'hi' && <span>{t.english} </span>}
            <span lang="en">{problem}</span>
          </p>
        )}
        <textarea
          id="paste"
          ref={box}
          rows={9}
          spellcheck={false}
          dir="auto"
          value={text}
          aria-describedby="private"
          onInput={(e) => setText(e.currentTarget.value)}
        />
        <p id="private">{t.pasteHint}</p>
        {plain && (
          <label class="choose">
            {t.plainIs}
            <select value={tag} onChange={(e) => setTag(e.currentTarget.value)}>
              <option value="">{t.guess}</option>
              {TEXT_LANGUAGES.map((l) => (
                <option value={l} key={l}>
                  {languageName(l, language)}
                </option>
              ))}
            </select>
          </label>
        )}
        <div class="buttons">
          <button type="submit" class="main" aria-disabled={!text.trim()} aria-describedby="first">
            {t.check}
          </button>
          <button type="button" onClick={onBack}>
            {t.back}
          </button>
          <span id="first">{text.trim() ? '' : t.first}</span>
        </div>
      </form>
      <div class="other">
        <div class="buttons filepick">
          <label class="button">
            <input
              type="file"
              class="vh"
              accept=".cap,.xml,.txt,application/cap+xml,application/xml,text/xml,text/plain"
              onChange={async (e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (file) onRead(new Uint8Array(await file.arrayBuffer()));
              }}
            />
            {t.file}
          </label>
          <span>{t.drop}</span>
        </div>
        <h2>{t.examples}</h2>
        <ul class="examples">
          {examples.map(([id, name, about]) => (
            <li key={id}>
              <button type="button" onClick={() => onExample(id)}>
                {name}
              </button>
              <span>{about}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
