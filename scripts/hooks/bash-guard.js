#!/usr/bin/env node
// PreToolUse guard (Bash, Skill): blocks flashing, promoting, installing to the board or
// kernel, merges, and pushes to main/dev or forced pushes. Exit 2 = blocked.
// Pattern (exit-2 guard in a plugin hook) adapted from everything-claude-code (MIT).
'use strict';
const path = require('path');
const { readInput, block, splitCommands, resolve, run } = require('./lib');

const BOARD = 'flashing, promoting and installing are the developer\'s steps (AGENTS.md rule 7, jetson-drivers Hard Rule 5)';
const MERGE = 'the developer merges in Gitea; Agent never merges (AGENTS.md rule 7)';
const PUSH = 'only work branches are pushed; dev and main belong to the developer (AGENTS.md rule 7)';

const FLASH_PROG = /^(flash\.sh|l4t_initrd_flash\.sh|l4t_flash.*|nvautoflash\.sh|nvsdkmanager_flash\.sh|l4t_update_initrd\.sh|apply_binaries\.sh|.*promote.*)$/i;
const PROTECTED = new Set(['main', 'dev']);

/** Value of -C/--directory for make, '' when absent. */
function makeDir(args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-C' || a === '--directory') return args[i + 1] || '';
    if (a.startsWith('--directory=')) return a.slice(12);
    if (/^-C./.test(a)) return a.slice(2);
  }
  return '';
}

/** Index of git's subcommand in args (after -C, -c and other global options), or -1. */
function gitSubIndex(args) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-C' || args[i] === '-c' || args[i] === '--git-dir' || args[i] === '--work-tree' || args[i] === '--namespace') { i++; continue; }
    if (args[i].startsWith('-')) continue;
    return i;
  }
  return -1;
}

/** Check one git push; returns a reason string to block, or null. */
function checkPush(gitArgs, cwd) {
  // gitArgs: everything after `git`, global options included.
  const i = gitSubIndex(gitArgs);
  let dir = cwd;
  for (let k = 0; k < i; k++) if (gitArgs[k] === '-C') dir = path.resolve(dir, gitArgs[k + 1] || '.');
  const args = gitArgs.slice(i + 1);
  const pos = [];
  for (let k = 0; k < args.length; k++) {
    const a = args[k];
    if (a === '--') { pos.push(...args.slice(k + 1)); break; }
    if (/^--force(-with-lease|-if-includes)?(=.*)?$/.test(a) || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(a)) {
      return `git push with ${a}: forced pushes are never allowed`;
    }
    if (a === '--all' || a === '--mirror') return `git push ${a} would push dev and main; ${PUSH}`;
    if (a === '-o' || a === '--push-option' || a === '--repo' || a === '--receive-pack' || a === '--exec') { k++; continue; }
    if (a.startsWith('-')) continue;
    pos.push(a);
  }
  const remote = pos[0] || 'origin';
  let refspecs = pos.slice(1);
  const current = () => {
    const r = run('git', ['-C', dir, 'rev-parse', '--abbrev-ref', 'HEAD']);
    return r.code === 0 ? r.out.trim() : '';
  };
  if (refspecs.length === 0) refspecs = [current()];
  for (let spec of refspecs) {
    if (spec.startsWith('+')) return `git push ${spec}: a + refspec is a forced push`;
    let dst = spec.includes(':') ? spec.slice(spec.indexOf(':') + 1) : spec;
    if (dst === '') continue;
    if (dst === 'HEAD') dst = current();
    dst = dst.replace(/^refs\/heads\//, '');
    if (!PROTECTED.has(dst)) continue;
    // A first push that creates main/dev on a new remote is allowed (programming-discussion Step 2).
    const r = run('git', ['-C', dir, 'ls-remote', '--heads', remote, `refs/heads/${dst}`], { timeout: 10000 });
    if (r.code !== 0) return `git push to ${dst}: could not check ${remote} (${r.out.trim().split('\n')[0]}); ${PUSH}`;
    if (r.out.trim() !== '') return `git push to ${dst} on ${remote}: ${PUSH}`;
  }
  return null;
}

/** Return a reason to block the simple command, or null. */
function checkCommand({ prog, args }, cwd) {
  if (FLASH_PROG.test(prog)) return `${prog}: ${BOARD}`;
  if (prog === 'dd' && args.some((a) => /^of=\/dev\//.test(a))) return `dd to a device: ${BOARD}`;
  if (prog === 'make' || prog === 'gmake') {
    if (args.includes('modules_install')) return `make modules_install: ${BOARD}`;
    if (args.includes('install') && /(^|\/)kernel/.test(makeDir(args))) return `make install -C kernel: ${BOARD}`;
  }
  if (prog === 'tea') {
    if (args.some((a) => /^(pulls?|pr)$/.test(a)) && args.includes('merge')) return `tea pulls merge: ${MERGE}`;
    if (args.includes('api') && args.some((a) => /merge/i.test(a))) return `merge through tea api: ${MERGE}`;
  }
  if (/^(curl|wget|http|https|xh)$/.test(prog) && args.some((a) => /\/pulls\/\d+\/merge/.test(a))) {
    return `merge through the Gitea API: ${MERGE}`;
  }
  if (prog === 'git' && args[gitSubIndex(args)] === 'push') return checkPush(args, cwd);
  return null;
}

function main() {
  const input = readInput();
  const tool = input.tool_name || '';
  const ti = input.tool_input || {};
  const cwd = input.cwd || process.cwd();
  if (tool === 'Skill') {
    const s = String(ti.skill || ti.name || '');
    if (/jetson-(flash|promote)-image/.test(s)) block(`skill ${s}: ${BOARD}`);
    process.exit(0);
  }
  if (tool !== 'Bash') process.exit(0);
  const line = String(ti.command || '');
  for (const words of splitCommands(line)) {
    for (const c of resolve(words)) {
      const why = checkCommand(c, cwd);
      if (why) block(`${why}. Do not work around this guard; if the developer needs it, tell them the command to run themselves.`);
    }
  }
  process.exit(0);
}

if (require.main === module) main();
module.exports = { checkCommand, checkPush };
