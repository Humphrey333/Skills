"""Backends: how one worker run starts on each runtime (Claude Code, Antigravity, Gemini CLI,
Codex), plus the direct `agy -p` second-model call used for the co-review.

Every backend starts a fresh headless process in the project folder, sends the prompt on
stdin, sets EMBED_WORKER so the plugin hooks know which worker is acting, and returns the
worker's final message. No backend passes a permission-bypass flag.
"""
import json
import os
import shutil
import subprocess
import tempfile
from dataclasses import dataclass, field
from pathlib import Path


@dataclass
class Result:
    """Outcome of one process run.

    ok:      True when the process ran and exited 0.
    text:    the worker's final message (the report), '' on failure.
    usage:   token and cost figures when the runtime reports them, else {}.
    reason:  why it failed ('<cli> not found', 'timeout after Ns', 'exit N: ...'), else None.
    """

    ok: bool
    text: str = ""
    usage: dict = field(default_factory=dict)
    reason: str = None


def run_process(cmd, prompt, cwd, timeout, env_extra):
    """Run cmd with prompt on stdin and return a Result.

    cmd:        argv list.  prompt: text sent on stdin.  cwd: working folder.
    timeout:    seconds before the run is stopped.  env_extra: variables added to the env.
    How it works: each run gets its own empty EMBED_SESSIONS_DIR, so the session hooks neither
    load an earlier worker's notes into this worker nor fill ~/.agents/Sessions. A missing
    program, a timeout and a non-zero exit each become ok=False with a short reason, so the
    caller records 'skipped (<reason>)' instead of crashing.
    """
    with tempfile.TemporaryDirectory(prefix="embed-worker-sessions-") as sessions:
        env = {**os.environ, "EMBED_SESSIONS_DIR": sessions, **env_extra}
        try:
            p = subprocess.run(cmd, input=prompt, cwd=str(cwd), env=env, capture_output=True,
                               text=True, timeout=timeout)
        except FileNotFoundError:
            return Result(ok=False, reason=f"{cmd[0]} not found")
        except subprocess.TimeoutExpired:
            return Result(ok=False, reason=f"timeout after {timeout}s")
    # A non-zero exit keeps one stderr line as the reason: the first 'error' line, else the last.
    if p.returncode != 0:
        lines = p.stderr.strip().splitlines() or [""]
        tail = next((ln for ln in lines if ln.lower().startswith("error")), lines[-1])[:200]
        return Result(ok=False, text=p.stdout, reason=f"exit {p.returncode}: {tail}")
    return Result(ok=True, text=p.stdout)


class PreloadError(ValueError):
    """A skill an agent file lists under skills: is missing on disk."""


def _agent_file(plugin_root, name):
    """agents/<name>.md in this clone, orchestration/workers/<name>.md in an agy/Gemini/Codex bundle."""
    root = Path(plugin_root)
    return next((p for p in (root / "agents" / f"{name}.md", root / "orchestration" / "workers" / f"{name}.md")
                 if p.is_file()), root / "agents" / f"{name}.md")


def _strip_frontmatter(text):
    """Return text without a leading --- frontmatter block."""
    if text.startswith("---"):
        end = text.find("\n---", 3)
        text = text[end + 4:] if end != -1 else text
    return text.strip()


_PRELOAD_INTRO = ("These skills are your rules for this run. Where one names a tool you don't have "
                  "(Skill, Agent), follow its rule text yourself.\n\n")


def preloaded_skills(plugin_root, name):
    """Return the text of every skill the worker's agent file lists under skills:, or ''.

    How it works: Claude Code ignores an agent file's skills: list when the worker runs as
    `claude -p --agent`, and the agy/Gemini/Codex runs never read it, so the script reads the
    list from the frontmatter and adds each skills/<skill>/SKILL.md (frontmatter stripped) under
    a heading naming its file, so the skill's relative links (references/...) can be opened.
    Raises PreloadError when a listed skill is missing; a run never goes on without its rules.
    """
    root = Path(plugin_root)
    text = _agent_file(root, name).read_text()
    front = text.split("\n---", 1)[0] if text.startswith("---") else ""
    names, in_list = [], False
    # Read the YAML list under skills: (one '  - name' per line) without a YAML dependency.
    for line in front.splitlines():
        if line.startswith("skills:"):
            in_list = True
        elif in_list and line.lstrip().startswith("- "):
            names.append(line.strip()[2:].strip())
        elif in_list and line and not line.startswith(" "):
            in_list = False
    parts = []
    for skill in names:
        path = root / "skills" / skill / "SKILL.md"
        if not path.is_file():
            raise PreloadError(f"skill {skill} listed by {name} not found at {path}")
        parts.append(f"# Skill: {skill} ({path})\n\n{_strip_frontmatter(path.read_text())}\n\n")
    return _PRELOAD_INTRO + "".join(parts) if parts else ""


