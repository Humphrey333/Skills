#!/usr/bin/env node
// PreToolUse guard (Read, Grep, WebFetch, Firecrawl, Bash): no agent opens a PDF, on disk
// or online. doc-intake.sh scans it and converts it with pdf2md; agents read the .md
// (AGENTS.md rule 2). A PDF link that shows no sign of "pdf" is not recognised.
// Claude Code: exit 2 = blocked.
'use strict';
const path = require('path');
const { readInput, normalizeTool, emitBlock, splitCommands, resolve } = require('./lib');

// Programs whose only use is getting text or pictures out of a PDF.
const PDF_PROG = new Set(['pdftotext', 'pdftohtml', 'pdftoppm', 'pdftocairo', 'pdfgrep', 'mutool', 'pdf2txt', 'pdf2txt.py', 'ps2ascii']);
// Programs that print a file; blocked only on a .pdf argument.
const PRINT_PROG = new Set(['cat', 'less', 'more', 'head', 'tail', 'strings', 'bat', 'xxd', 'base64']);
const FETCH_PROG = new Set(['curl', 'wget']);

/** True for a path that names a PDF file. */
function isPdfFile(p) {
  return /\.pdf$/i.test(String(p || ''));
}

/** True for a link that names a PDF: x.pdf (also before ? # &), or a /pdf/ or final /pdf part. */
function isPdfUrl(u) {
  const s = String(u || '');
  if (!/^https?:\/\//i.test(s)) return false;
  if (/\.pdf([?#&]|$)/i.test(s)) return true;
  const page = s.replace(/[?#].*$/, '');
  return /\/pdf(\/|$)/i.test(page) && !/(\.html?|\/)$/i.test(page);
}

/** True when a curl or wget call fetches no body: a HEAD request, or output to /dev/null. */
function fetchesNothing(prog, args) {
  if (args.includes('/dev/null') || args.includes('--spider')) return true;
  return prog === 'curl' && args.some((a) => a === '--head' || /^-[A-Za-z]*I[A-Za-z]*$/.test(a));
}

/** What a simple shell command opens as a PDF, or null. */
function checkCommand({ prog, args }) {
  if (PDF_PROG.has(prog)) return prog;
  if (PRINT_PROG.has(prog)) {
    const file = args.find(isPdfFile);
    return file ? `${prog} ${file}` : null;
  }
  if (FETCH_PROG.has(prog) && !fetchesNothing(prog, args)) {
    const url = args.find(isPdfUrl);
    return url ? `${prog} ${url}` : null;
  }
  return null;
}

/** What a tool call opens as a PDF, or null. */
function check(tool, ti) {
  if (tool === 'Read') return isPdfFile(ti.file_path) ? ti.file_path : null;
  if (tool === 'Grep') return isPdfFile(ti.path) ? ti.path : null;
  if (tool === 'Bash') {
    for (const words of splitCommands(String(ti.command || ''))) {
      // `command -v pdftotext` only asks whether the program exists.
      if (words[0] === 'command' && /^-[vV]$/.test(words[1] || '')) continue;
      for (const c of resolve(words)) {
        const hit = checkCommand(c);
        if (hit) return hit;
      }
    }
    return null;
  }
  // WebFetch and the Firecrawl tools: any input value that is a PDF link or file.
  const values = Object.values(ti).flat().filter((v) => typeof v === 'string');
  return values.find((v) => isPdfUrl(v) || (!/\s/.test(v) && isPdfFile(v))) || null;
}

function main() {
  const input = readInput();
  const { tool, ti } = normalizeTool(input);
  const hit = check(tool, ti);
  if (hit) {
    const script = path.resolve(__dirname, '..', 'doc-intake.sh');
    emitBlock(input, `${hit}: a PDF is never opened directly (AGENTS.md rule 2). docs-researcher and docs-verifier `
      + `convert it with: bash "${script}" <project dir> <https-url | Docs/incoming/<file>> --why "<why>"; then Grep `
      + 'Docs/<name>.md and Read around the hit. Any other agent reads the converted .md, or adds a `needed` row to '
      + 'Docs/REQUIRED_DOCS.md. Do not work around this guard.');
  }
  process.exit(0);
}

if (require.main === module) main();
module.exports = { check, isPdfUrl, isPdfFile };
