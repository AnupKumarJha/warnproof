/**
 * The rules on 480 real rewrites and translations by six AI models (study/rewrites), of which two AI readers and a third found 17 with a wrong time,
 * number or place. What counts as a mark is what counted in the study: a level, a time, a number or a place that is called
 * changed or not in the official text. The Spanish words for the level do not count, because the study called none of them wrong.
 */
import { compareRewrite, type Fact } from '../core/index.ts';

interface AiRewrites {
  alerts: { n: string; sent: string; text: string }[];
  replies: { request: string; n: string; model: string; wrong: boolean; text: string }[];
}
export interface AiCase {
  request: string;
  n: string;
  model: string;
  wrong: boolean;
  marks: Fact[];
}
const load = async (): Promise<AiRewrites> =>
  (await import('../../data/rewrite/ai-rewrites.json')).default as AiRewrites;

let run: Promise<AiCase[]> | undefined;
export const aiRun = (): Promise<AiCase[]> => {
  run ??= load().then(({ alerts, replies }) => {
    const by = new Map(alerts.map((a) => [a.n, a]));
    return replies.map(({ request, n, model, wrong, text }) => {
      const { sent, text: official } = by.get(n) as AiRewrites['alerts'][number];
      const language = request === 'A' ? 'en' : 'es';
      const { facts } = compareRewrite(official, text, { language, officialLanguage: 'en', sent });
      const marks = facts.filter(
        (f) =>
          !['contact', 'advice'].includes(f.kind) &&
          (request === 'A' || f.kind !== 'level') &&
          ['changed', 'not in the official text'].includes(f.outcome),
      );
      return { request, n, model, wrong, marks };
    });
  });
  return run;
};
