#!/usr/bin/env node
// PreToolUse guard (Bash, Read, Write, Edit, MultiEdit, NotebookEdit, Glob, Grep):
// keeps the agent inside the allowed host folders and asks the developer before any
// SSH to another machine (AGENTS.md rule 9). Outside paths and SSH get
// permissionDecision "ask": Claude Code stops and shows the developer a yes/no prompt.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readInput, splitCommands, resolve } = require('./lib');

const HOME = os.homedir();

/** Allowed roots: ~/Claude, ~/.agents, /tmp, and the folder the session started in. */
function allowedRoots(cwd) {
  const roots = [path.join(HOME, 'Claude'), path.join(HOME, '.agents'), '/tmp'];
  const start = process.env.CLAUDE_PROJECT_DIR || cwd;
  if (start && path.resolve(start) !== HOME && path.resolve(start) !== '/') roots.push(start);
  return roots.map(real);
}

/** Device files any command may use. */
const DEV_OK = new Set(['/dev/null', '/dev/zero', '/dev/stdin', '/dev/stdout', '/dev/stderr', '/dev/tty', '/dev/urandom', '/dev/random']);

/** Expand ~ and $HOME, make absolute against cwd. */
function absolute(p, cwd) {
  let s = String(p);
  if (s === '~' || s.startsWith('~/')) s = HOME + s.slice(1);
  s = s.replace(/^\$\{?HOME\}?(?=\/|$)/, HOME);
  return path.resolve(cwd, s);
}

/** realpath of the longest existing prefix, so a symlink can't lead out of an allowed folder. */
function real(p) {
  let head = path.resolve(p);
  const tail = [];
  for (;;) {
    try { return path.join(fs.realpathSync(head), ...tail); } catch (_) { /* walk up */ }
    const up = path.dirname(head);
    if (up === head) return path.join(head, ...tail);
    tail.unshift(path.basename(head));
    head = up;
  }
}

/** True when abs lies inside one of the allowed roots. */
function inside(abs, roots) {
  if (DEV_OK.has(abs)) return true;
  const r = real(abs);
  return roots.some((root) => r === root || r.startsWith(root + path.sep));
}

/** Path-like parts of one shell word: the word, a --opt=value, a -Ivalue, a 2>file redirection. */
function pathsInWord(w) {
  const out = [];
  const s = w.replace(/^\d*(>>|>|<|&>)&?/, '');
  if (/^(\/|~|\$\{?HOME\}?)/.test(s) || s.split('/').includes('..')) out.push(s);
  const eq = s.indexOf('=');
  if (eq > 0 && /^(\/|~|\$\{?HOME\}?)/.test(s.slice(eq + 1))) out.push(s.slice(eq + 1));
  const m = /^-[A-Za-z](\/.*)$/.exec(s);
  if (m) out.push(m[1]);
  return out;
}

const SYSTEM_BIN = /^\/(usr\/(local\/)?)?s?bin\/[^/]+$/;
const SSH_PROGS = new Set(['ssh', 'scp', 'sftp', 'sshpass', 'ssh-copy-id', 'mosh', 'autossh']);
const SSH_URL = /^(ssh:\/\/|git\+ssh:\/\/|[A-Za-z0-9._-]+@[A-Za-z0-9._-]+:)/;

/** Reason to ask about one simple command for SSH, or null. */
function sshReason({ prog, args }) {
  if (SSH_PROGS.has(prog)) return `${prog} ${args.join(' ')}`.trim();
  if (prog === 'rsync' && args.some((a) => /^[^/~.-][^/]*:/.test(a) || a === '-e' || /^--rsh/.test(a))) {
    return `rsync ${args.join(' ')}`;
  }
  if (prog === 'git' && args.some((a) => SSH_URL.test(a))) return `git ${args.join(' ')}`;
  return null;
}

/** Paths a tool call touches, from its input. */
function toolPaths(tool, ti) {
  switch (tool) {
    case 'Read': case 'Write': case 'Edit': case 'MultiEdit': return [ti.file_path];
    case 'NotebookEdit': return [ti.notebook_path];
    case 'Glob': return [ti.path, /^(\/|~)/.test(ti.pattern || '') ? ti.pattern.replace(/[*?[{].*$/, '') : null];
    case 'Grep': return [ti.path];
    default: return [];
  }
}

/** Ask the developer: Claude Code shows a yes/no prompt with this reason. */
function ask(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'ask',
      permissionDecisionReason: `[embed path-guard] ${reason} (AGENTS.md rule 9). Only the developer's yes allows it.`,
    },
  }));
  process.exit(0);
}

/** Decide for one hook input; returns a reason to ask, or null to let it run. */
function check(input) {
  const tool = input.tool_name || '';
  const ti = input.tool_input || {};
  const cwd = input.cwd || process.cwd();
  const roots = allowedRoots(cwd);
  if (tool === 'Bash') {
    for (const words of splitCommands(String(ti.command || ''))) {
      for (const c of resolve(words)) {
        const ssh = sshReason(c);
        if (ssh) return `SSH to another machine: ${ssh}`;
        // A program named by path (e.g. a toolchain in /opt) must be inside too; PATH lookups and system bin folders are fine.
        if (c.path && c.path.includes('/')) {
          const abs = absolute(c.path, cwd);
          if (!SYSTEM_BIN.test(abs) && !inside(abs, roots)) return `program outside the allowed host folders: ${abs}`;
        }
        for (const a of c.args) {
          for (const p of pathsInWord(a)) {
            const abs = absolute(p, cwd);
            if (!inside(abs, roots)) return `outside the allowed host folders: ${abs}`;
          }
        }
      }
    }
    return null;
  }
  for (const p of toolPaths(tool, ti)) {
    if (!p) continue;
    const abs = absolute(p, cwd);
    if (!inside(abs, roots)) return `outside the allowed host folders: ${abs}`;
  }
  return null;
}

function main() {
  const why = check(readInput());
  if (why) ask(why);
  process.exit(0);
}

if (require.main === module) main();
module.exports = { check };
