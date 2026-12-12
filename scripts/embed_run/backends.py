"""Backends: how one worker run starts on each runtime (Claude Code, Antigravity, Gemini CLI,
Codex), plus the agy-delegate second-model call used for co-review and co-research.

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
    # A non-zero exit keeps only the last stderr line as the reason.
    if p.returncode != 0:
        tail = (p.stderr.strip().splitlines() or [""])[-1][:200]
        return Result(ok=False, text=p.stdout, reason=f"exit {p.returncode}: {tail}")
    return Result(ok=True, text=p.stdout)


def worker_spec(plugin_root, name):
    """Return the worker's role prompt (its agent file without frontmatter) for non-Claude runtimes.

    How it works: this clone keeps it in agents/<name>.md; the agy, Gemini and Codex bundles
    made by AgentMD/install.sh keep it in orchestration/workers/<name>.md.
    """
    root = Path(plugin_root)
    path = next((p for p in (root / "agents" / f"{name}.md", root / "orchestration" / "workers" / f"{name}.md")
                 if p.is_file()), root / "agents" / f"{name}.md")
    text = path.read_text()
    if text.startswith("---"):
        end = text.find("\n---", 3)
        text = text[end + 4:] if end != -1 else text
    return text.strip() + "\n\n"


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

        How it works: --tools limits the built-in tool definitions loaded, --strict-mcp-config
        drops every MCP server except Firecrawl for the workers that need it, and dontAsk
        denies any tool call outside the allow-list (hooks still run on every call).
        """
        allowed = list(worker.tools)
        cmd = ["claude", "-p", "--agent", f"embed:{worker.name}",
               "--tools", ",".join(worker.tools), "--strict-mcp-config"]
        # Only research-type workers get the Firecrawl MCP server.
        if worker.firecrawl:
            mcp = {"mcpServers": {"firecrawl": {
                "command": str(self.plugin_root / "scripts" / "firecrawl-mcp.sh"), "args": []}}}
            cmd += ["--mcp-config", json.dumps(mcp)]
            allowed.append("mcp__firecrawl")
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

    def run(self, worker, prompt, repo, timeout):
        res = run_process(self.command(worker), prompt, repo, timeout, {"EMBED_WORKER": worker.name})
        if not res.ok:
            return res
        return self.parse_output(res.text)


class _SpecBackend(Backend):
    """Shared part of the agy, Gemini and Codex backends: the role prompt goes in the prompt."""

    def __init__(self, plugin_root):
        self.plugin_root = Path(plugin_root)

    def command(self, worker, repo, timeout):
        raise NotImplementedError

    def run(self, worker, prompt, repo, timeout):
        full = worker_spec(self.plugin_root, worker.name) + prompt
        return run_process(self.command(worker, repo, timeout), full, repo, timeout,
                           {"EMBED_WORKER": worker.name})


class AgyBackend(_SpecBackend):
    """Antigravity through agy-delegate: read-only for every worker but plan-executor."""

    name = "agy"

    def command(self, worker, repo, timeout):
        cmd = ["agy-delegate", "--dir", str(repo), "--timeout", f"{timeout}s"]
        # plan-executor needs edits and sandboxed commands; every other worker stays read-only.
        if worker.writes:
            cmd += ["--mode", "auto"]
        else:
            cmd += ["--read-only"] + (["--allow-url"] if worker.web else [])
        return cmd + ["-"]


class GeminiBackend(_SpecBackend):
    """Gemini CLI headless (`gemini -p`); edits auto-approved only for plan-executor."""

    name = "gemini"

    def command(self, worker, repo, timeout):
        mode = "auto_edit" if worker.writes else "default"
        return ["gemini", "--approval-mode", mode, "-p", ""]


class CodexBackend(_SpecBackend):
    """Codex headless (`codex exec`); workspace-write sandbox only for plan-executor."""

    name = "codex"

    def command(self, worker, repo, timeout):
        sandbox = "workspace-write" if worker.writes else "read-only"
        return ["codex", "exec", "--sandbox", sandbox, "-"]


BACKENDS = {"claude": ClaudeBackend, "agy": AgyBackend, "gemini": GeminiBackend, "codex": CodexBackend}


def make_backend(runtime, plugin_root):
    """Return the backend for a runtime name (claude, agy, gemini, codex)."""
    return BACKENDS[runtime](plugin_root)


def agy_co(prompt, repo, read_only_url, tier, timeout):
    """Second-model call: Gemini through `agy-delegate --read-only`.

    prompt: the task.  repo: workspace folder.  read_only_url: allow URL reads (research).
    tier:   agy model tier (pro for review, flash for research).  timeout: seconds.
    Returns: Result whose text is raw second-model output, to be verified, never trusted.
    """
    cmd = ["agy-delegate", "--read-only"] + (["--allow-url"] if read_only_url else [])
    cmd += ["--tier", tier, "--dir", str(repo), "--timeout", f"{timeout}s", "-"]
    if not shutil.which("agy-delegate"):
        return Result(ok=False, reason="agy-delegate not found")
    return run_process(cmd, prompt, repo, timeout, {"EMBED_WORKER": "agy-co"})
