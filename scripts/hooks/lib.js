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

/** Block a tool call: message to Claude on stderr, exit 2. */
function block(msg) {
  process.stderr.write(`[embed guard] BLOCKED: ${msg}\n`);
  process.exit(2);
}

/**
 * Split a shell command line into simple commands, each a list of words.
 * Handles quotes, backslash escapes, and the separators ; & | && || newline ( ) `.
 * Not a full shell parser: enough to find which programs a command line runs.
 */
function splitCommands(line) {
  const cmds = [];
  let words = [];
  let word = '';
  let inWord = false;
  const endWord = () => { if (inWord) { words.push(word); word = ''; inWord = false; } };
  const endCmd = () => { endWord(); if (words.length) cmds.push(words); words = []; };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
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

module.exports = { readInput, addContext, block, splitCommands, resolve, run, have, findUp };
