#!/usr/bin/env node
// SessionStart (Claude startup|clear|compact; Antigravity SessionStart): inject the
// canonical agent-neutral AGENTS.md (~/.agents/AGENTS.md, falling back to this plugin's
// AgentMD/AGENTS.md or rules/AGENTS.md) into session context. A Claude worker
// started by scripts/embed-run.py (EMBED_WORKER set) gets nothing here: the script gives it the
// whole file with --append-system-prompt-file, because Claude Code cuts hook text over about
// 10,000 characters to a preview.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readInput, isAgy, emitSessionContext, emitNoop } = require('./lib');

const INSTALLED = path.join(os.homedir(), '.agents', 'AGENTS.md');
const GEMINI_MD = path.join(os.homedir(), '.gemini', 'GEMINI.md');
const CLAUDE_MD = process.env.EMBED_CLAUDE_MD || path.join(os.homedir(), '.claude', 'CLAUDE.md');
// A line such as '@~/.agents/AGENTS.md' or '@AGENTS.md' in CLAUDE.md: Claude Code loads it itself.
const AGENTS_IMPORT = /^@\S*AGENTS\.md\s*$/m;
const FALLBACKS = [
  path.resolve(__dirname, '..', '..', 'AgentMD', 'AGENTS.md'),
  path.resolve(__dirname, '..', '..', 'rules', 'AGENTS.md'),
  path.resolve(__dirname, '..', '..', 'AGENTS.md'),
];

function resolvePath() {
  if (process.env.EMBED_AGENTS_MD) return process.env.EMBED_AGENTS_MD;
  if (fs.existsSync(INSTALLED)) return INSTALLED;
  for (const p of FALLBACKS) if (fs.existsSync(p)) return p;
  return '';
}

/**
 * True when ~/.claude/CLAUDE.md (or EMBED_CLAUDE_MD) already imports an AGENTS.md.
 * How it works: looks for a whole line '@<path>AGENTS.md'; then injecting it here would load
 * the same rules twice in every Claude Code session.
 */
function claudeImportsAgents() {
  try { return AGENTS_IMPORT.test(fs.readFileSync(CLAUDE_MD, 'utf8')); } catch (_) { return false; }
}

function main() {
  const input = readInput();
  const file = resolvePath();
  if (!file || !fs.existsSync(file)) emitNoop(input);
  const body = fs.readFileSync(file, 'utf8').trim();
  if (!body) emitNoop(input);
  // Avoid double-loading in Antigravity if ~/.gemini/GEMINI.md already holds identical text.
  if (isAgy(input) && fs.existsSync(GEMINI_MD)) {
    try {
      if (fs.readFileSync(GEMINI_MD, 'utf8').trim() === body) emitNoop(input);
    } catch (_) { /* ignore */ }
  }
  // The main Claude Code session loads AGENTS.md through a CLAUDE.md import: do not load it twice.
  if (!isAgy(input) && (process.env.EMBED_WORKER || claudeImportsAgents())) emitNoop(input);
  const header = `[embed] Global rules loaded from ${file} (agent-neutral AGENTS.md):\n\n`;
  emitSessionContext(input, header + body);
}

try { main(); } catch (e) { process.stderr.write(`[embed agents-load] ${e.message}\n`); process.exit(0); }
