// Shared helpers for the embed plugin hooks (Node, no dependencies).
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

/** Read the hook's JSON input from stdin; {} when empty or unparsable. */
function readInput() {
  let raw = '';
  try { raw = fs.readFileSync(0, 'utf8'); } catch (_) { return {}; }
  try { return JSON.parse(raw || '{}'); } catch (_) { return {}; }
}

/** Print hookSpecificOutput with additionalContext for Claude, then exit 0. */
function addContext(event, text) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: event, additionalContext: text },
  }));
  process.exit(0);
}

/** Block a tool call in Claude Code: message on stderr, exit 2. */
function block(msg) {
  process.stderr.write(`[embed guard] BLOCKED: ${msg}\n`);
  process.exit(2);
}

/** True when stdin payload comes from Antigravity (agy) rather than Claude Code. */
function isAgy(input) {
  if (!input || typeof input !== 'object') return false;
  return Boolean(
    input.toolCall ||
    input.conversationId ||
    Array.isArray(input.workspacePaths) ||
    (input.hookEventName && !input.hook_event_name)
  );
}

/**
 * Normalize Claude Code and Antigravity tool payloads into one shape:
 * { agy, tool, ti, cwd, workspacePaths }.
 */
function normalizeTool(input) {
  const agy = isAgy(input);
  const workspacePaths = Array.isArray(input.workspacePaths) ? input.workspacePaths.filter(Boolean) : [];
  const cwd = input.cwd || workspacePaths[0] || process.cwd();
  if (!agy) {
    return { agy: false, tool: input.tool_name || '', ti: input.tool_input || {}, cwd, workspacePaths };
  }
  const tc = input.toolCall || {};
  const name = String(tc.name || '');
  const a = tc.args || {};
  switch (name) {
    case 'run_command':
      return { agy: true, tool: 'Bash', ti: { command: a.CommandLine || a.command || '' }, cwd, workspacePaths };
    case 'read_file':
    case 'view_file':
      return { agy: true, tool: 'Read', ti: { file_path: a.Path || a.AbsolutePath || a.file_path || '' }, cwd, workspacePaths };
    case 'write_file':
    case 'write_to_file':
      return {
        agy: true,
        tool: 'Write',
        ti: { file_path: a.Path || a.TargetFile || a.file_path || '', content: a.Content || a.CodeContent || a.content || '' },
        cwd,
        workspacePaths,
      };
    case 'edit_file':
    case 'replace_file_content':
    case 'multi_replace_file_content': {
      const parts = [];
      if (a.Replacement) parts.push(String(a.Replacement));
      if (a.ReplacementContent) parts.push(String(a.ReplacementContent));
      if (Array.isArray(a.Edits)) for (const e of a.Edits) if (e && e.Replacement) parts.push(String(e.Replacement));
      if (Array.isArray(a.ReplacementChunks)) {
        for (const c of a.ReplacementChunks) if (c && c.ReplacementContent) parts.push(String(c.ReplacementContent));
      }
      return {
        agy: true,
        tool: 'Edit',
        ti: { file_path: a.Path || a.TargetFile || a.file_path || '', new_string: parts.join('\n') },
        cwd,
        workspacePaths,
      };
    }
    case 'find_by_name':
      return { agy: true, tool: 'Glob', ti: { path: a.SearchDirectory || a.Path || '', pattern: a.Pattern || '' }, cwd, workspacePaths };
    case 'grep_search':
      return { agy: true, tool: 'Grep', ti: { path: a.SearchPath || a.Path || '' }, cwd, workspacePaths };
    default:
      return { agy: true, tool: name, ti: a, cwd, workspacePaths };
  }
}

/** Emit a hard block: agy JSON deny (exit 0), or Claude stderr (exit 2). */
function emitBlock(input, msg) {
  if (isAgy(input)) {
    process.stdout.write(JSON.stringify({ decision: 'deny', reason: `[embed guard] BLOCKED: ${msg}` }));
    process.exit(0);
  }
  block(msg);
}

/** Emit an interactive user ask prompt in either agy or Claude Code. */
function emitAsk(input, reason, { force = false } = {}) {
  if (isAgy(input)) {
    process.stdout.write(JSON.stringify({ decision: force ? 'force_ask' : 'ask', reason }));
    process.exit(0);
  }
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'ask',
      permissionDecisionReason: reason,
    },
  }));
  process.exit(0);
}

/**
 * Emit a clean no-op response for non-gating events (PostToolUse, SessionStart, Stop):
 * `{}` JSON in agy (avoids empty-stdout parse-error log entries), silent exit 0 in Claude Code.
 * Note: never emit {"decision":"allow"} from PreToolUse guards in agy, as "allow" would
 * auto-approve tool calls and bypass normal user permission prompts.
 */
