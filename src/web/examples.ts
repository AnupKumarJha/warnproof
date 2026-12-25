/** The three alerts a visitor can open without having one. */
import files from '../../data/examples.json';

export type ExampleId = 'landslide' | 'flood' | 'hindi';

export async function exampleText(id: ExampleId): Promise<string> {
  if (id === 'landslide') return files['landslide.cap'];
  if (id === 'flood') return files['flash-flood.cap'];
  const { default: fcc } = await import('../../data/fcc-templates.json');
  const text = fcc.languages.find((l) => l.tag === 'hi')?.texts[fcc.templates.indexOf('Flash Flood Warning')];
  return text ?? '';
}

export const landslide = files['landslide.cap'];
