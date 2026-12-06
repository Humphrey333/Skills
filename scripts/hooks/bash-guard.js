#!/usr/bin/env node
// PreToolUse guard (Claude Bash|Skill; Antigravity run_command): blocks flashing,
// promoting, installing to the board or kernel, merges, pushes to main/dev or forced
// pushes, staging/committing Plans/runs/, Gemini (agy) runs with --yolo, and Claude
// runs with --dangerously-skip-permissions or bypassPermissions.
// Claude: exit 2 = blocked. Antigravity: stdout {"decision":"deny"} + exit 0.
// Pattern (exit-2 guard in a plugin hook) adapted from everything-claude-code (MIT).
'use strict';
const path = require('path');
const { readInput, normalizeTool, emitBlock, splitCommands, resolve, run } = require('./lib');

const BOARD = 'flashing, promoting and installing are the developer\'s steps (AGENTS.md rule 7, jetson-drivers Hard Rule 5)';
const MERGE = 'the developer merges in Gitea; Agent never merges (AGENTS.md rule 7)';
const PUSH = 'only work branches are pushed; dev and main belong to the developer (AGENTS.md rule 7)';
const AGY = 'Gemini (agy) would run commands this guard cannot see; use --read-only (add --allow-url for web search)';
const CLAUDE_BYPASS = 'Claude CLI invoked from another agent must stay read-only (--permission-mode plan with read-only --tools), never bypass permissions';
const RUNS = 'Plans/runs/ holds local handoff reports (.git/info/exclude) and must never be staged or committed';

// Antigravity CLI and the antigravity plugin's wrappers (bin/ names and scripts/*.sh).
const AGY_PROG = /^(agy|agy-delegate|agy-job|agy-media|cloud-debug)(\.sh)?$/;
const AGY_YOLO = /^(--yolo|--dangerously-skip-permissions)$/;
const CLAUDE_BYPASS_FLAG = /^(--dangerously-skip-permissions|--allow-dangerously-skip-permissions)$/;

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

/** Check git add arguments; block any path targeting Plans/runs/. */
function checkAdd(gitArgs) {
  const i = gitSubIndex(gitArgs);
  const args = gitArgs.slice(i + 1);
  let afterDash = false;
  for (const a of args) {
    if (!afterDash && a === '--') { afterDash = true; continue; }
    if (!afterDash && a.startsWith('-')) continue;
    const norm = a.replace(/\\/g, '/').replace(/^(\.\/)+/, '');
    if (/(^|\/)Plans\/runs(\/|$)/.test(norm)) return `git add ${a}: ${RUNS}`;
  }
  return null;
}

const COMMIT_OPT_WITH_ARG = new Set([
  '-m', '--message', '-F', '--file', '-C', '--reuse-message', '-c', '--reedit-message',
  '--fixup', '--squash', '--author', '--date', '--cleanup', '-t', '--template',
  '-S', '--gpg-sign', '-u', '--untracked-files', '--trailer', '--pathspec-from-file',
]);

