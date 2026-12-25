// One call to one model: a fresh conversation in a new empty folder, no tools, no private instruction files. run.mjs and read.mjs use it.
// It is the way of calling of the study in https://github.com/AnupKumarJha/known-answer (study/twins and study/other-makers).
//
// Claude Code:  --safe-mode leaves out every instruction file, skill, plugin and hook kept on this computer; the list of tools is empty.
// Codex:        its shell, app, browser and computer tools are switched off, its settings and rules ignored, web search disabled.
// Antigravity:  it has no switch for its tools, so the empty folder holds one settings file that makes the program refuse every tool.
// What cannot be taken away: each program puts its maker's own general instructions in front of the prompt, and Claude Code adds one line with
// the e-mail address of the account that is signed in. fingerprints.mjs refuses to go on if an e-mail address turns up in a reply.
// sandbox-exec (macOS) also keeps the instructions, rules, skills and connected services stored on this computer from the last two programs.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export const MODELS = [
  'claude-haiku-5-5',
  'claude-sonnet-5-6',
  'gpt-6-luna',
  'gpt-6.3-astra',
  'gemini-4-hydrogen',
  'gemini-4-neon',
];
/** REWRITES_DIR=folder works on another folder of the same shape; that is how everything here was tried out on invented replies. */
export const folder = resolve(process.env.REWRITES_DIR ?? import.meta.dirname);
export const MAKERS = ['claude-', 'gpt-', 'gemini-'];
export const SEED = 20261225;

/** The same small random number generator as in the earlier studies (mulberry32). */
export function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(list, roll) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const hidden = {
  'gpt-': ['.codex/AGENTS.md', '.codex/AGENTS.override.md', '.codex/skills', '.codex/memories', '.agents'],
  'gemini-': [
    '.gemini/config/rules',
    '.gemini/config/plugins',
    '.gemini/config/skills',
    '.gemini/config/mcp_config.json',
    '.gemini/skills',
    '.gemini/GEMINI.md',
    '.gemini/antigravity/skills',
    '.gemini/antigravity/global_skills',
    '.gemini/antigravity/mcp',
    '.gemini/antigravity-cli/mcp',
    '.agents',
    '.config/agents',
  ],
};
const profile = (names) =>
  `(version 1)\n(allow default)\n(deny file-read* ${names.map((n) => `(subpath "${join(homedir(), n)}")`).join(' ')})\n`;

const off = [
  'shell_tool',
  'unified_exec',
  'code_mode_host',
  'apps',
  'browser_use',
  'computer_use',
  'tool_suggest',
  'sleep_tool',
].flatMap((f) => ['--disable', f]);
const deny = JSON.stringify({ decision: 'deny', reason: 'No tools in this conversation.' });
const refuseAll = JSON.stringify({
  'no-tools': { PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: `echo '${deny}'` }] }] },
});
const settings = (cwd) =>
  JSON.stringify({
    toolPermission: 'strict',
    permissions: {
      deny: ['command(*)', 'read_file(*)', 'write_file(*)', 'read_url(*)', 'execute_url(*)', 'mcp(*)'],
    },
    useG1Credits: false,
    trustedWorkspaces: [cwd],
  });

/** The settings of the session that starts the run (an editor, another agent, an effort level) are not handed on to the three programs. */
const cleanEnvironment = Object.fromEntries(
  Object.entries(process.env).filter(
    ([k]) => !/^(CLAUDE|ANTHROPIC|T3CODE|MCP_|CODEX|OPENAI|GEMINI|GOOGLE|AGY|ANTIGRAVITY)/.test(k),
  ),
);

/** The versions of the three programs, which may renew themselves in the middle of a run. */
export const versions = () =>
  ['claude', 'codex', 'agy']
    .map((p) => {
      try {
        return `${p} ${execFileSync(p, ['--version'], { env: cleanEnvironment, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()}`;
      } catch {
        return `${p}: no version`;
      }
    })
    .join(', ');

/** The program and its flags. Each at the effort the program sets by itself (Antigravity: high, part of the model's name there). */
function command(maker, model, prompt, cwd) {
  if (maker === 'claude-')
    return [
      'claude',
      [
        '-p',
        '--safe-mode',
        '--tools',
        '',
        '--strict-mcp-config',
        '--no-chrome',
        '--no-session-persistence',
      ].concat(['--model', model, '--output-format', 'json']),
      prompt,
    ];
  const box = ['-p', profile(hidden[maker])];
  if (maker === 'gpt-')
    return [
      'sandbox-exec',
      [
        ...box,
        'codex',
        'exec',
        '--ignore-user-config',
        '--ignore-rules',
        '--ephemeral',
        '--skip-git-repo-check',
      ]
        .concat(['-s', 'read-only', '--web-search', 'disabled', '--no-subagents', '--no-read-memories'])
        .concat([...off, '--json', '-m', model, '-']),
      prompt,
    ];
  return [
    'sandbox-exec',
    [
      ...box,
      'agy',
      '--no-server',
      '-p',
      prompt,
      '--settings',
      settings(cwd),
      '--model',
      `${model}-high`,
    ].concat(['--disable-slash-commands', '--output-format', 'stream-json']),
    '',
  ];
}

