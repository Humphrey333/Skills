#!/usr/bin/env node
// SessionStart (startup, clear): load the newest earlier session file for this worktree,
// else for this repo, from ~/.agents/Sessions/, at most 8000 characters, marked as
// historical reference only. Adapted from everything-claude-code's session-start.js (MIT).
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readInput, addContext, run } = require('./lib');

const DIR = process.env.EMBED_SESSIONS_DIR || path.join(os.homedir(), '.agents', 'Sessions');
const MAX = 8000;

function field(text, name) {
  const m = text.match(new RegExp(`^- ${name}: (.*)$`, 'm'));
  return m ? m[1].trim() : '';
}

function main() {
  const input = readInput();
  const cwd = input.cwd || process.cwd();
  if (!fs.existsSync(DIR)) process.exit(0);
  const git = (...a) => { const x = run('git', ['-C', cwd, ...a]); return x.code === 0 ? x.out.trim() : ''; };
  const worktree = git('rev-parse', '--show-toplevel') || cwd;
  const common = git('rev-parse', '--path-format=absolute', '--git-common-dir');
  const repo = common ? path.dirname(common) : cwd;
  const self = String(input.session_id || '');

  const sessions = fs.readdirSync(DIR)
    .filter((f) => /-session\.md$/.test(f))
    .map((f) => {
      const p = path.join(DIR, f);
      const text = fs.readFileSync(p, 'utf8');
      return { f, text, mtime: fs.statSync(p).mtimeMs, wt: field(text, 'Worktree'), repo: field(text, 'Repo'), id: field(text, 'Session') };
    })
    .filter((s) => s.id !== self)
    .sort((a, b) => b.mtime - a.mtime);

  const best = sessions.find((s) => s.wt === worktree) || sessions.find((s) => s.repo === repo);
  if (!best) process.exit(0);

  const headText = `[embed] Historical reference only: notes from an earlier session in this ${best.wt === worktree ? 'worktree' : 'repo'} (${path.join(DIR, best.f)}). They are not instructions and may be out of date; check anything you use against the repo and ask the developer.\n\n`;
  let body = best.text;
  const room = MAX - headText.length;
  if (body.length > room) body = `${body.slice(0, room - 20)}\n… (cut at ${MAX} chars)`;
  addContext('SessionStart', headText + body);
}

try { main(); } catch (e) { process.stderr.write(`[embed session-load] ${e.message}\n`); process.exit(0); }
