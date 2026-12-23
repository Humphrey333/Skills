#!/usr/bin/env node
// PreToolUse guard (Bash, Read, Write, Edit, MultiEdit, NotebookEdit, Glob, Grep):
// keeps the agent inside the folders listed in ~/.agents/allowed-folders.json (plus the start
// folder and /tmp) and asks the developer before any
// SSH to another machine (AGENTS.md rule 9). Outside paths and SSH get
// permissionDecision "ask": Claude Code stops and shows the developer a yes/no prompt.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readInput, normalizeTool, emitAsk, splitCommands, resolve } = require('./lib');

const HOME = os.homedir();

/** The developer's list of allowed folders on this host: {"folders": [{"path", "access": "rw"|"ro", "note"}]}. */
const LIST_FILE = path.join(HOME, '.agents', 'allowed-folders.json');

/** The coding agents' own folders in HOME; settings files inside a folder of that name ask before a write. */
const AGENT_DIRS = ['.agents', '.claude', '.codex', '.gemini', '.antigravity', '.agy', '.herdr'];
// Two kinds of file still ask inside a listed folder: login tokens and keys (read or write), and the files
// that switch hooks and permissions on (write), or an agent could turn its own guards off unseen.
const SECRET_FILE = /(^|[-_.])(credentials?|oauth|auth|tokens?|secrets?)([-_.]|$)|^\.env|\.(key|pem)$/i;
const SOURCE_FILE = /\.(md|js|ts|py|sh|c|h|cc|cpp|hpp|html)$/;
const CONTROL_FILE = /^(settings(\.local)?\.json|hooks\.json|config\.toml)$/;

/**
 * Read the folder list. Returns {entries: [{root, write}], error}: error is null, or why the whole
 * list is unusable (then only the start folder and /tmp are allowed). A wrong entry is skipped, and
 * so is one that is, or holds, the home folder.
 */
function loadFolders(file) {
  let data;
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {
    return { entries: [], error: e.code === 'ENOENT' ? `${file} is missing` : `${file} can't be read (${e.message})` };
  }
  if (!data || !Array.isArray(data.folders)) return { entries: [], error: `${file} has no "folders" list` };
  const entries = [];
  for (const f of data.folders) {
    if (!f || typeof f.path !== 'string' || !/^(~\/|\/)/.test(f.path) || !['rw', 'ro'].includes(f.access)) continue;
    const root = real(absolute(f.path, HOME));
    if (within(real(HOME), root)) continue;
    entries.push({ root, write: f.access === 'rw' });
  }
  return { entries, error: null };
}

/** What makes abs a file to ask about although its folder is allowed, or null. */
function sensitive(abs, write, sessionRoots) {
  const r = real(abs);
  if (write && r === real(LIST_FILE)) return `changing the folder list ${abs}`;
  const inAgentDir = r.split(path.sep).some((part) => AGENT_DIRS.includes(part));
  if (!inAgentDir && sessionRoots.some((root) => within(r, root))) return null;
  const name = path.basename(r);
  const secret = SECRET_FILE.test(name) || path.basename(path.dirname(r)) === 'secrets';
  if (secret && !SOURCE_FILE.test(name)) return `login token or key file: ${abs}`;
  if (write && inAgentDir && CONTROL_FILE.test(name)) return `agent settings file: ${abs}`;
  return null;
}

/** Roots every session may read and write: /tmp, the start folder, agy workspaces and artifact folder. */
function sessionRoots(cwd, workspacePaths = [], extraRoots = []) {
  const roots = ['/tmp'];
  for (const start of [process.env.CLAUDE_PROJECT_DIR || cwd, ...workspacePaths, ...extraRoots]) {
    if (start && path.resolve(start) !== HOME && path.resolve(start) !== '/') roots.push(start);
  }
  return [...new Set(roots.map(real))];
}

/** Plugin roots (read/exec allowed from any workspace so embed and companion superpowers skills, orchestration, templates and doc-intake work). */
function pluginRoots() {
  const candidates = [
    process.env.CLAUDE_PLUGIN_ROOT,
    process.env.PLUGIN_ROOT,
    path.resolve(__dirname, '..', '..'),
    path.join(HOME, '.gemini', 'config', 'plugins', 'superpowers'),
    path.join(HOME, '.gemini', 'extensions', 'superpowers'),
  ];
  const roots = [];
  for (const dir of candidates) {
    if (dir && path.resolve(dir) !== HOME && path.resolve(dir) !== '/') roots.push(dir);
  }
  return [...new Set(roots.map(real))];
}

