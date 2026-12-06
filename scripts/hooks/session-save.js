#!/usr/bin/env node
// Stop and PreCompact: write ~/.agents/Sessions/<date>-<id>-session.md from the transcript
// (requests, slash commands, files changed, agents and skills used, last answer), and delete
// session files older than 30 days. Adapted from everything-claude-code's session-end.js and
// pre-compact.js (MIT): same idea of a dated session file, rebuilt from the transcript.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readInput, emitNoop, run } = require('./lib');

const DIR = process.env.EMBED_SESSIONS_DIR || path.join(os.homedir(), '.agents', 'Sessions');
const KEEP_DAYS = 30;
const MAX_REQUESTS = 10;

/** Remove tokens, passwords and keys before anything is stored. */
function redact(s) {
  return s
    .replace(/\b[0-9a-f]{40}\b/gi, '[redacted]')
    .replace(/\b(gh[pousr]_|sk-|fc-|glpat-)[A-Za-z0-9_-]{10,}/g, '[redacted]')
    .replace(/((?:token|password|passwd|secret|api[_-]?key)\s*[=:]\s*)\S+/gi, '$1[redacted]');
}

function clip(s, n) {
  s = s.replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n)}…` : s;
}

/** Text of a user message that a person typed, or null (tool results, reminders, outputs). */
function userText(content) {
  let s = typeof content === 'string' ? content
    : Array.isArray(content) ? content.filter((b) => b.type === 'text').map((b) => b.text).join('\n') : '';
  if (!s) return null;
  const cmd = s.match(/<command-name>([^<]*)<\/command-name>[\s\S]*?<command-args>([^<]*)<\/command-args>/);
  if (cmd) return { command: `${cmd[1].trim()} ${cmd[2].trim()}`.trim() };
  if (/^\s*</.test(s) || /^This session is being continued/.test(s) || /^\[Request interrupted/.test(s)) return null;
  return s;
}

function parse(file) {
  const r = { requests: [], commands: [], files: new Set(), agents: new Map(), skills: new Set(), last: '', branch: '', started: '' };
  let lines = [];
  try { lines = fs.readFileSync(file, 'utf8').split('\n'); } catch (_) { return r; }
  for (const line of lines) {
    if (!line.includes('"message"')) continue;
    let o;
    try { o = JSON.parse(line); } catch (_) { continue; }
    if (o.isSidechain || o.isMeta) continue;
    if (!r.started && o.timestamp) r.started = o.timestamp;
    if (o.gitBranch) r.branch = o.gitBranch;
    const c = (o.message || {}).content;
    if (o.type === 'user') {
      const t = userText(c);
      if (t && t.command) r.commands.push(t.command);
      else if (t) r.requests.push(t);
    } else if (o.type === 'assistant' && Array.isArray(c)) {
      for (const b of c) {
        if (b.type === 'text' && b.text.trim()) r.last = b.text;
        if (b.type !== 'tool_use') continue;
        const inp = b.input || {};
        if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(b.name)) r.files.add(inp.file_path || inp.notebook_path);
        if (b.name === 'Agent' || b.name === 'Task') {
          const a = inp.subagent_type || 'general-purpose';
          r.agents.set(a, (r.agents.get(a) || 0) + 1);
        }
        if (b.name === 'Skill' && inp.skill) r.skills.add(inp.skill);
      }
    }
  }
  return r;
}

/** Remove session files older than KEEP_DAYS. */
function prune() {
  const limit = Date.now() - KEEP_DAYS * 86400e3;
  for (const f of fs.readdirSync(DIR)) {
    if (!/-session\.md$/.test(f)) continue;
    const p = path.join(DIR, f);
    try { if (fs.statSync(p).mtimeMs < limit) fs.rmSync(p); } catch (_) { /* gone */ }
  }
}

/** Extract previously saved requests from an existing session note (for non-Claude transcripts). */
function readSavedRequests(mdText) {
  const out = [];
  const firstMatch = mdText.match(/^## First request\n([^\n]+)/m);
  if (firstMatch) {
    const val = firstMatch[1].trim();
    if (val && val !== 'none') out.push(val);
  }
  const recentMatch = mdText.match(/^## Recent requests[^\n]*\n([\s\S]*?)(?:\n## |$)/m);
  if (recentMatch) {
    for (const line of recentMatch[1].split('\n')) {
      const m = line.match(/^- (.+)$/);
      if (m && m[1].trim() !== 'none') out.push(m[1].trim());
    }
  }
  return out;
}

function main() {
  const input = readInput();
  const rawId = String(input.session_id || input.conversationId || '');
  const id = rawId.slice(0, 8);
  const tpath = input.transcript_path || input.transcriptPath || '';
  if (!id || (!tpath && !input.lastUserInput)) emitNoop(input);
  const ws = Array.isArray(input.workspacePaths) ? input.workspacePaths[0] : '';
  const cwd = input.cwd || ws || process.cwd();
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });

  const git = (...a) => { const x = run('git', ['-C', cwd, ...a]); return x.code === 0 ? x.out.trim() : ''; };
  const worktree = git('rev-parse', '--show-toplevel');
  const common = git('rev-parse', '--path-format=absolute', '--git-common-dir');
  const repo = common ? path.dirname(common) : '';

  const t = tpath ? parse(tpath) : { requests: [], commands: [], files: new Set(), agents: new Map(), skills: new Set(), last: '', branch: '', started: '' };
  const existing = fs.readdirSync(DIR).find((f) => f.endsWith(`-${id}-session.md`));
  const date = (t.started || new Date().toISOString()).slice(0, 10);
  const file = path.join(DIR, existing || `${date}-${id}-session.md`);

  let existingText = '';
  let compactions = [];
  if (existing) {
    existingText = fs.readFileSync(file, 'utf8');
    compactions = existingText.split('\n').filter((l) => l.startsWith('- Compacted '));
  }
  if (!t.requests.length && input.lastUserInput) {
    const prev = existingText ? readSavedRequests(existingText) : [];
    const latest = String(input.lastUserInput);
    const latestClipped = clip(redact(latest), 300);
    if (prev.length) {
      t.requests.push(...prev);
      const prevLast = prev[prev.length - 1];
      if (prevLast !== latestClipped && !(prev.length === 1 && prevLast === clip(redact(latest), 600))) {
        t.requests.push(latest);
      }
    } else {
      t.requests.push(latest);
    }
  }
  if ((input.hook_event_name || input.hookEventName) === 'PreCompact') {
    compactions.push(`- Compacted ${new Date().toISOString().slice(0, 16).replace('T', ' ')} (${input.trigger || 'auto'})`);
  }

  const first = t.requests.length ? clip(redact(t.requests[0]), 600) : 'none';
  const recent = t.requests.slice(1).slice(-MAX_REQUESTS).map((s) => `- ${clip(redact(s), 300)}`);
  const commands = [...new Set(t.commands)].slice(-MAX_REQUESTS).map((s) => `- ${clip(redact(s), 300)}`);
  const agents = [...t.agents].map(([a, n]) => `${a} ×${n}`).join(', ') || 'none';
  const allFiles = [...t.files].filter(Boolean);
  const files = allFiles.slice(-40).map((f) => `- ${f}`);
  if (allFiles.length > 40) files.unshift(`- (${allFiles.length - 40} earlier files not listed)`);
  const md = [
    `# Session ${date} ${id}`,
    '',
    `- Session: ${rawId}`,
    `- Worktree: ${worktree || cwd}`,
    `- Repo: ${repo || cwd}`,
    `- Branch: ${t.branch || git('rev-parse', '--abbrev-ref', 'HEAD') || 'none'}`,
    `- Updated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    '',
    '## First request',
    first,
    '',
    '## Commands run',
    ...(commands.length ? commands : ['- none']),
    '',
    `## Recent requests (last ${recent.length} of ${Math.max(t.requests.length - 1, 0)})`,
    ...(recent.length ? recent : ['- none']),
    '',
    '## Files changed',
    ...(files.length ? files : ['- none']),
    '',
    '## Agents and skills used',
    `- Agents: ${agents}`,
    `- Skills: ${[...t.skills].join(', ') || 'none'}`,
    '',
    '## Last answer',
    clip(redact(t.last), 1500) || 'none',
    '',
    ...(compactions.length ? ['## Compactions', ...compactions, ''] : []),
  ].join('\n');

  fs.writeFileSync(file, md, { mode: 0o600 });
  prune();
  emitNoop(input);
}

try { main(); } catch (e) { process.stderr.write(`[embed session-save] ${e.message}\n`); process.exit(0); }
