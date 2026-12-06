#!/usr/bin/env node
// SessionStart (startup, clear, compact): inject the canonical agent-neutral AGENTS.md
// (~/.agents/AGENTS.md, falling back to this plugin's AgentMD/AGENTS.md) into session context.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readInput, addContext } = require('./lib');

const INSTALLED = path.join(os.homedir(), '.agents', 'AGENTS.md');
const FALLBACK = path.resolve(__dirname, '..', '..', 'AgentMD', 'AGENTS.md');

function resolvePath() {
  if (process.env.EMBED_AGENTS_MD) return process.env.EMBED_AGENTS_MD;
  if (fs.existsSync(INSTALLED)) return INSTALLED;
  if (fs.existsSync(FALLBACK)) return FALLBACK;
  return '';
}

function main() {
  readInput(); // drain stdin cleanly
  if (process.env.EMBED_AGENTS_HOOK === '0') process.exit(0);
  const file = resolvePath();
  if (!file || !fs.existsSync(file)) process.exit(0);
  const body = fs.readFileSync(file, 'utf8').trim();
  if (!body) process.exit(0);
  const header = `[embed] Global rules loaded from ${file} (agent-neutral AGENTS.md):\n\n`;
  addContext('SessionStart', header + body);
}

try { main(); } catch (e) { process.stderr.write(`[embed agents-load] ${e.message}\n`); process.exit(0); }
