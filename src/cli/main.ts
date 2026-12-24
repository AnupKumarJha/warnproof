/** `warnproof [file ...] [-]`: a thin layer that reads bytes, calls the library and prints. */
import { closeSync, openSync, readSync, statSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { type PhoneSource, proofread, version } from '../core/index.ts';
import { LIMITS } from '../core/xml.ts';
import { asData, exitCode, report } from './report.ts';

const HELP = `warnproof ${version}: proofread a disaster alert before it is sent

Usage
  warnproof [options] file ...      CAP 1.2 XML or plain text
  warnproof [options] -             read standard input

Options
  --json                            machine-readable result
  --text                            treat input as plain text
  --lang CODE                       the language of plain text, for example hi
  --phone headline|headline+instruction
                                    which words go to the phone
  --hindi                           explain in Hindi (machine-drafted)
  --strict                          also fail on "ask" marks
  --help, --version

Exit codes
  0  nothing to mend
  1  something to mend, or a broken file
  2  the input could not be read, or wrong usage

A clean result is not permission to send. It does not check whether the forecast,
the place, the advice or the translation is right.`;

/** A mistake in how the tool was called, or a file it could not open. */
class Unreadable extends Error {}

const REASONS: Record<string, string> = {
  ENOENT: 'There is no such file.',
  EACCES: 'You do not have permission to read this file.',
};

/** At most one byte more than the library accepts, so that a huge or endless input cannot fill the memory. */
function read(name: string): Uint8Array {
  const buffer = Buffer.alloc(LIMITS.bytes + 1);
  let length = 0;
  let handle = 0;
  try {
    if (name !== '-') {
      if (statSync(name).isDirectory()) throw new Unreadable('This is a folder. Name a file.');
      handle = openSync(name, 'r');
    }
    while (length < buffer.length) {
      try {
        const got = readSync(handle, buffer, length, buffer.length - length, null);
        if (!got) break;
        length += got;
      } catch (error) {
        // A pipe that has nothing yet says so instead of waiting.
        const { code } = error as NodeJS.ErrnoException;
        if (code === 'EOF') break;
        if (code !== 'EAGAIN') throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
      }
    }
  } catch (error) {
    if (error instanceof Unreadable) throw error;
    const { code, message } = error as NodeJS.ErrnoException;
    throw new Unreadable(REASONS[code ?? ''] ?? message);
  } finally {
    if (handle) closeSync(handle);
  }
  return buffer.subarray(0, length);
}

function options() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        text: { type: 'boolean' },
        lang: { type: 'string' },
        phone: { type: 'string' },
        hindi: { type: 'boolean' },
        strict: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (error) {
    throw new Unreadable(`${(error as Error).message.split('. ')[0]}. Run "warnproof --help".`);
  }
}

function phoneSource(given: string | undefined): PhoneSource | undefined {
  if (given === undefined || given === 'headline' || given === 'headline+instruction') return given;
  throw new Unreadable('--phone takes "headline" or "headline+instruction".');
}

/** This computer's clock, written the way CAP writes a time. */
function localTime(d: Date): string {
  const ahead = -d.getTimezoneOffset();
  const two = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const wall = new Date(d.getTime() + ahead * 60_000).toISOString().slice(0, 19);
  return `${wall}${ahead > 0 ? '+' : '-'}${two(ahead / 60)}:${two(ahead % 60)}`;
}

function main(): number {
  const { values, positionals } = options();
  if (values.help || values.version) {
    console.log(values.help ? HELP : version);
    return 0;
  }
  const names = positionals.length ? positionals : process.stdin.isTTY ? [] : ['-'];
  if (!names.length) {
    console.error(HELP);
    return 2;
  }
  const phone = phoneSource(values.phone);
  const language = values.hindi ? 'hi' : 'en';
  const results: ReturnType<typeof asData>[] = [];
  let worst = 0;
  let printed = 0;
  for (const name of names) {
    const shown = name === '-' ? 'standard input' : name;
    try {
      const proof = proofread(read(name), {
        ...(values.text ? { as: 'text' } : {}),
        ...(values.lang ? { language: values.lang } : {}),
        ...(phone ? { phone } : {}),
        now: localTime(new Date()),
      });
      // Nothing at all to look at is not a broken alert: the input itself was not read.
      const empty = proof.reading.faults.some((f) => f.code === 'empty' || f.code === 'not-text');
      worst = Math.max(worst, empty ? 2 : exitCode(proof, values.strict));
      if (values.json) results.push(asData(shown, proof, language));
      else console.log(`${printed++ ? '\n' : ''}${report(shown, proof, language)}`);
    } catch (error) {
      if (!(error instanceof Unreadable)) throw error;
      console.error(`${shown}: ${error.message}`);
      worst = 2;
    }
  }
  if (values.json && results.length)
    console.log(JSON.stringify(names.length === 1 ? results[0] : results, null, 2));
  return worst;
}

// A reader such as `head` may stop listening early. That is not an error.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code !== 'EPIPE') throw error;
});

try {
  process.exitCode = main();
} catch (error) {
  console.error(
    error instanceof Unreadable ? error.message : `Warnproof failed: ${(error as Error).message}`,
  );
  process.exitCode = 2;
}
