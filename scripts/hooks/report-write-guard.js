#!/usr/bin/env node
// PreToolUse guard (Claude Write|Edit|MultiEdit|NotebookEdit; Antigravity write_file|edit_file|...):
// 1. Read-only workers write no files with a write tool; review-combiner and docs-verifier may
//    Write /tmp/embed-verify-*.{py,sh} check scripts only. Workers return their report as their
//    final message and scripts/embed-run.py saves it.
// 2. No worker (plan-executor included) writes or edits anything under <project>/Plans/runs/.
// Worker identity comes from the EMBED_WORKER environment variable that scripts/embed-run.py
// sets for every worker process (all runtimes), or from the subagent identity the host passes
// (`agent_type`/`agent_id` in Claude Code, `agentType`/`agentId` elsewhere). Without either,
// the call comes from the orchestrator session and is allowed.
// Claude: exit 2 = blocked. Antigravity: stdout {"decision":"deny"} + exit 0.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readInput, normalizeTool, emitBlock, run } = require('./lib');

const HOME = os.homedir();

const READ_ONLY_WORKERS = new Set([
  'code-explorer',
  'docs-researcher',
  'docs-verifier',
  'embedded-reviewer',
  'review-combiner',
  'build-resolver',
]);

const TMP_SCRIPT_WORKERS = new Set([
  'docs-verifier',
  'review-combiner',
]);

const TMP_SCRIPT_NAME = /^embed-verify-[A-Za-z0-9._-]+\.(py|sh)$/;

/** Expand ~ and $HOME, then resolve against cwd. */
function absolute(p, cwd) {
  let s = String(p);
  if (s === '~' || s.startsWith('~/')) s = HOME + s.slice(1);
  s = s.replace(/^\$\{?HOME\}?(?=\/|$)/, HOME);
  return path.resolve(cwd, s);
}

/** realpath of the longest existing prefix, preventing symlink and .. escapes. */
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

/** Nearest existing ancestor directory for a target path. */
function existingDir(absPath) {
  let d = path.dirname(path.resolve(absPath));
  for (;;) {
    try { if (fs.statSync(d).isDirectory()) return d; } catch (_) { /* walk up */ }
    const up = path.dirname(d);
    if (up === d) return d;
    d = up;
  }
}

/** Git toplevel for dir, or '' when outside a git repo. */
function gitTop(dir) {
  if (!dir) return '';
  const r = run('git', ['-C', dir, 'rev-parse', '--show-toplevel']);
  return r.code === 0 && r.out.trim() ? real(r.out.trim()) : '';
}

/**
 * Candidate project roots (most specific first) so /embed:new-project subdirs,
 * linked git worktrees, sibling repos, and agy workspacePaths all work.
 */
function candidateRoots(cwd, absReal, workspacePaths = []) {
  const roots = [
    gitTop(existingDir(absReal)),
    gitTop(cwd),
    ...workspacePaths.map((p) => real(p)),
    real(cwd),
    process.env.CLAUDE_PROJECT_DIR ? real(process.env.CLAUDE_PROJECT_DIR) : '',
  ].filter(Boolean);
  return [...new Set(roots)].sort((a, b) => b.length - a.length);
}

/** Relative path inside <root>/Plans/runs/ for the most specific matching root, or null. */
function runsSubpath(absReal, roots) {
  for (const rootReal of roots) {
    const prefix = path.join(rootReal, 'Plans', 'runs') + path.sep;
    if (absReal.startsWith(prefix)) return absReal.slice(prefix.length);
  }
  return null;
}

/** True when absReal is a direct /tmp/embed-verify-*.{py,sh} file (no symlinks or traversal outside /tmp). */
function isValidTempVerifyScript(absReal) {
  const tmpReal = real('/tmp');
  if (path.dirname(absReal) !== tmpReal) return false;
  return TMP_SCRIPT_NAME.test(path.basename(absReal));
}

/** True when rel is <slug>/<file>.md and not an orchestrator-owned file. */

/**
 * Decide whether a write tool call is allowed.
 * @param input  hook payload (Claude Code or Antigravity shape).
 * @return a reason string to block, or null to allow.
 * How it works: identifies the worker (EMBED_WORKER env first, then the payload's subagent
 * type) and lets the orchestrator through. A read-only worker may only Write a
 * /tmp/embed-verify-* script, and only if it is review-combiner or docs-verifier. No worker may
 * write or edit under Plans/runs/: the script saves every report and owns the run files.
 */
function check(input) {
  const rawType = String(process.env.EMBED_WORKER || input.agent_type || input.agentType || '')
    .replace(/^embed:/, '').trim();
  const isSubagent = Boolean(rawType || input.agent_id || input.agentId);
  // The orchestrator session (no worker identity) is not limited here.
  if (!isSubagent) return null;

  const { tool, ti, cwd, workspacePaths } = normalizeTool(input);
  const filePath = tool === 'NotebookEdit' ? ti.notebook_path : ti.file_path;
  if (!filePath) return null;

  const absReal = real(absolute(filePath, cwd));
  const roots = candidateRoots(cwd, absReal, workspacePaths);
  const rel = runsSubpath(absReal, roots);

  // Plans/runs/ belongs to scripts/embed-run.py and the orchestrator, for every worker.
  if (rel !== null) {
    return `Plans/runs/ is written only by scripts/embed-run.py; ${rawType || 'a worker'} returns its report as its final message (${tool} blocked: ${filePath})`;
  }

  // Read-only workers: Write of a /tmp check script for the combiner and verifier, nothing else.
  if (READ_ONLY_WORKERS.has(rawType)) {
    const canWriteTmp = TMP_SCRIPT_WORKERS.has(rawType);
    if (!canWriteTmp) {
      return `${rawType} is read-only and writes no files; it returns its report as its final message (${tool} blocked: ${filePath})`;
    }
    if (tool !== 'Write' || !isValidTempVerifyScript(absReal)) {
      return `${rawType} may only Write temporary check scripts at /tmp/embed-verify-*.{py,sh} (${tool} blocked: ${filePath})`;
    }
  }

  return null;
}

function main() {
  const input = readInput();
  const why = check(input);
  if (why) emitBlock(input, `${why}. Do not work around this guard.`);
  process.exit(0);
}

if (require.main === module) main();
module.exports = { check };
