// The one place that knows what compareRewrite of src/core gives back. It is not among the files with a fingerprint, because the check was
// still being built when the rule was written. If the check changes its shape, only this file is fitted to it, on invented replies, and
// committed before the check sees the first real one. Nothing in the main results comes from here: they come from the readers.
//
// marks(request, alert, official, reply) gives a list of { fact, verdict, official, rewrite }:
//   fact      'level' | 'end' | 'start' | 'time' (any other time) | 'place' | 'number' | 'advice' | 'phone'
//   verdict   'kept' | 'less exact' | 'left out' | 'changed' | 'not in the official text'
// The check gets the official text exactly as the models did, the whole reply, its language, and the time at which the alert was sent.
const FACT = {
  level: 'level',
  end: 'end',
  start: 'start',
  time: 'time',
  place: 'place',
  amount: 'number',
  advice: 'advice',
  contact: 'phone',
};
const words = (spans) => spans.map((s) => s.text).join(' | ');

export async function marks(request, alert, official, reply) {
  const { compareRewrite } = await import(process.env.REWRITES_CHECK ?? '../../lib/index.js');
  if (!compareRewrite) throw new Error('the check does not exist yet, or npm run build:lib has not run');
  const language = request === 'A' ? 'en' : 'es';
  const report = compareRewrite(official, reply, { language, officialLanguage: 'en', sent: alert.sent });
  return report.facts.map((f) => {
    if (!FACT[f.kind]) throw new Error(`a fact that the-check.mjs does not know: ${f.kind}`);
    return { fact: FACT[f.kind], verdict: f.outcome, official: words(f.official), rewrite: words(f.rewrite) };
  });
}
