#!/usr/bin/env node
// SessionStart (Claude startup|clear|compact; Antigravity SessionStart): inject the
// canonical agent-neutral AGENTS.md (~/.agents/AGENTS.md, falling back to this plugin's
// AgentMD/AGENTS.md or rules/AGENTS.md) into session context.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readInput, isAgy, emitSessionContext, emitNoop } = require('./lib');

const INSTALLED = path.join(os.homedir(), '.agents', 'AGENTS.md');
const GEMINI_MD = path.join(os.homedir(), '.gemini', 'GEMINI.md');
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

function main() {
  const input = readInput();
  if (process.env.EMBED_AGENTS_HOOK === '0') emitNoop(input);
  const file = resolvePath();
  if (!file || !fs.existsSync(file)) emitNoop(input);
  const body = fs.readFileSync(file, 'utf8').trim();
  if (!body) emitNoop(input);
  // Avoid double-loading in Antigravity if ~/.gemini/GEMINI.md already holds identical text.
  if (isAgy(input) && process.env.EMBED_AGENTS_HOOK !== '1' && fs.existsSync(GEMINI_MD)) {
    try {
      if (fs.readFileSync(GEMINI_MD, 'utf8').trim() === body) emitNoop(input);
    } catch (_) { /* ignore */ }
  }
  const header = `[embed] Global rules loaded from ${file} (agent-neutral AGENTS.md):\n\n`;
  emitSessionContext(input, header + body);
}

try { main(); } catch (e) { process.stderr.write(`[embed agents-load] ${e.message}\n`); process.exit(0); }