def worker_spec(plugin_root, name):
    """Return the worker's role prompt (its agent file without frontmatter) for non-Claude runtimes.

    How it works: this clone keeps it in agents/<name>.md; the agy, Gemini and Codex bundles
    made by AgentMD/install.sh keep it in orchestration/workers/<name>.md.
    """
    return _strip_frontmatter(_agent_file(plugin_root, name).read_text()) + "\n\n"


def agents_md(plugin_root):
    """The AGENTS.md every worker follows: the installed one, else this clone's copy."""
    installed = Path.home() / ".agents" / "AGENTS.md"
    return installed if installed.is_file() else Path(plugin_root) / "AgentMD" / "AGENTS.md"


def worker_env(plugin_root, name):
    """Variables every worker process gets: who it is (the hooks read EMBED_WORKER) and where the
    plugin is (PLUGIN_ROOT; CLAUDE_PLUGIN_ROOT is empty in a worker's shell, and docs-researcher
    needs the folder to start scripts/doc-intake.sh)."""
    return {"EMBED_WORKER": name, "PLUGIN_ROOT": str(plugin_root)}


class Backend:
    """Base class: run(worker, prompt, repo, timeout) -> Result."""

    name = "base"

    def run(self, worker, prompt, repo, timeout):
        raise NotImplementedError


class ClaudeBackend(Backend):
    """Claude Code: `claude -p --agent embed:<worker>` with only the worker's tools."""

    name = "claude"

    def __init__(self, plugin_root):
        self.plugin_root = Path(plugin_root)

    def command(self, worker):
        """Build the argv for one worker.

        How it works: --setting-sources project,local leaves out the user's settings, so their
        CLAUDE.md and other plugins stay with the orchestrator; --plugin-dir brings back this
        plugin alone, with its agents and guard hooks. --append-system-prompt-file gives the
        worker the whole AGENTS.md (a hook can't: long hook text is cut). --model is the worker's own model. --tools limits the built-in tool definitions loaded, --strict-mcp-config
        drops every MCP server except Firecrawl for the workers that need it, and dontAsk
        denies any tool call outside the allow-list (hooks still run on every call). The
        allow-list names each Firecrawl tool, the same ones as the agent file's tools: line.
        """
        allowed = list(worker.tools)
        cmd = ["claude", "-p", "--agent", f"embed:{worker.name}",
               "--setting-sources", "project,local", "--plugin-dir", str(self.plugin_root),
               "--append-system-prompt-file", str(agents_md(self.plugin_root)),
               "--tools", ",".join(worker.tools), "--strict-mcp-config"]
        if worker.model:
            cmd += ["--model", worker.model]
        # Firecrawl loads only when the developer asked for it (run.dispatch clears mcp_tools otherwise).
        if worker.mcp_tools:
            mcp = {"mcpServers": {"firecrawl": {
                "command": str(self.plugin_root / "scripts" / "firecrawl-mcp.sh"), "args": []}}}
            cmd += ["--mcp-config", json.dumps(mcp)]
            allowed += list(worker.mcp_tools)
        cmd += ["--allowedTools", ",".join(allowed), "--permission-mode", "dontAsk",
                "--output-format", "json", "--no-session-persistence"]
        return cmd

    @staticmethod
    def parse_output(stdout):
        """Turn `--output-format json` stdout into a Result with text and usage."""
        try:
            data = json.loads(stdout)
        except json.JSONDecodeError:
            return Result(ok=False, reason="claude output is not JSON")
        # Keep only the token and cost figures; the rest of the usage block is noise in usage.jsonl.
        raw = data.get("usage") or {}
        usage = {k: raw[k] for k in ("input_tokens", "output_tokens", "cache_creation_input_tokens",
                                     "cache_read_input_tokens") if k in raw}
        usage["cost_usd"] = data.get("total_cost_usd")
        if data.get("is_error"):
            return Result(ok=False, usage=usage, reason=f"claude error: {data.get('subtype', 'unknown')}")
        return Result(ok=True, text=data.get("result", ""), usage=usage)

    def full_prompt(self, worker, prompt):
        """The worker's preloaded skills, then the task (the agent text comes from --agent)."""
        return preloaded_skills(self.plugin_root, worker.name) + prompt

    def run(self, worker, prompt, repo, timeout):
        try:
            full = self.full_prompt(worker, prompt)
        except PreloadError as e:
            return Result(ok=False, reason=str(e))
        res = run_process(self.command(worker), full, repo, timeout,
                          worker_env(self.plugin_root, worker.name))
        if not res.ok:
            return res
        return self.parse_output(res.text)