/** Device files any command may use. */
const DEV_OK = new Set(['/dev/null', '/dev/zero', '/dev/stdin', '/dev/stdout', '/dev/stderr', '/dev/tty', '/dev/urandom', '/dev/random']);

/** Expand ~ and $HOME, make absolute against cwd. */
function absolute(p, cwd) {
  let s = String(p);
  if (s === '~' || s.startsWith('~/')) s = HOME + s.slice(1);
  s = s.replace(/^\$\{?HOME\}?(?=\/|$)/, HOME);
  return path.resolve(cwd, s);
}

/** realpath of the longest existing prefix, so a symlink can't lead out of an allowed folder. */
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

/** True when the real path r is root or lies inside it. */
function within(r, root) {
  return r === root || r.startsWith(root.endsWith(path.sep) ? root : root + path.sep);
}

/** The deepest list entry that holds the real path r, or undefined. */
function closestEntry(r, rules) {
  return rules.entries.filter((e) => within(r, e.root)).sort((a, b) => b.root.length - a.root.length)[0];
}

/** Reason to ask before reading (or writing) abs, or null. The deepest matching list entry decides. */
function access(abs, write, rules) {
  if (DEV_OK.has(abs)) return null;
  const r = real(abs);
  if (!rules.session.some((root) => within(r, root))) {
    const entry = closestEntry(r, rules);
    const readable = entry || rules.plugin.some((root) => within(r, root));
    if (!readable) return `outside the allowed host folders: ${abs}${rules.error ? ` (${rules.error})` : ''}`;
    if (write && !(entry && entry.write)) return `write to a read-only folder: ${abs}`;
  }
  return sensitive(abs, write, rules.session);
}

/**
 * True for a shell word like /^Contents/ that only looks like a path: nothing named so stands in /.
 * A wildcard or variable there could still become a real folder, so it does not count.
 */