function emitNoop(input) {
  if (isAgy(input)) process.stdout.write('{}');
  process.exit(0);
}

/** Inject SessionStart context in either agy (injectSteps) or Claude Code (additionalContext). */
function emitSessionContext(input, text) {
  if (isAgy(input)) {
    process.stdout.write(JSON.stringify({
      injectSteps: [{ systemMessage: { systemMessage: text } }],
    }));
    process.exit(0);
  }
  addContext('SessionStart', text);
}

/** Emit a PostToolUse lint warning in either agy (overwriteResult) or Claude Code (additionalContext). */
function emitPostWarning(input, file, warningText) {
  if (isAgy(input)) {
    process.stdout.write(JSON.stringify({
      overwriteResult: `Edit applied to ${file}.\n${warningText}`,
    }));
    process.exit(0);
  }
  addContext('PostToolUse', warningText);
}

/**
 * The body of a heredoc that `cat` only writes to a file (`cat > t.c <<'EOF'`): text, not commands.
 * at: index of `<<` in line; words: the command's words before it. Returns {from, to}, the newline
 * before the body and the end of the closing line, or null: then the body is checked like commands
 * (it may reach a shell, or the form is one this function does not read exactly as the shell does).
 */
function fileHeredoc(line, at, words) {
  if (words[0] !== 'cat') return null;
  const m = /^<<(-?)[ \t]*(?:'([\w.-]+)'|"([\w.-]+)"|([\w.-]+))(?=[\s;&|>]|$)/.exec(line.slice(at));
  const from = line.indexOf('\n', at);
  if (!m || from < 0) return null;
  const header = line.slice(line.lastIndexOf('\n', at) + 1, from);
  // One heredoc per line, and a header line that ends where it seems to.
  if (header.split('<<').length !== 2 || header.endsWith('\\')) return null;
  if (header.split("'").length % 2 === 0 || header.split('"').length % 2 === 0) return null;
  // stdout must go to a real file, so that a later `| bash` gets nothing.
  const tail = line.slice(at + m[0].length, from).split(/[;&|()`]/)[0];
  const own = [...words, ...(splitCommands(tail)[0] || [])];
  let toFile = false;
  for (let k = 0; k < own.length; k++) {
    if (!own[k].includes('>')) continue;
    const redirect = /^(\d*)>>?([^>]*)$/.exec(own[k]);
    if (!redirect) return null;
    const target = redirect[2] || own[++k] || '';
    if (redirect[1] === '2') continue;
    if (redirect[1] > '1' || !target || /^\/(dev|proc)\//.test(target)) return null;
    toFile = true;
  }
  if (!toFile) return null;
  const delimiter = m[2] || m[3] || m[4];
  let end = from;
  while (end < line.length) {
    const next = line.indexOf('\n', end + 1);
    const stop = next < 0 ? line.length : next;
    const text = line.slice(end + 1, stop);
    if ((m[1] ? text.replace(/^\t+/, '') : text) === delimiter) {
      // An unquoted delimiter lets the shell run $(...) and `...` inside the body.
      if (m[4] && /\$\(|`|\\\n/.test(line.slice(from, stop))) return null;
      return { from, to: stop };
    }
    end = stop;
  }
  return null;
}

/**
 * Split a shell command line into simple commands, each a list of words.
 * Handles quotes, backslash escapes, the separators ; & | && || newline ( ) `, and skips a
 * heredoc body that is only written to a file.
 * Not a full shell parser: enough to find which programs a command line runs.
 */
