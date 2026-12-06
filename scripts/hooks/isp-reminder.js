#!/usr/bin/env node
// PreToolUse (Claude Write|Edit|MultiEdit; Antigravity write_file|edit_file|...) on *.isp:
// remind to load isp-tuning first, unless this session already loaded it.
'use strict';
const fs = require('fs');
const { readInput, isAgy, normalizeTool, addContext, emitAsk } = require('./lib');

function main() {
  const input = readInput();
  const { ti } = normalizeTool(input);
  const file = String(ti.file_path || '');
  if (!/\.isp$/i.test(file)) process.exit(0);
  const tpath = input.transcript_path || input.transcriptPath || '';
  let loaded = false;
  try {
    const t = fs.readFileSync(tpath, 'utf8');
    loaded = /"skill"\s*:\s*"embed:isp-tuning"/.test(t) || t.includes('skills/isp-tuning/SKILL.md');
  } catch (_) { /* no transcript: remind */ }
  if (loaded) process.exit(0);
  const msg = `[embed] ${file} is a Jetson ISP tuning file. Load the skill isp-tuning first and follow it before changing this file.`;
  if (isAgy(input)) emitAsk(input, msg);
  addContext('PreToolUse', `${msg.replace('Load the skill isp-tuning first', 'Load the skill embed:isp-tuning first (Skill tool)')}`);
}

main();
