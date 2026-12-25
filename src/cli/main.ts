/** `warnproof [file ...] [-]`, `warnproof rewrite` and `warnproof names`: a thin layer that reads bytes, calls the library and prints. */
import { closeSync, openSync, readSync, statSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  askSecondReader,
  compareRewrite,
  levelWords,
  type PhoneSource,
  proofread,
  SPANISH_WORDS,
  version,
} from '../core/index.ts';
import { LIMITS } from '../core/xml.ts';
import { checkFiles, namesData, namesExitCode, namesReport } from './names.ts';
import { asData, exitCode, report } from './report.ts';
import { rewriteData, rewriteExitCode, rewriteReport, unreadable } from './rewrite.ts';

const HELP = `warnproof ${version}: proofread a disaster alert before it is sent

Usage
  warnproof [options] file ...      CAP 1.2 XML or plain text
  warnproof [options] -             read standard input
  warnproof rewrite [options] alert story
                                    did the alert survive your rewrite? The
                                    first file is the official alert (CAP or
                                    text), the second what you will publish.
                                    One of them may be -
  warnproof rewrite --ask alert story
                                    print a question about the two texts for a
                                    second AI. Nothing is sent
  warnproof names [options] file ...
                                    are the names of US weather alerts in your
                                    program or list still in use? Files named
                                    together count as one program

Options
  --json                            machine-readable result
  --text                            treat input as plain text
  --lang CODE                       the language of plain text, for example hi
                                    (with "rewrite": the language of the story)
  --phone headline|headline+instruction
                                    which words go to the phone
  --words WARNING,WATCH,ADVISORY    with "rewrite": your own Spanish words for
                                    the levels, for example
                                    advertencia,vigilancia,aviso
  --hindi                           explain in Hindi (machine-drafted)
  --strict                          also fail on "ask" marks
  --help, --version

Exit codes
  0  nothing to mend
  1  something to mend, or a broken file
  2  the input could not be read, or wrong usage
With "rewrite", 1 means that something was changed or added. With "names", 1 means
that an old name is there and the new one is not.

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
        ask: { type: 'boolean' },
        words: { type: 'string' },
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

/** For the two commands that need all their files: the first that cannot be read ends them. */
function readAll(names: string[]): Uint8Array[] {
  return names.map((name) => {
    try {
      return read(name);
    } catch (error) {
      if (error instanceof Unreadable) throw new Unreadable(`${shownAs(name)}: ${error.message}`);
      throw error;
    }
  });
}
const shownAs = (name: string) => (name === '-' ? 'standard input' : name);

type Values = ReturnType<typeof options>['values'];
function refuse(command: string, values: Values, ...given: ('phone' | 'text' | 'lang' | 'ask' | 'words')[]) {
  const wrong = given.find((o) => values[o]);
  if (wrong) throw new Unreadable(`--${wrong} does not go with "${command}".`);
}

/** `warnproof names alerts.py names.txt` */
function names(files: string[], values: Values): number {
  if (!files.length || files.filter((f) => f === '-').length > 1)
    throw new Unreadable('Name the files: warnproof names alerts.py');
  refuse('names', values, 'phone', 'text', 'lang', 'ask', 'words');
  const texts = readAll(files);
  const reports = checkFiles(
    files.map((name, k) => ({ file: shownAs(name), text: new TextDecoder().decode(texts[k]) })),
  );
  const language = values.hindi ? 'hi' : 'en';
  console.log(
    values.json ? JSON.stringify(namesData(reports, language), null, 2) : namesReport(reports, language),
  );
  return namesExitCode(reports, values.strict);
}

/** `warnproof rewrite alert.cap story.txt` */
function rewrite(files: string[], values: Values): number {
  const [official, story] = files;
  if (files.length !== 2 || !official || !story || (official === '-' && story === '-'))
    throw new Unreadable('Name two files: warnproof rewrite alert.cap story.txt');
  refuse('rewrite', values, 'phone', 'text');
  const words = values.words === undefined ? undefined : levelWords(values.words);
  if (values.words !== undefined && !words)
    throw new Unreadable(
      `--words takes three different words for Warning, Watch and Advisory, with commas between them. It knows: ${SPANISH_WORDS.join(', ')}.`,
    );
  const bytes = readAll(files) as [Uint8Array, Uint8Array];
  const language = values.hindi ? 'hi' : 'en';
  const result = compareRewrite(bytes[0], new TextDecoder().decode(bytes[1]), {
    ...(values.lang ? { language: values.lang } : {}),
    ...(words ? { words } : {}),
  });
  const shown = files.map(shownAs) as [string, string];
  if (unreadable(result)) {
    const why = result.official.text ? 'There are no words in it.' : result.official.faults[0]?.message;
    throw new Unreadable(`${shown[result.official.text ? 1 : 0]}: ${why ?? 'There are no words in it.'}`);
  }
  if (values.ask) {
    process.stdout.write(askSecondReader(result.official.text, result.rewrite.text));
    return 0;
  }
  console.log(
    values.json
      ? JSON.stringify(rewriteData(...shown, result, language), null, 2)
      : rewriteReport(...shown, result, language),
  );
  return rewriteExitCode(result, values.strict);
}

function main(): number {
  const { values, positionals } = options();
  if (values.help || values.version) {
    console.log(values.help ? HELP : version);
    return 0;
  }
  if (positionals[0] === 'rewrite') return rewrite(positionals.slice(1), values);
  if (positionals[0] === 'names') return names(positionals.slice(1), values);
  const files = positionals.length ? positionals : process.stdin.isTTY ? [] : ['-'];
  if (!files.length) {
    console.error(HELP);
    return 2;
  }
  if (values.ask) throw new Unreadable('--ask goes with "rewrite".');
  if (values.words !== undefined) throw new Unreadable('--words goes with "rewrite".');
  const phone = phoneSource(values.phone);
  const language = values.hindi ? 'hi' : 'en';
  const results: ReturnType<typeof asData>[] = [];
  let worst = 0;
  let printed = 0;
  for (const name of files) {
    const shown = shownAs(name);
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
    console.log(JSON.stringify(files.length === 1 ? results[0] : results, null, 2));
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