function splitCommands(line) {
  const cmds = [];
  let words = [];
  let word = '';
  let inWord = false;
  let body = null;            // heredoc body to skip
  let otherHeredoc = false;   // after one that is not skipped, line starts can't be trusted
  const endWord = () => { if (inWord) { words.push(word); word = ''; inWord = false; } };
  const endCmd = () => { endWord(); if (words.length) cmds.push(words); words = []; };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (body && i === body.from) { endCmd(); i = body.to - 1; body = null; continue; }
    if (c === '<' && line[i + 1] === '<') {
      if (line[i + 2] === '<') { word += '<<<'; inWord = true; i += 2; continue; }
      if (!otherHeredoc && !body) body = fileHeredoc(line, i, inWord ? [...words, word] : words);
      if (!body) otherHeredoc = true;
      word += '<<'; inWord = true; i++; continue;
    }
    if (c === '\\' && i + 1 < line.length) {
      if (line[i + 1] === '\n') { i++; continue; }
      word += line[++i]; inWord = true; continue;
    }
    if (c === "'") {
      const j = line.indexOf("'", i + 1);
      const end = j < 0 ? line.length : j;
      word += line.slice(i + 1, end); inWord = true; i = end; continue;
    }
    if (c === '"') {
      let j = i + 1;
      while (j < line.length && line[j] !== '"') {
        if (line[j] === '\\' && j + 1 < line.length) { word += line[j + 1]; j += 2; continue; }
        word += line[j]; j++;
      }
      inWord = true; i = j; continue;
    }
    if (c === ' ' || c === '\t') { endWord(); continue; }
    if (';&|\n()`'.includes(c)) { endCmd(); continue; }
    if (c === '#' && !inWord) { // comment to end of line
      const j = line.indexOf('\n', i);
      i = j < 0 ? line.length : j - 1; continue;
    }
    word += c; inWord = true;
  }
  endCmd();
  return cmds;
}

const WRAPPERS = new Set(['sudo', 'env', 'nohup', 'time', 'nice', 'ionice', 'timeout', 'exec',
  'command', 'builtin', 'stdbuf', 'xargs', 'doas', 'unbuffer', 'chrt', 'taskset']);
const OPT_WITH_ARG = { sudo: ['-u', '-g', '-C', '-h', '-p', '-r', '-t', '-U'], nice: ['-n'],
  ionice: ['-c', '-n', '-p'], timeout: ['-s', '-k', '--signal', '--kill-after'],
  xargs: ['-I', '-n', '-P', '-L', '-d', '-E', '-s', '-a'], env: ['-u', '-C', '-S'] };
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);

/**
 * Resolve the program a simple command really runs, through env assignments and
 * wrappers (sudo, env, timeout ...) and `bash script.sh`. Returns a list of
 * {prog, args} (more than one when `bash -c` or `eval` holds further commands).
 */
function resolve(words, depth = 0) {
  if (depth > 4) return [];
  let i = 0;
  while (i < words.length) {
    const w = words[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) { i++; continue; }
    const base = path.basename(w);
    if (WRAPPERS.has(base)) {
      i++;
      if (base === 'timeout') { // options, then the duration
        while (i < words.length && words[i].startsWith('-')) {
          if ((OPT_WITH_ARG.timeout || []).includes(words[i])) i++;
          i++;
        }
        i++; continue;
      }
      while (i < words.length && (words[i].startsWith('-') || (base === 'env' && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[i])))) {
        if ((OPT_WITH_ARG[base] || []).includes(words[i])) i++;
        i++;
      }
      continue;
    }
    break;
  }
  if (i >= words.length) return [];
  const prog = path.basename(words[i]);
  const args = words.slice(i + 1);
  if (prog === 'eval') {
    return splitCommands(args.join(' ')).flatMap((c) => resolve(c, depth + 1));
  }
  if (SHELLS.has(prog)) {
    const ci = args.findIndex((a) => /^-[a-z]*c[a-z]*$/.test(a));
    if (ci >= 0 && ci + 1 < args.length) {
      return splitCommands(args[ci + 1]).flatMap((c) => resolve(c, depth + 1));
    }
    const si = args.findIndex((a) => !a.startsWith('-'));
    if (si >= 0) return [{ prog: path.basename(args[si]), args: args.slice(si + 1), path: args[si] }];
  }
  return [{ prog, args, path: words[i] }];
}

/** Run a command, return {code, out}; never throws. */
function run(cmd, args, opts = {}) {
  try {
    const out = execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000, ...opts });
    return { code: 0, out };
  } catch (e) {
    return { code: typeof e.status === 'number' ? e.status : -1, out: `${e.stdout || ''}${e.stderr || ''}` || String(e.message) };
  }
}

/** True when `cmd` is found on PATH. */
function have(cmd) {
  return run('sh', ['-c', `command -v ${cmd}`]).code === 0;
}

/** Walk up from dir; return the first ancestor (inclusive) where test(dir) is truthy, else null. */
function findUp(dir, test) {
  let d = path.resolve(dir);
  for (;;) {
    const r = test(d);
    if (r) return r;
    const p = path.dirname(d);
    if (p === d) return null;
    d = p;
  }
}

module.exports = {
  readInput,
  addContext,
  block,
  isAgy,
  normalizeTool,
  emitBlock,
  emitAsk,
  emitNoop,
  emitSessionContext,
  emitPostWarning,
  splitCommands,
  resolve,
  run,
  have,
  findUp,
};