/** Check git commit: block if any staged file or explicit path argument targets Plans/runs/. */
function checkCommit(gitArgs, cwd) {
  const i = gitSubIndex(gitArgs);
  let dir = cwd;
  for (let k = 0; k < i; k++) if (gitArgs[k] === '-C') dir = path.resolve(dir, gitArgs[k + 1] || '.');
  const args = gitArgs.slice(i + 1);
  let afterDash = false;
  for (let k = 0; k < args.length; k++) {
    const a = args[k];
    if (!afterDash && a === '--') { afterDash = true; continue; }
    if (!afterDash && COMMIT_OPT_WITH_ARG.has(a)) { k++; continue; }
    if (!afterDash && a.startsWith('-')) continue;
    const norm = a.replace(/\\/g, '/').replace(/^(\.\/)+/, '');
    if (/(^|\/)Plans\/runs(\/|$)/.test(norm)) return `git commit ${a}: ${RUNS}`;
  }
  const r = run('git', ['-C', dir, 'diff', '--cached', '--name-only'], { timeout: 5000 });
  if (r.code !== 0) return null;
  const bad = r.out.split('\n').map((l) => l.trim()).find((l) => /(^|\/)Plans\/runs(\/|$)/.test(l));
  if (bad) return `git commit with staged ${bad}: ${RUNS}`;
  return null;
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

// git commands that are never aliases (git ignores an alias that shadows a builtin).
const GIT_BUILTIN = new Set(['add', 'am', 'apply', 'bisect', 'blame', 'branch', 'checkout', 'cherry-pick',
  'clean', 'clone', 'commit', 'config', 'describe', 'diff', 'fetch', 'format-patch', 'grep', 'init', 'log',
  'ls-files', 'ls-remote', 'merge', 'merge-base', 'mv', 'pull', 'push', 'rebase', 'reflog', 'remote', 'reset',
  'restore', 'rev-parse', 'revert', 'rm', 'show', 'stash', 'status', 'switch', 'tag', 'worktree']);

/**
 * The alias definition for git's subcommand at index i: an inline `-c alias.<sub>=<val>`
 * before it, else `git config --get alias.<sub>` in the repo. null when it is no alias.
 */
function gitAlias(args, i, cwd) {
  const sub = args[i];
  if (!sub || GIT_BUILTIN.has(sub)) return null;
  let dir = cwd;
  let inline = null;
  for (let k = 0; k < i; k++) {
    if (args[k] === '-C') dir = path.resolve(dir, args[k + 1] || '.');
    if (args[k] === '-c' && (args[k + 1] || '').toLowerCase().startsWith(`alias.${sub.toLowerCase()}=`)) {
      inline = args[k + 1].slice(args[k + 1].indexOf('=') + 1);
    }
  }
  if (inline !== null) return inline;
  const r = run('git', ['-C', dir, 'config', '--get', `alias.${sub}`], { timeout: 5000 });
  return r.code === 0 ? r.out.trim() : null;
}

/** Return a reason to block the simple command, or null. */
function checkCommand({ prog, args }, cwd, depth = 0) {
  if (depth > 4) return 'git alias chain too deep to check';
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
  // agy-handoff always passes --yolo to agy-delegate (antigravity plugin 0.31.3, scripts/agy-handoff.sh).
  if (/^agy-handoff(\.sh)?$/.test(prog)) return `${prog} always runs Gemini with --yolo: ${AGY}`;
  // A program named by a variable (the plugin's skill runs `"$ROOT" --yolo`) can't be resolved here.
  if (AGY_PROG.test(prog) || prog.includes('$')) {
    const y = args.find((a) => AGY_YOLO.test(a));
    if (y) return `${prog} ${y}: ${AGY}`;
  }
  if (prog === 'claude') {
    for (let k = 0; k < args.length; k++) {
      const a = args[k];
      if (CLAUDE_BYPASS_FLAG.test(a)) return `claude ${a}: ${CLAUDE_BYPASS}`;
      if (a === '--permission-mode' && /^bypassPermissions$/i.test(args[k + 1] || '')) {
        return `claude --permission-mode ${args[k + 1]}: ${CLAUDE_BYPASS}`;
      }
      if (/^--permission-mode=bypassPermissions$/i.test(a)) return `claude ${a}: ${CLAUDE_BYPASS}`;
    }
  }
  if (/^(curl|wget|http|https|xh)$/.test(prog) && args.some((a) => /\/pulls\/\d+\/merge/.test(a))) {
    return `merge through the Gitea API: ${MERGE}`;
  }
  if (prog === 'git') {
    const i = gitSubIndex(args);
    if (args[i] === 'push') return checkPush(args, cwd);
    if (args[i] === 'add') return checkAdd(args);
    if (args[i] === 'commit') return checkCommit(args, cwd);
    const alias = gitAlias(args, i, cwd);
    if (alias) {
      // `!cmd` runs a shell command; otherwise the alias expands in place of the subcommand.
      if (alias.startsWith('!')) {
        for (const words of splitCommands(alias.slice(1))) {
          for (const c of resolve(words)) {
            const why = checkCommand(c, cwd, depth + 1);
            if (why) return `git alias ${args[i]} (${alias}): ${why}`;
          }
        }
        return null;
      }
      const expanded = [...args.slice(0, i), ...(splitCommands(alias)[0] || []), ...args.slice(i + 1)];
      const why = checkCommand({ prog: 'git', args: expanded }, cwd, depth + 1);
      if (why) return `git alias ${args[i]} (${alias}): ${why}`;
    }
  }
  return null;
}

function main() {
  const input = readInput();
  const { tool, ti, cwd } = normalizeTool(input);
  if (tool === 'Skill') {
    const s = String(ti.skill || ti.name || '');
    if (/jetson-(flash|promote)-image/.test(s)) emitBlock(input, `skill ${s}: ${BOARD}`);
    process.exit(0);
  }
  if (tool !== 'Bash') process.exit(0);
  const line = String(ti.command || '');
  for (const words of splitCommands(line)) {
    for (const c of resolve(words)) {
      const why = checkCommand(c, cwd);
      if (why) emitBlock(input, `${why}. Do not work around this guard; if the developer needs it, tell them the command to run themselves.`);
    }
  }
  process.exit(0);
}

if (require.main === module) main();
module.exports = { checkCommand, checkPush, checkAdd, checkCommit };
