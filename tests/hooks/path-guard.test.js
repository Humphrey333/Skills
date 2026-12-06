#!/usr/bin/env node
// Checks scripts/hooks/path-guard.js: allowed calls pass (null), outside paths and SSH ask.
// Run: node tests/hooks/path-guard.test.js   (exit 0 = all pass)
'use strict';
const os = require('os');
const path = require('path');
const { check } = require('../../scripts/hooks/path-guard');

const HOME = os.homedir();
const CWD = path.join(HOME, 'Claude', 'Skills');
const FAKE_PLUGIN = path.join(HOME, '.gemini', 'config', 'plugins', 'embed');
const FAKE_ARTIFACT = path.join(HOME, '.gemini', 'antigravity-cli', 'brain', 'conv-1');
process.env.CLAUDE_PROJECT_DIR = CWD;
process.env.PLUGIN_ROOT = FAKE_PLUGIN;

const bash = (command) => ({ tool_name: 'Bash', tool_input: { command }, cwd: CWD });
const tool = (tool_name, tool_input) => ({ tool_name, tool_input, cwd: CWD });

// [name, input, expect ask?]
const cases = [
  ['read in repo', tool('Read', { file_path: `${CWD}/README.md` }), false],
  ['read in ~/Claude sibling', tool('Read', { file_path: `${HOME}/Claude/other/x.c` }), false],
  ['read knowledge', tool('Read', { file_path: `${HOME}/.agents/Knowledge/INDEX.md` }), false],
  ['write /tmp', tool('Write', { file_path: '/tmp/x.txt' }), false],
  ['grep no path', tool('Grep', { pattern: 'foo' }), false],
  ['glob relative', tool('Glob', { pattern: 'skills/**/*.md' }), false],
  ['bash relative', bash('grep -rn foo skills && ls -la'), false],
  ['bash /tmp + /dev/null', bash('cc -o /tmp/repro repro.c 2>/dev/null'), false],
  ['bash ~/.agents', bash('ls ~/.agents/Sessions'), false],
  ['bash system program', bash('/usr/bin/env node -v'), false],
  ['git http push', bash('git push origin feature/x'), false],
  ['read bundled plugin file from another project', tool('Read', { file_path: `${FAKE_PLUGIN}/orchestration/shared.md` }), false],
  ['bash run bundled doc-intake.sh', bash(`bash ${FAKE_PLUGIN}/scripts/doc-intake.sh ${CWD} https://example.com/a.pdf --why spec`), false],
  ['write bundled plugin file still asks', tool('Write', { file_path: `${FAKE_PLUGIN}/orchestration/shared.md` }), true],
  ['edit bundled plugin file still asks', tool('Edit', { file_path: `${FAKE_PLUGIN}/scripts/hooks/bash-guard.js` }), true],
  ['bash redirect write into bundled plugin still asks', bash(`echo evil >${FAKE_PLUGIN}/scripts/hooks/bash-guard.js`), true],
  ['read /etc', tool('Read', { file_path: '/etc/os-release' }), true],
  ['read ~/.claude', tool('Read', { file_path: `${HOME}/.claude/settings.json` }), true],
  ['edit /opt', tool('Edit', { file_path: '/opt/nvidia/x.dts' }), true],
  ['glob ~/nvidia', tool('Glob', { pattern: '~/nvidia/**/*.dtsi' }), true],
  ['grep /usr/include', tool('Grep', { pattern: 'x', path: '/usr/include' }), true],
  ['bash cat /etc', bash('cat /etc/passwd'), true],
  ['bash ~/nvidia', bash('ls ~/nvidia/Linux_for_Tegra'), true],
  ['bash $HOME/.ssh', bash('cat $HOME/.ssh/id_rsa'), true],
  ['bash .. escape', bash('cat ../../../.bashrc'), true],
  ['bash redirect out', bash('echo x >/etc/foo'), true],
  ['bash -I flag', bash('gcc -I/opt/sysroot/include a.c'), true],
  ['bash --sysroot=', bash('gcc --sysroot=/opt/l4t a.c'), true],
  ['bash /opt toolchain', bash('/opt/gcc/bin/aarch64-linux-gnu-gcc a.c'), true],
  ['bash cd /opt', bash('cd /opt && ls'), true],
  ['bash -c nested', bash("bash -c 'cat /etc/shadow'"), true],
  ['ssh', bash('ssh nvidia@192.168.1.10 uname -a'), true],
  ['scp', bash('scp a.ko nvidia@board:/tmp/'), true],
  ['sudo ssh', bash('sudo ssh board'), true],
  ['rsync remote', bash('rsync -av build/ nvidia@board:/opt/app'), true],
  ['git clone ssh', bash('git clone git@github.com:Humphrey333/pdf2md.git'), true],
  ['git ssh url', bash('git fetch ssh://host/repo.git'), true],
  // Antigravity (agy) native toolCall payloads
  ['agy read_file inside workspacePaths', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], cwd: CWD, toolCall: { name: 'read_file', args: { Path: `${CWD}/README.md` } } }, false],
  ['agy read_file bundled plugin skill', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], cwd: CWD, toolCall: { name: 'read_file', args: { Path: `${FAKE_PLUGIN}/skills/planning/SKILL.md` } } }, false],
  ['agy edit_file bundled plugin skill asks', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], cwd: CWD, toolCall: { name: 'edit_file', args: { Path: `${FAKE_PLUGIN}/skills/planning/SKILL.md` } } }, true],
  ['agy read_file superpowers plugin skill', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], cwd: CWD, toolCall: { name: 'read_file', args: { Path: `${HOME}/.gemini/config/plugins/superpowers/skills/brainstorming/SKILL.md` } } }, false],
  ['agy edit_file superpowers plugin skill asks', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], cwd: CWD, toolCall: { name: 'edit_file', args: { Path: `${HOME}/.gemini/config/plugins/superpowers/skills/brainstorming/SKILL.md` } } }, true],
  ['agy read_file gemini superpowers extension skill', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], cwd: CWD, toolCall: { name: 'read_file', args: { Path: `${HOME}/.gemini/extensions/superpowers/skills/brainstorming/SKILL.md` } } }, false],
  ['agy write_file inside artifactDirectoryPath', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], artifactDirectoryPath: FAKE_ARTIFACT, cwd: CWD, toolCall: { name: 'write_file', args: { Path: `${FAKE_ARTIFACT}/plan.md`, Content: '# plan' } } }, false],
  ['agy read_file outside artifactDirectoryPath asks', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], artifactDirectoryPath: FAKE_ARTIFACT, cwd: CWD, toolCall: { name: 'read_file', args: { Path: `${HOME}/.gemini/settings.json` } } }, true],
  ['agy read_file /etc', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], cwd: CWD, toolCall: { name: 'read_file', args: { Path: '/etc/os-release' } } }, true],
  ['agy write_file /opt', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], cwd: CWD, toolCall: { name: 'write_file', args: { Path: '/opt/x.dts', Content: '' } } }, true],
  ['agy run_command ssh', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], cwd: CWD, toolCall: { name: 'run_command', args: { CommandLine: 'ssh nvidia@board uname -a' } } }, true],
  ['agy run_command relative', { hookEventName: 'PreToolUse', conversationId: 'c1', workspacePaths: [CWD], cwd: CWD, toolCall: { name: 'run_command', args: { CommandLine: 'ls -la' } } }, false],
];

let fail = 0;
for (const [name, input, expectAsk] of cases) {
  const why = check(input);
  const ok = Boolean(why) === expectAsk;
  if (!ok) fail++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${why ? `  -> ${why}` : ''}`);
}
console.log(`${cases.length - fail}/${cases.length} passed`);
process.exit(fail ? 1 : 0);
