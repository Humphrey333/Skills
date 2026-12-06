#!/usr/bin/env node
// PreToolUse guard (Write, Edit, MultiEdit, NotebookEdit):
// 1. Restricts read-only worker subagents to Write-only .md reports under <project>/Plans/runs/<slug>/.
// 2. Prevents any subagent from modifying orchestrator-owned 00-brief.md or progress.md,
//    or self-approving a report with `approved_by_orchestrator: true`.
// Exit 2 = blocked.
'use strict';
const fs = require('fs');
const path = require('path');
const { readInput, block, run } = require('./lib');

const READ_ONLY_WORKERS = new Set([
  'code-explorer',
  'docs-researcher',
  'agy-docs-researcher',
  'embedded-reviewer',
  'agy-reviewer',
  'build-resolver',
]);

const ORCHESTRATOR_ONLY_FILES = new Set(['00-brief.md', 'progress.md']);
const SELF_APPROVE = /^\s*approved_by_orchestrator\s*:\s*true\b/im;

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

/** Resolve the project root for Plans/runs/: CLAUDE_PROJECT_DIR, else git toplevel, else cwd. */
function projectRoot(cwd) {
  if (process.env.CLAUDE_PROJECT_DIR) return real(process.env.CLAUDE_PROJECT_DIR);
  const r = run('git', ['-C', cwd, 'rev-parse', '--show-toplevel']);
  if (r.code === 0 && r.out.trim()) return real(r.out.trim());
  return real(cwd);
}

/** Relative path inside <root>/Plans/runs/, or null when outside. */
function runsSubpath(absReal, rootReal) {
  const runsRoot = path.join(rootReal, 'Plans', 'runs');
  const prefix = runsRoot + path.sep;
  if (!absReal.startsWith(prefix)) return null;
  return absReal.slice(prefix.length);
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
  const rawType = String(input.agent_type || '').replace(/^embed:/, '').trim();
  const isSubagent = Boolean(rawType || input.agent_id);
  if (!isSubagent) return null; // Main orchestrator session

  const tool = input.tool_name || '';
  const ti = input.tool_input || {};
  const cwd = input.cwd || process.cwd();
  const filePath = tool === 'NotebookEdit' ? ti.notebook_path : ti.file_path;
  if (!filePath) return null;

  const absReal = real(path.resolve(cwd, String(filePath)));
  const rootReal = projectRoot(cwd);
  const rel = runsSubpath(absReal, rootReal);

  if (READ_ONLY_WORKERS.has(rawType)) {
    if (tool !== 'Write') {
      return `${rawType} is read-only and may only use Write for its assigned report under Plans/runs/<slug>/ (${tool} is blocked)`;
    }
    if (!rel || !isValidWorkerReportRel(rel)) {
      return `${rawType} may only Write a .md report inside Plans/runs/<slug>/ (excluding 00-brief.md and progress.md); blocked: ${filePath}`;
    }
  }

  if (rel !== null) {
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
  const why = check(readInput());
  if (why) block(`${why}. Do not work around this guard.`);
  process.exit(0);
}

if (require.main === module) main();
module.exports = { check };
