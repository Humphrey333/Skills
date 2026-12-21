#!/usr/bin/env node
// PreToolUse guard (Bash, Read, Write, Edit, MultiEdit, NotebookEdit, Glob, Grep):
// keeps the agent inside the allowed host folders and asks the developer before any
// SSH to another machine (AGENTS.md rule 9). Outside paths and SSH get
// permissionDecision "ask": Claude Code stops and shows the developer a yes/no prompt.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readInput, normalizeTool, emitAsk, splitCommands, resolve } = require('./lib');

const HOME = os.homedir();

/** The coding agents' own folders in HOME: read and write without asking (developer's choice, 2026-12-21). */
const AGENT_DIRS = ['.agents', '.claude', '.codex', '.gemini', '.antigravity', '.agy', '.herdr'];
// Inside them two kinds of file still ask: login tokens and keys (read or write), and the files that
// switch hooks and permissions on (write), or an agent could turn its own guards off unseen.
const SECRET_FILE = /(^|[-_.])(credentials?|oauth|auth|tokens?|secrets?)([-_.]|$)|^\.env|\.(key|pem)$/i;
const CONTROL_FILE = /^(settings(\.local)?\.json|hooks\.json|config\.toml)$/;

/** What makes abs a file to ask about although its agent folder is allowed, or null. */
function sensitive(abs, write) {
  const r = real(abs);
  const agent = AGENT_DIRS.slice(1).map((d) => real(path.join(HOME, d)));   // ~/.agents as before
  if (!agent.some((root) => r.startsWith(root + path.sep))) return null;
  const name = path.basename(r);
  if (SECRET_FILE.test(name) && !/\.(md|js|ts|py|sh)$/.test(name)) return `login token or key file: ${abs}`;
  if (write && CONTROL_FILE.test(name)) return `agent settings file: ${abs}`;
  return null;
}

/** Allowed read+write roots: ~/Claude, the agent folders, /tmp, project/cwd, workspacePaths, artifact dir. */
function allowedRoots(cwd, workspacePaths = [], extraRoots = []) {
  const roots = [path.join(HOME, 'Claude'), ...AGENT_DIRS.map((d) => path.join(HOME, d)), '/tmp'];
  const candidates = [process.env.CLAUDE_PROJECT_DIR || cwd, ...workspacePaths, ...extraRoots];
  for (const start of candidates) {
    if (start && path.resolve(start) !== HOME && path.resolve(start) !== '/') roots.push(start);
  }
  return [...new Set(roots.map(real))];
}

/** Plugin roots (read/exec allowed from any workspace so embed and companion superpowers skills, orchestration, templates and doc-intake work). */
function pluginRoots() {
  const candidates = [
    process.env.CLAUDE_PLUGIN_ROOT,
    process.env.PLUGIN_ROOT,
    path.resolve(__dirname, '..', '..'),
    path.join(HOME, '.gemini', 'config', 'plugins', 'superpowers'),
    path.join(HOME, '.gemini', 'extensions', 'superpowers'),
  ];
  const roots = [];
  for (const dir of candidates) {
    if (dir && path.resolve(dir) !== HOME && path.resolve(dir) !== '/') roots.push(dir);
  }
  return [...new Set(roots.map(real))];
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
  const writeRedirect = /^\d*(>>|>|&>)&?/.test(w);
  const s = w.replace(/^\d*(>>|>|<|&>)&?/, '');
  if (/^(\/|~|\$\{?HOME\}?)/.test(s) || s.split('/').includes('..')) out.push({ path: s, writeRedirect });
  const eq = s.indexOf('=');
  if (eq > 0 && /^(\/|~|\$\{?HOME\}?)/.test(s.slice(eq + 1))) out.push({ path: s.slice(eq + 1), writeRedirect: false });
  const m = /^-[A-Za-z](\/.*)$/.exec(s);
  if (m) out.push({ path: m[1], writeRedirect: false });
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

const READ_ONLY_TOOLS = new Set(['Read', 'Glob', 'Grep']);

/** Decide for one hook input; returns a reason to ask, or null to let it run. */
function check(input) {
  const { tool, ti, cwd, workspacePaths } = normalizeTool(input);
  const extraRoots = input && input.artifactDirectoryPath ? [input.artifactDirectoryPath] : [];
  const roots = allowedRoots(cwd, workspacePaths, extraRoots);
  const pRoots = pluginRoots();
  const readRoots = [...new Set([...roots, ...pRoots])];
  if (tool === 'Bash') {
    for (const words of splitCommands(String(ti.command || ''))) {
      for (const c of resolve(words)) {
        const ssh = sshReason(c);
        if (ssh) return `SSH to another machine: ${ssh}`;
        // A program named by path (e.g. a toolchain in /opt) must be inside too; PATH lookups, system bins and bundled plugin scripts are fine.
        if (c.path && c.path.includes('/')) {
          const abs = absolute(c.path, cwd);
          if (!SYSTEM_BIN.test(abs) && !inside(abs, readRoots)) return `program outside the allowed host folders: ${abs}`;
        }
        for (const [i, a] of c.args.entries()) {
          // "> file": the operator is its own word, so the path after it is a write too.
          const afterRedirect = /^\d*(>>|>|&>)$/.test(c.args[i - 1] || '');
          for (const entry of pathsInWord(a)) {
            entry.writeRedirect = entry.writeRedirect || afterRedirect;
            const abs = absolute(entry.path, cwd);
            const okRoots = entry.writeRedirect ? roots : readRoots;
            if (!inside(abs, okRoots)) return `outside the allowed host folders: ${abs}`;
            const why = sensitive(abs, entry.writeRedirect);
            if (why) return why;
          }
        }
      }
    }
    return null;
  }
  const okRoots = READ_ONLY_TOOLS.has(tool) ? readRoots : roots;
  for (const p of toolPaths(tool, ti)) {
    if (!p) continue;
    const abs = absolute(p, cwd);
    if (!inside(abs, okRoots)) return `outside the allowed host folders: ${abs}`;
    const why = sensitive(abs, !READ_ONLY_TOOLS.has(tool));
    if (why) return why;
  }
  return null;
}

function main() {
  const input = readInput();
  const why = check(input);
  if (why) emitAsk(input, `[embed path-guard] ${why} (AGENTS.md rule 9). Only the developer's yes allows it.`, { force: true });
  process.exit(0);
}

if (require.main === module) main();
module.exports = { check };
