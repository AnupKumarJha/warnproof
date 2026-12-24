/** Reads the message aloud, only with voices stored on the device. Other voices send the words to a company. */
import { useEffect, useState } from 'preact/hooks';
import { type InterfaceLanguage, languageName } from '../../core/index.ts';
import type { Words } from '../i18n.ts';

function localVoice(tag: string): SpeechSynthesisVoice | undefined {
  const [primary = ''] = tag.toLowerCase().split('-');
  const voices = speechSynthesis
    .getVoices()
    .filter((v) => v.localService && v.lang.toLowerCase().split(/[-_]/)[0] === primary);
  return voices.find((v) => v.lang.toLowerCase().replace('_', '-') === tag.toLowerCase()) ?? voices[0];
}

interface Props {
  text: string;
  tag: string;
  t: Words;
  language: InterfaceLanguage;
}

export function Listen({ text, tag, t, language }: Props) {
  const [reading, setReading] = useState(false);
  const [missing, setMissing] = useState(false);
  const able = typeof speechSynthesis !== 'undefined';
  useEffect(() => {
    if (!able) return;
    // The first call makes the browser fetch its list of voices, so that it is ready when the button is pressed.
    speechSynthesis.getVoices();
    setMissing(false);
    setReading(false);
    return () => speechSynthesis.cancel();
  }, [text, tag]);
  if (!able) return null;

  const start = () => {
    if (reading) {
      speechSynthesis.cancel();
      setReading(false);
      return;
    }
    const voice = localVoice(tag);
    setMissing(!voice);
    if (!voice) return;
    const words = new SpeechSynthesisUtterance(text);
    words.voice = voice;
    words.lang = voice.lang;
    words.onend = () => setReading(false);
    words.onerror = () => setReading(false);
    setReading(true);
    speechSynthesis.speak(words);
  };
  return (
    <div class="listen">
      <button type="button" onClick={start}>
        {reading ? t.stop : t.listen}
      </button>
      <span role="status">{missing ? t.noVoice(languageName(tag, language)) : ''}</span>
    </div>
  );
}
