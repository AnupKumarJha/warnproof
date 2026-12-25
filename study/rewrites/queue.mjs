// Works through a list of calls: a few at a time for each maker, in the order given. run.mjs and read.mjs use it.
// A job is { model, file, prompt, accept? }. The first reply is kept word for word in file.reply.txt and never asked for again.
// A call stopped by a provider's safeguard leaves file.blocked.txt and is not sent again. A call that brings back nothing for a technical
// reason is listed in RAW/technical-failures.txt and sent again, at most four times; then that maker's queue stops until the next start.
// The output of every call stays in RAW: nothing there is ever written over.
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { call, folder, MAKERS, versions } from './call.mjs';

const AT_ONCE = 4; // for each maker
const WAIT = Number(process.env.REWRITES_WAIT ?? 20_000);

export async function work(jobs, rawFolder) {
  const raw = resolve(rawFolder);
  if (!relative(resolve(import.meta.dirname, '../..'), raw).startsWith('..'))
    throw new Error('RAW must lie outside the repository');
  mkdirSync(raw, { recursive: true });
  const replyOf = (job) => join(folder, `${job.file}.reply.txt`);
  const blockedOf = (job) => join(folder, `${job.file}.blocked.txt`);
  const open = jobs.filter((job) => !existsSync(replyOf(job)) && !existsSync(blockedOf(job)));
  console.log(`${jobs.length} calls, ${open.length} still to make`);
  const save = (path, text) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  };
  const note = (when) =>
    appendFileSync(join(raw, 'versions.txt'), `${new Date().toISOString()} ${when}: ${versions()}\n`);
  note('start');
  const stopped = new Set();
  let done = 0;

  /** Says whether the job is finished; false means: try again. */
  async function once(job, attempt) {
    let kept = join(raw, `${job.file}.json`);
    for (let i = 2; existsSync(kept); i++) kept = join(raw, `${job.file}.call-${i}.json`);
    try {
      const { reply, tools } = await call(job.model, job.prompt, kept);
      const wrong = job.accept?.(reply);
      if (wrong) throw new Error(`not the form that was asked for: ${wrong}`);
      save(replyOf(job), reply);
      if (tools.length)
        appendFileSync(join(raw, 'tools-asked-for.txt'), `${job.file}: ${tools.join(', ')}\n`);
      console.log(
        `${++done} ${job.file} ${reply.length} characters${tools.length ? ` ASKED FOR ${tools}` : ''}`,
      );
      return true;
    } catch (e) {
      if (e.blocked) {
        save(blockedOf(job), e.blocked);
        console.log(`${job.file} BLOCKED by the provider's safeguard, not repeated`);
        return true;
      }
      const line = `${new Date().toISOString()} ${job.file} ${job.model} call ${attempt}: ${e.message.replaceAll('\n', ' ')}`;
      appendFileSync(join(raw, 'technical-failures.txt'), `${line}\n`);
      console.log(line);
      if (attempt === 5 || e.halt) stopped.add(MAKERS.find((m) => job.model.startsWith(m)));
      return false;
    }
  }
  async function hand(maker) {
    while (!stopped.has(maker)) {
      const at = open.findIndex((j) => j.model.startsWith(maker));
      if (at < 0) return;
      const [job] = open.splice(at, 1);
      for (let attempt = 1; !stopped.has(maker) && !(await once(job, attempt)); attempt++)
        await new Promise((go) => setTimeout(go, WAIT * attempt));
    }
  }
  await Promise.all(MAKERS.flatMap((maker) => Array.from({ length: AT_ONCE }, () => hand(maker))));
  note('end');
  console.log(
    stopped.size
      ? `STOPPED: ${[...stopped]}. Look at technical-failures.txt, then start again.`
      : 'every call has a reply or was blocked',
  );
}
