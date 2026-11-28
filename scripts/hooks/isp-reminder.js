#!/usr/bin/env node
// PreToolUse (Write, Edit, MultiEdit) on *.isp: remind to load embed:isp-tuning first,
// unless this session already loaded it. Adds context only; never blocks.
'use strict';
const fs = require('fs');
const { readInput, addContext } = require('./lib');

function main() {
  const input = readInput();
  const file = String((input.tool_input || {}).file_path || '');
  if (!/\.isp$/i.test(file)) process.exit(0);
  let loaded = false;
  try {
    const t = fs.readFileSync(input.transcript_path || '', 'utf8');
    loaded = /"skill"\s*:\s*"embed:isp-tuning"/.test(t) || t.includes('skills/isp-tuning/SKILL.md');
  } catch (_) { /* no transcript: remind */ }
  if (loaded) process.exit(0);
  addContext('PreToolUse', `[embed] ${file} is a Jetson ISP tuning file. Load the skill embed:isp-tuning first (Skill tool) and follow it before changing this file.`);
}

main();