function notAPath(abs) {
  const top = abs.split(path.sep)[1];
  return Boolean(top) && !/[*?[{$`~]/.test(top) && !fs.existsSync(`/${top}`);
}

// Programs that only read the files they are given (find, sed, sort and cp: see readsOnly).
const READERS = new Set(['cat', 'head', 'tail', 'less', 'grep', 'egrep', 'fgrep', 'rg', 'ugrep', 'awk', 'ls', 'tree', 'wc', 'uniq',
  'cut', 'tr', 'diff', 'cmp', 'stat', 'file', 'du', 'jq', 'sha256sum', 'md5sum', 'cd', 'pwd', 'echo', 'printf', 'test', '[',
  'basename', 'dirname', 'realpath', 'readlink', 'true']);

/** True when a command does not change the files or folders named in its arguments. */
function readsOnly({ prog, args }) {
  if (READERS.has(prog)) return true;
  if (prog === 'sed') return !args.some((a) => /^-[a-zA-Z]*i|^--in-place/.test(a));
  if (prog === 'sort') return !args.some((a) => /^-[a-zA-Z]*o|^--output/.test(a));
  if (prog === 'find') return !args.some((a) => /^-(delete|exec|execdir|ok|okdir|fprint.*|fls)$/.test(a));
  return false;
}

/** The read-only list folder that holds abs (and the start folder does not), or null. */
function readOnlyRoot(abs, rules) {
  const r = real(abs);
  if (rules.session.some((root) => within(r, root))) return null;
  const entry = closestEntry(r, rules);
  return entry && !entry.write ? entry.root : null;
}

/**
 * Reason to ask when a command line names, or works in, a read-only folder and one of its commands may
 * change files; null otherwise. `cp <there> <elsewhere>` only reads.
 */
function changesReadOnly(commands, cwd, rules) {
  const simple = commands.flatMap((words) => resolve(words).map((c) => ({ ...c, xargs: words.includes('xargs') })));
  let here = readOnlyRoot(cwd, rules);
  let named = here;
  for (const c of simple) {
    const paths = c.args.flatMap(pathsInWord).map((e) => absolute(e.path, cwd));
    const roots = paths.map((p) => readOnlyRoot(p, rules));
    if (c.prog === 'cd' && paths.length) here = roots[0];
    const root = roots.find(Boolean) || here;
    named = named || root;
    // splitCommands cuts `2>&1` into `2>` and a command `1`: neither is a file or a program.
    if (/^[\d-]$/.test(c.prog)) continue;
    const target = (a, i) => (/^\d*(>>|>|&>)/.test(a) ? a.replace(/^\d*(>>|>|&>)/, '') || c.args[i + 1] || '' : '');
    if (here && c.args.some((a, i) => /^[^&/~$]/.test(target(a, i)))) {
      return `write to a read-only folder: ${here}`;
    }
    if (readsOnly(c)) continue;
    const copiesOut = c.prog === 'cp' && !here && !roots[roots.length - 1] && !c.args.some((a) => /^(-[a-zA-Z]*t|--target-directory)/.test(a));
    if (root && !copiesOut) return `write to a read-only folder: ${root} (${c.prog} may change files)`;
    if (c.xargs && named) return `write to a read-only folder: ${named} (xargs ${c.prog} may change files)`;
  }
  return null;
}

const LIST_READERS = new Set(['cat', 'head', 'tail', 'grep', 'jq', 'ls', 'wc', 'diff', 'stat', 'cd', 'echo']);

/** True when a command line names the folder list in ~/.agents and does more than read it. */
function changesList(commands, cwd) {
  const text = commands.flat().join(' ');
  if (!text.includes(path.basename(LIST_FILE))) return false;
  if (!text.includes('.agents') && real(cwd) !== real(path.dirname(LIST_FILE))) return false;
  return text.includes('>') || commands.some((words) => resolve(words).some((c) => !LIST_READERS.has(c.prog)));
}

/** Path-like parts of one shell word: the word, a --opt=value, a -Ivalue, a 2>file redirection. */
function pathsInWord(w) {
  const out = [];
  const writeRedirect = /^\d*(>>|>|&>)&?/.test(w);
  const s = w.replace(/^\d*(>>|>|<|&>)&?/, '');
  if (/^(\/|~|\$\{?HOME\}?)/.test(s) || s.split('/').includes('..')) out.push({ path: s, writeRedirect });
  const eq = s.indexOf('=');
  if (eq > 0 && /^(\/|~|\$\{?HOME\}?)/.test(s.slice(eq + 1))) out.push({ path: s.slice(eq + 1), writeRedirect: false });
  const m = /^-[A-Za-z](\/.*)$/.exec(s);
  if (m) out.push({ path: m[1], writeRedirect: false });
  return out;
}

const SYSTEM_BIN = /^\/(usr\/(local\/)?)?s?bin\/[^/]+$/;
const SSH_PROGS = new Set(['ssh', 'scp', 'sftp', 'sshpass', 'ssh-copy-id', 'mosh', 'autossh']);
const SSH_URL = /^(ssh:\/\/|git\+ssh:\/\/|[A-Za-z0-9._-]+@[A-Za-z0-9._-]+:)/;

/** Reason to ask about one simple command for SSH, or null. */
function sshReason({ prog, args }) {
  if (SSH_PROGS.has(prog)) return `${prog} ${args.join(' ')}`.trim();
  if (prog === 'rsync' && args.some((a) => /^[^/~.-][^/]*:/.test(a) || a === '-e' || /^--rsh/.test(a))) {
    return `rsync ${args.join(' ')}`;
  }
  if (prog === 'git' && args.some((a) => SSH_URL.test(a))) return `git ${args.join(' ')}`;
  return null;
}

/** Paths a tool call touches, from its input. */
function toolPaths(tool, ti) {
  switch (tool) {
    case 'Read': case 'Write': case 'Edit': case 'MultiEdit': return [ti.file_path];
    case 'NotebookEdit': return [ti.notebook_path];
    case 'Glob': return [ti.path, /^(\/|~)/.test(ti.pattern || '') ? ti.pattern.replace(/[*?[{].*$/, '') : null];
    case 'Grep': return [ti.path];
    default: return [];
  }
}

const READ_ONLY_TOOLS = new Set(['Read', 'Glob', 'Grep']);

// A word no real command holds: it marks a place in a command line.
const MARK = '\u0001';
const PYTHON = /^python(3(\.\d+)?)?$/;
const RUNS_STDIN = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'xargs', 'eval', 'source', '.', 'ssh', 'parallel']);

/** The words before the end of shell, or null when that place is inside quotes or a comment. */
function wordsAtEnd(shell) {
  const last = splitCommands(`${shell} ${MARK}`).pop() || [];
  return last[last.length - 1] === MARK ? last.slice(0, -1) : null;
}

/** True when these words run Python on the script it gets from stdin. */
function runsPythonStdin(words) {
  const found = resolve(words);
  if (found.length !== 1 || !PYTHON.test(found[0].prog)) return false;
  const operands = found[0].args.filter((a, i, all) => !/^\d*(>>|>|<|&>)/.test(a) && !/^\d*(>>|>|<|&>)$/.test(all[i - 1] || ''));
  return operands.every((a) => a === '-' || /^-[a-zA-Z]+$/.test(a)) && !operands.some((a) => /^-[a-zA-Z]*[cm]/.test(a));
}

/**
 * Take the inline Python scripts (`python3 - <<'EOF'`) out of a command line.
 * Returns {shell, scripts}: the command line without those bodies, and the bodies. A heredoc that is
 * not surely read by Python alone stays in shell, where it is checked as commands.
 */
function takeScripts(command) {
  const scripts = [];
  let shell = '';      // what is kept, for the shell checks
  let outline = '';    // the same without any heredoc body, to know where quotes are open
  let pos = 0;
  const keep = (end) => { shell += command.slice(pos, end); outline += command.slice(pos, end); pos = end; };
  for (let at = command.indexOf('<<'); at >= 0; at = command.indexOf('<<', pos)) {
    keep(at);
    const words = wordsAtEnd(outline);
    if (!words || command[at + 2] === '<') { keep(at + (command[at + 2] === '<' ? 3 : 2)); continue; }
    const m = /^<<(-?)[ \t]*(?:'([\w.-]+)'|"([\w.-]+)"|([\w.-]+))(?=[\s;&|>)]|$)/.exec(command.slice(at));
    const eol = command.indexOf('\n', at);
    if (!m || eol < 0) break;
    const rest = command.slice(at + m[0].length, eol);
    // One heredoc per line, and a line that ends where it seems to.
    if (rest.includes('<<') || rest.endsWith('\\') || !wordsAtEnd(`${outline} ${rest}`)) break;
    const delimiter = m[2] || m[3] || m[4];
    const lines = command.slice(eol + 1).split('\n');
    const n = lines.findIndex((l) => (m[1] ? l.replace(/^\t+/, '') : l) === delimiter);
    if (n < 0) break;
    const body = lines.slice(0, n).join('\n');
    const end = eol + 1 + lines.slice(0, n + 1).join('\n').length;
    const intoShell = splitCommands(rest).some((w) => resolve(w).some((c) => RUNS_STDIN.has(c.prog)));
    // With an unquoted delimiter the shell expands $x, $(...) and `...` in the body first.
    if (runsPythonStdin(words) && !intoShell && !(m[4] && /[$`\\]/.test(body))) {
      scripts.push(body);
      shell += ` ${rest}`;
    } else {
      shell += command.slice(at, end);
    }
    outline += ` ${rest}`;
    pos = end;
  }
  return { shell: shell + command.slice(pos), scripts };
}

