#!/usr/bin/env node
// PostToolUse (Claude Write|Edit|MultiEdit; Antigravity write_file|edit_file|...): warn
// about clang-format, checkpatch.pl and dtc findings in the file just written.
// Warnings only; never blocks, never changes the file.
'use strict';
const fs = require('fs');
const path = require('path');
const { readInput, normalizeTool, emitPostWarning, emitNoop, run, have, findUp } = require('./lib');

const C_EXT = /\.(c|h|cc|cpp|cxx|hh|hpp|hxx)$/;
const MAX_LINES = 15;

/** First lines of a tool's output, for the warning. */
function head(text) {
  const lines = text.trim().split('\n').filter(Boolean);
  const more = lines.length > MAX_LINES ? `\n  … ${lines.length - MAX_LINES} more lines` : '';
  return lines.slice(0, MAX_LINES).map((l) => `  ${l}`).join('\n') + more;
}

/** The nearest scripts/checkpatch.pl: in an ancestor, or in an ancestor's kernel/<tree>/. */
function findCheckpatch(dir) {
  return findUp(dir, (d) => {
    const own = path.join(d, 'scripts', 'checkpatch.pl');
    if (fs.existsSync(own)) return own;
    const k = path.join(d, 'kernel');
    if (fs.existsSync(k) && fs.statSync(k).isDirectory()) {
      for (const t of fs.readdirSync(k)) {
        const p = path.join(k, t, 'scripts', 'checkpatch.pl');
        if (fs.existsSync(p)) return p;
      }
    }
    return null;
  });
}

/** Include dirs for cpp on a .dts: the file's folder and every ancestor's include/ up to the repo top. */
function dtsIncludes(file) {
  const dirs = [path.dirname(file)];
  const top = run('git', ['-C', path.dirname(file), 'rev-parse', '--show-toplevel']).out.trim();
  let d = path.dirname(file);
  for (;;) {
    const inc = path.join(d, 'include');
    if (fs.existsSync(inc)) dirs.push(inc);
    if (d === top || path.dirname(d) === d) break;
    d = path.dirname(d);
  }
  return dirs;
}

function checkC(file, warnings) {
  const dir = path.dirname(file);
  if (findUp(dir, (d) => fs.existsSync(path.join(d, '.clang-format')) && d)) {
    if (have('clang-format')) {
      const r = run('clang-format', ['--dry-run', '--Werror', file]);
      if (r.code !== 0) warnings.push(`clang-format: ${path.basename(file)} is not formatted to the project's .clang-format:\n${head(r.out)}`);
    } else warnings.push('clang-format: not installed (bash AgentMD/init.sh --check)');
  }
  if (/\.(c|h)$/.test(file)) {
    const cp = findCheckpatch(dir);
    if (cp) {
      const r = run('perl', [cp, '--no-tree', '--terse', '--show-types', '-f', file], { cwd: path.dirname(path.dirname(cp)) });
      const issues = r.out.split('\n').filter((l) => /: (ERROR|WARNING|CHECK):/.test(l));
      if (issues.length) warnings.push(`checkpatch.pl (${cp}):\n${head(issues.join('\n'))}`);
    }
  }
}

function checkDts(file, warnings) {
  if (/\.dtsi$/.test(file)) return; // a fragment: checked through the .dts that includes it
  if (!have('dtc')) { warnings.push('dtc: not installed (bash AgentMD/init.sh --check)'); return; }
  const src = fs.readFileSync(file, 'utf8');
  let input = file;
  let tmp = null;
  if (/^\s*#include\b/m.test(src)) {
    tmp = path.join(require('os').tmpdir(), `embed-dtc-${process.pid}.dts`);
    const inc = dtsIncludes(file).flatMap((d) => ['-I', d]);
    const r = run('cpp', ['-nostdinc', '-undef', '-D__DTS__', '-x', 'assembler-with-cpp', ...inc, '-o', tmp, file]);
    if (r.code !== 0) {
      warnings.push(`dtc: skipped, cpp could not resolve the includes of ${path.basename(file)}:\n${head(r.out)}`);
      return;
    }
    input = tmp;
  }
  const r = run('dtc', ['-@', '-I', 'dts', '-O', 'dtb', '-o', '/dev/null', input]);
  if (tmp) fs.rmSync(tmp, { force: true });
  const out = r.out.trim();
  if (r.code !== 0 || out) warnings.push(`dtc on ${path.basename(file)} (exit ${r.code}):\n${head(out)}`);
}

function main() {
  const input = readInput();
  if (input && input.error) emitNoop(input);
  const { ti } = normalizeTool(input);
  const file = ti.file_path;
  if (!file || !fs.existsSync(file)) emitNoop(input);
  const warnings = [];
  try {
    if (C_EXT.test(file)) checkC(file, warnings);
    else if (/\.(dts|dtsi|dtso)$/.test(file)) checkDts(file, warnings);
  } catch (e) {
    warnings.push(`check error: ${e.message}`);
  }
  if (!warnings.length) emitNoop(input);
  emitPostWarning(input, file, `[embed post-edit] Warnings for ${file} (fix them in the same todo, or say why not):\n${warnings.join('\n')}`);
}

main();