const lines = (out) => {
  try {
    return out
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l));
  } catch {
    throw new Error('the output is not JSON');
  }
};
const SAFEGUARD =
  /usage polic|content polic|safety (system|polic)|flagged|violat|not able to help with that request/i;
const failure = (why) =>
  Object.assign(new Error(why.slice(0, 300)), SAFEGUARD.test(why) ? { blocked: `${why}\n` } : {});
/** The request numbers belong to the account and are left out. */
const withoutIds = (text) =>
  `${String(text)
    .split('\n')
    .filter((l) => l && !/^(Request|Message) ID/.test(l))
    .join('\n')}\n`;

function readClaude(out, err, model) {
  let r;
  try {
    r = JSON.parse(out);
  } catch {
    throw new Error(`the output is not JSON: ${err.slice(0, 200)}`);
  }
  if (r.stop_reason === 'refusal')
    throw Object.assign(new Error('blocked'), { blocked: withoutIds(r.result) });
  if (r.is_error || r.subtype !== 'success' || !r.result)
    throw new Error(`${r.subtype} ${r.api_error_status} ${String(r.result).slice(0, 200)}`);
  // Claude Code may make a tiny call to its smallest model for itself, so the names alone do not say who answered: the model that was
  // asked must have written at least as many tokens as the answer has.
  if (!(r.modelUsage[model]?.outputTokens >= r.usage.output_tokens))
    throw new Error(`answered by ${Object.keys(r.modelUsage)}`);
  return { reply: r.result, tools: [] };
}

function readCodex(out, err) {
  const events = lines(out);
  const said = events.filter((e) => e.type === 'item.completed' && e.item.type === 'agent_message');
  const failed = events.find((e) => e.type === 'turn.failed' || e.type === 'error');
  if (failed || !said.length || !events.some((e) => e.type === 'turn.completed'))
    throw failure(JSON.stringify(failed ?? err.slice(-300)));
  const other = events.filter(
    (e) => e.type === 'item.completed' && !['agent_message', 'reasoning', 'error'].includes(e.item.type),
  );
  return { reply: said.at(-1).item.text, tools: other.map((e) => e.item.type) };
}

function readAntigravity(out) {
  const events = lines(out);
  const steps = events
    .filter((e) => e.event === 'step_update' && e.step_update.step_type === 'tool')
    .map((e) => e.step_update);
  // If a tool ever worked in spite of the refusal, the reply does not count: the maker's queue stops and the reason is looked for.
  if (steps.some((s) => s.state === 'DONE'))
    throw Object.assign(new Error(`a tool worked: ${steps.map((s) => s.tool_name)}`), { halt: true });
  const r = events.find((e) => e.event === 'result')?.result ?? { status: 'no result' };
  if (r.status !== 'SUCCESS' || !r.response?.trim())
    throw failure(JSON.stringify({ status: r.status, error: r.error, response: r.response }));
  return { reply: r.response, tools: steps.filter((s) => s.state === 'ERROR').map((s) => s.tool_name) };
}

/**
 * Gives { reply, tools }: the text and the names of the tools the model asked for in vain. Throws if no reply came back; the error carries
 * `blocked` if the provider's safeguard stopped the call, and `halt` if a tool worked. The whole output goes to the file `kept`.
 */
export async function call(model, prompt, kept) {
  const maker = MAKERS.find((m) => model.startsWith(m));
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), 'empty-')));
  if (maker === 'gemini-') {
    mkdirSync(join(cwd, '.agents'));
    writeFileSync(join(cwd, '.agents/hooks.json'), refuseAll);
  }
  const [program, args, input] = command(maker, model, prompt, cwd);
  const child = spawn(program, args, { cwd, env: cleanEnvironment });
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (err += d));
  child.stdin.on('error', () => {});
  child.stdin.end(input);
  const timer = setTimeout(() => child.kill('SIGKILL'), 900_000);
  await new Promise((done) => child.on('close', done).on('error', done));
  clearTimeout(timer);
  rmSync(cwd, { recursive: true, force: true });
  mkdirSync(dirname(kept), { recursive: true });
  writeFileSync(kept, out);
  if (err) writeFileSync(`${kept}.err`, err);
  if (maker === 'claude-') return readClaude(out, err, model);
  return maker === 'gpt-' ? readCodex(out, err) : readAntigravity(out);
}