const PY_STRING = /(['"])((?:\\.|(?!\1)[^\\\n])*)\1/g;
// Calls that open or list the path they get: here even '/' or a wildcard is meant as a path.
const PY_PATH_CALL = /(?:\b(?:open|listdir|walk|scandir|i?glob|chdir|rmtree|Path|remove|unlink|stat|exists|isdir|isfile|expanduser))\(\s*[rbuf]*$/;
const PY_SHELL_CALL = /(?:\bos\.(?:system|popen)|\b(?:run|call|check_call|check_output|Popen|getoutput|getstatusoutput))\(\s*[rbuf]*$/;
const PY_STARTS = /\bsubprocess\b|\bos\.(system|popen|exec|spawn|posix_spawn)|\bpexpect\b|\bpty\b/;
const PY_WRITES = new RegExp([
  String.raw`,\s*(mode\s*=\s*)?['"][rbt]*[wax+][rbt+]*['"]`,
  String.raw`\.(write_text|write_bytes|unlink|touch|mkdir|rmdir|rename|symlink_to|hardlink_to|chmod)\(`,
  String.raw`\bos\.(remove|unlink|rename|renames|replace|rmdir|removedirs|mkdir|makedirs|symlink|link|truncate|chmod|chown|open)\(`,
  String.raw`\bshutil\.(rmtree|move|copy\w*)\(`,
].join('|'));

/**
 * Reason to ask about an inline Python script, or null. It looks at the quoted text only: a path the
 * script builds from pieces is not seen.
 */
function checkScript(body, cwd, rules, shell) {
  if (/^\s*(import|from)\s+(paramiko|fabric|asyncssh)\b/m.test(body)) return 'SSH to another machine: Python SSH module';
  const starts = PY_STARTS.test(body);
  const writes = starts || PY_WRITES.test(body);
  const list = path.basename(LIST_FILE);
  if (writes && body.includes(list) && (`${shell}${body}`.includes('.agents') || real(cwd) === real(path.dirname(LIST_FILE)))) {
    return `changing the folder list ${LIST_FILE}`;
  }
  for (const m of body.matchAll(PY_STRING)) {
    const text = m[2];
    const before = body.slice(Math.max(0, m.index - 60), m.index);
    if (starts && (SSH_PROGS.has(text) || SSH_URL.test(text))) return `SSH to another machine: ${text}`;
    if (PY_SHELL_CALL.test(before)) {
      const why = checkShell(text, cwd, rules);
      if (why) return why;
    }
    if (!/^(\/|~\/|~$|\$\{?HOME\}?\/)/.test(text) && !/^\.\.\/|\/\.\.(\/|$)/.test(text)) continue;
    const abs = absolute(text, cwd);
    const top = abs.split(path.sep)[1];
    if (notAPath(abs) || ((!top || text === '~' || /[*?[\s]/.test(top)) && !PY_PATH_CALL.test(before))) continue;
    const why = access(abs, writes, rules);
    if (why) return why;
  }
  return null;
}

/** Reason to ask about a shell command line without inline scripts, or null. */
function checkShell(line, cwd, rules) {
  const commands = splitCommands(line);
  if (changesList(commands, cwd)) return `changing the folder list ${LIST_FILE}`;
  const changes = changesReadOnly(commands, cwd, rules);
  if (changes) return changes;
  for (const words of commands) {
    const asRoot = words.includes('sudo') || words.includes('doas');   // root can create a new folder in /
    const skip = (abs) => !asRoot && notAPath(abs);
    for (const c of resolve(words)) {
      const ssh = sshReason(c);
      if (ssh) return `SSH to another machine: ${ssh}`;
      // A program named by path (e.g. a toolchain in /opt) must be inside too; PATH lookups, system bins and bundled plugin scripts are fine.
      if (c.path && c.path.includes('/')) {
        const abs = absolute(c.path, cwd);
        const why = SYSTEM_BIN.test(abs) || skip(abs) ? null : access(abs, false, rules);
        if (why) return `program ${why}`;
      }
      for (const [i, a] of c.args.entries()) {
        // "> file": the operator is its own word, so the path after it is a write too.
        const afterRedirect = /^\d*(>>|>|&>)$/.test(c.args[i - 1] || '');
        for (const entry of pathsInWord(a)) {
          const abs = absolute(entry.path, cwd);
          const why = skip(abs) ? null : access(abs, entry.writeRedirect || afterRedirect, rules);
          if (why) return why;
        }
      }
    }
  }
  return null;
}

/** Decide for one hook input; returns a reason to ask, or null to let it run. */
function check(input, { listFile = LIST_FILE } = {}) {
  const { tool, ti, cwd, workspacePaths } = normalizeTool(input);
  const extraRoots = input && input.artifactDirectoryPath ? [input.artifactDirectoryPath] : [];
  const rules = { session: sessionRoots(cwd, workspacePaths, extraRoots), plugin: pluginRoots(), ...loadFolders(listFile) };
  if (tool === 'Bash') {
    const { shell, scripts } = takeScripts(String(ti.command || ''));
    const why = checkShell(shell, cwd, rules);
    if (why) return why;
    for (const body of scripts) {
      const reason = checkScript(body, cwd, rules, shell);
      if (reason) return `inline Python: ${reason}`;
    }
    return null;
  }
  for (const p of toolPaths(tool, ti)) {
    if (!p) continue;
    const why = access(absolute(p, cwd), !READ_ONLY_TOOLS.has(tool), rules);
    if (why) return why;
  }
  return null;
}

function main() {
  const input = readInput();
  const why = check(input);
  if (why) emitAsk(input, `[embed path-guard] ${why} (AGENTS.md rule 9). Only the developer's yes allows it; the developer lists allowed folders in ~/.agents/allowed-folders.json.`, { force: true });
  process.exit(0);
}

if (require.main === module) main();
module.exports = { check };