class _SpecBackend(Backend):
    """Shared part of the agy, Gemini and Codex backends: the role prompt goes in the prompt."""

    def __init__(self, plugin_root):
        self.plugin_root = Path(plugin_root)

    def command(self, worker, repo, timeout):
        raise NotImplementedError

    def full_prompt(self, worker, prompt):
        """Agent text, then the preloaded skills, then the task; the same opening repeats across
        rounds, so the runtime's prompt cache can reuse it."""
        return worker_spec(self.plugin_root, worker.name) + preloaded_skills(self.plugin_root, worker.name) + prompt

    def run(self, worker, prompt, repo, timeout):
        try:
            full = self.full_prompt(worker, prompt)
        except PreloadError as e:
            return Result(ok=False, reason=str(e))
        return run_process(self.command(worker, repo, timeout), full, repo, timeout,
                           worker_env(self.plugin_root, worker.name))


# ---------------------------------------------------------------- agy (Antigravity CLI), called directly

# agy models by tier, the same ones agy-delegate's --tier picks: pro for the co-review, flash for
# agy-runtime workers (developer, 2026-12-13). These are the ids `agy models` lists: the display
# names changed in agy 1.6.1.
AGY_MODELS = {"pro": "gemini-4-neon-high", "flash": "gemini-4-hydrogen-high"}

# agy-delegate --read-only's session settings: reads in the workspace only; writes and shell
# commands need a confirmation, which headless agy denies. agy 1.5.25 has no URL-reading tool in
# this mode (read_url does not exist; search_web is denied), so the Gemini side reads no web pages.
_AGY_READ_ONLY = {"agentMode": "", "allowNonWorkspaceAccess": False, "toolPermission": "request-review",
                  "permissions": {"allow": [], "ask": ["write_file(*)", "command(*)"]}}

# Linux limits one argv string to 128 KiB (MAX_ARG_STRLEN); agy takes its prompt only as -p <text>.
AGY_MAX_PROMPT = 120_000


def agy_command(repo, timeout, prompt, model, write=False):
    """Build the argv for one headless agy run.

    repo: workspace folder (--add-dir).  timeout: seconds (--print-timeout).  prompt: the task.
    model: agy model name (AGY_MODELS).  write: True gives --mode auto (workspace edits and
    sandboxed commands), else the read-only settings. Never --dangerously-skip-permissions.
    How it works: the same command agy-delegate builds (`agy-delegate --print-command`), plus
    --output-format json so the script gets the reply, the denied tools and the token counts.
    """
    cmd = ["agy", "--model", model, "--print-timeout", f"{timeout}s", "--add-dir", str(repo),
           "--disable-slash-commands", "--output-format", "json"]
    if write:
        cmd += ["--mode", "auto"]
    else:
        cmd += ["--settings", json.dumps(_AGY_READ_ONLY, separators=(",", ":"))]
    return cmd + ["-p", prompt]


def parse_agy_output(stdout):
    """Turn `agy --output-format json` stdout into a Result.

    How it works: status SUCCESS with a non-empty response is ok. An empty response with
    denied_actions means headless agy refused a tool it needed; the reason names those tools.
    """
    try:
        data = json.loads(stdout)
    except json.JSONDecodeError:
        return Result(ok=False, reason="agy output is not JSON")
    raw = data.get("usage") or {}
    usage = {k: raw[k] for k in ("input_tokens", "output_tokens", "thinking_tokens") if k in raw}
    if "cache_read_tokens" in raw:
        usage["cache_read_input_tokens"] = raw["cache_read_tokens"]
    if "duration_seconds" in data:
        usage["agy_seconds"] = round(data["duration_seconds"], 1)
    text = (data.get("response") or "").strip()
    if data.get("status") == "SUCCESS" and text:
        return Result(ok=True, text=text, usage=usage)
    denied = ", ".join(sorted({d.get("action", "?") for d in data.get("denied_actions") or []}))
    reason = f"agy denied: {denied}" if denied else f"agy status {data.get('status')}, empty response"
    return Result(ok=False, usage=usage, reason=reason)


