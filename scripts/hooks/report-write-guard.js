#!/usr/bin/env node
// PreToolUse guard (Claude Write|Edit|MultiEdit|NotebookEdit; Antigravity write_file|edit_file|...):
// 1. Restricts read-only worker subagents to Write-only .md reports under <project>/Plans/runs/<slug>/.
// 2. Prevents any subagent from modifying orchestrator-owned 00-brief.md or progress.md,
//    using Edit/MultiEdit inside Plans/runs/, or self-approving with `approved_by_orchestrator: true`.
// Requires the host runtime to pass subagent identity (`agent_type`/`agent_id` in Claude Code,
// or `agentType`/`agentId` in other runtimes). In runtimes whose PreToolUse payload omits
// subagent identity (currently Antigravity), this hook is a forward-compatible no-op and the
// orchestrator enforces isolation via EnableWriteTools: false / post-run git status checks.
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
  'agy-docs-researcher',
  'docs-verifier',
  'embedded-reviewer',
  'agy-reviewer',
  'review-combiner',
  'build-resolver',
]);

const TMP_SCRIPT_WORKERS = new Set([
  'docs-verifier',
  'review-combiner',
]);

const TMP_SCRIPT_NAME = /^embed-verify-[A-Za-z0-9._-]+\.(py|sh)$/;

const ORCHESTRATOR_ONLY_FILES = new Set(['00-brief.md', 'progress.md']);
const SELF_APPROVE = /^\s*approved_by_orchestrator\s*:\s*true\b/im;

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
function isValidWorkerReportRel(rel) {
  const parts = rel.split(path.sep).filter(Boolean);
  if (parts.length < 2) return false;
  const base = parts[parts.length - 1];
  if (!base.endsWith('.md')) return false;
  if (ORCHESTRATOR_ONLY_FILES.has(base)) return false;
  return true;
}

/** Collect text being written or inserted by Write/Edit/MultiEdit/NotebookEdit. */
function writtenText(tool, ti) {
  if (tool === 'Write') return String(ti.content || '');
  if (tool === 'Edit') return String(ti.new_string || '');
  if (tool === 'MultiEdit') {
    return Array.isArray(ti.edits) ? ti.edits.map((e) => String((e && e.new_string) || '')).join('\n') : '';
  }
  if (tool === 'NotebookEdit') return String(ti.new_source || '');
  return '';
}

/** Return a reason string to block, or null to allow. */
function check(input) {
  const rawType = String(input.agent_type || input.agentType || '').replace(/^embed:/, '').trim();
  const isSubagent = Boolean(rawType || input.agent_id || input.agentId);
  if (!isSubagent) return null; // Main orchestrator session (or runtime without subagent IDs)

  const { tool, ti, cwd, workspacePaths } = normalizeTool(input);
  const filePath = tool === 'NotebookEdit' ? ti.notebook_path : ti.file_path;
  if (!filePath) return null;

  const absReal = real(absolute(filePath, cwd));
  const roots = candidateRoots(cwd, absReal, workspacePaths);
  const rel = runsSubpath(absReal, roots);

  if (READ_ONLY_WORKERS.has(rawType)) {
    const canWriteTmp = TMP_SCRIPT_WORKERS.has(rawType);
    if (tool !== 'Write') {
      const targetDesc = canWriteTmp
        ? 'its assigned report under Plans/runs/<slug>/ or temporary scripts at /tmp/embed-verify-*.{py,sh}'
        : 'its assigned report under Plans/runs/<slug>/';
      return `${rawType} is read-only and may only use Write for ${targetDesc} (${tool} is blocked)`;
    }
    const okReport = Boolean(rel && isValidWorkerReportRel(rel));
    const okTmp = canWriteTmp && isValidTempVerifyScript(absReal);
    if (!okReport && !okTmp) {
      const allowedDesc = canWriteTmp
        ? 'a .md report inside Plans/runs/<slug>/ (excluding 00-brief.md and progress.md) or a temp check script at /tmp/embed-verify-*.{py,sh}'
        : 'a .md report inside Plans/runs/<slug>/ (excluding 00-brief.md and progress.md)';
      return `${rawType} may only Write ${allowedDesc}; blocked: ${filePath}`;
    }
  }

  if (rel !== null) {
    if (tool !== 'Write') {
      return `worker subagents may only Write fresh draft reports under Plans/runs/<slug>/; ${tool} inside Plans/runs/ is reserved for the orchestrator`;
    }
    const base = path.basename(rel);
    if (ORCHESTRATOR_ONLY_FILES.has(base)) {
      return `Plans/runs/.../${base} belongs to the orchestrator; worker subagents cannot write or edit it`;
    }
    if (SELF_APPROVE.test(writtenText(tool, ti))) {
      return 'worker subagents must write approved_by_orchestrator: false; only the orchestrator may approve a report';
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