def run_agy(repo, timeout, prompt, model, write, env):
    """Run agy once and return a Result (text, usage, or why it failed).

    env: variables added to the process (worker_env, or EMBED_WORKER alone for the co-review).
    """
    if len(prompt.encode()) > AGY_MAX_PROMPT:
        return Result(ok=False, reason=f"prompt too long for agy -p ({len(prompt.encode())} bytes > {AGY_MAX_PROMPT})")
    if not shutil.which("agy"):
        return Result(ok=False, reason="agy not found")
    # The process timeout leaves agy time to stop at its own --print-timeout and print its JSON.
    res = run_process(agy_command(repo, timeout, prompt, model, write), "", repo, timeout + 30,
                      env)
    return parse_agy_output(res.text) if res.ok else res


class AgyBackend(_SpecBackend):
    """Antigravity: `agy -p` directly; --mode auto for workers that write, read-only for the rest."""

    name = "agy"

    def command(self, worker, repo, timeout, prompt=""):
        """Build the argv for one worker (see agy_command); the scratch_write workers' tracked-file
        changes are caught by the script's tree check."""
        return agy_command(repo, timeout, prompt, AGY_MODELS["flash"], write=worker.writes or worker.scratch_write)

    def run(self, worker, prompt, repo, timeout):
        try:
            full = self.full_prompt(worker, prompt)
        except PreloadError as e:
            return Result(ok=False, reason=str(e))
        return run_agy(repo, timeout, full, AGY_MODELS["flash"], worker.writes or worker.scratch_write,
                       worker_env(self.plugin_root, worker.name))


class GeminiBackend(_SpecBackend):
    """Gemini CLI headless (`gemini -p`), with edits and shell commands allowed per worker."""

    name = "gemini"

    def command(self, worker, repo, timeout):
        """Build the argv for one worker.

        How it works: headless Gemini denies any tool call that would need a confirmation, so
        auto_edit approves file writes for plan-executor and the scratch_write workers, and
        --allowed-tools names the shell commands each may run (worker.shell; None = any command).
        --allowed-tools is deprecated in favour of the policy engine, but policy files load only
        from ~/.gemini/policies (workspace policies are disabled), so a per-run flag is the only
        way to scope one worker (https://geminicli.com/docs/cli/cli-reference.md,
        https://geminicli.com/docs/reference/policy-engine.md).
        """
        mode = "auto_edit" if worker.writes or worker.scratch_write else "default"
        cmd = ["gemini", "--approval-mode", mode]
        if worker.shell is None:
            cmd += ["--allowed-tools", "run_shell_command"]
        elif worker.shell:
            cmd += ["--allowed-tools", ",".join(f"run_shell_command({c})" for c in worker.shell)]
        return cmd + ["-p", ""]


class CodexBackend(_SpecBackend):
    """Codex headless (`codex exec`); workspace-write sandbox for workers that write."""

    name = "codex"

    def command(self, worker, repo, timeout):
        """Build the argv for one worker.

        How it works: workspace-write lets plan-executor and the scratch_write workers write in
        the project and /tmp (needed for Docs/ intake and /tmp/embed-verify-* scripts); every
        other worker runs in the read-only sandbox.
        """
        sandbox = "workspace-write" if worker.writes or worker.scratch_write else "read-only"
        return ["codex", "exec", "--sandbox", sandbox, "-"]


BACKENDS = {"claude": ClaudeBackend, "agy": AgyBackend, "gemini": GeminiBackend, "codex": CodexBackend}


def make_backend(runtime, plugin_root):
    """Return the backend for a runtime name (claude, agy, gemini, codex)."""
    return BACKENDS[runtime](plugin_root)


def agy_co(prompt, repo, tier, timeout):
    """Second-model call: Gemini through `agy -p` with the read-only settings (the co-review).

    prompt: the task.  repo: workspace folder.  tier: pro (review).  timeout: seconds.
    Returns: Result whose text is raw second-model output, to be verified, never trusted.
    """
    return run_agy(repo, timeout, prompt, AGY_MODELS[tier], False, {"EMBED_WORKER": "agy-co"})
