"""Worker table: the one place that says which tools and statuses each worker gets.

A worker's tools are the built-in Claude tools it may load. Fewer tools means fewer tool
definitions in its context, which is the main fixed cost of each worker run. Read-only
workers get no Edit: they return their report as their final message and the script saves
it. Only review-combiner and docs-verifier keep Write, for /tmp/embed-verify-* check scripts
(report-write-guard.js allows nothing else). Every list and model here must match the tools: and
model: lines of agents/<name>.md.
"""
from dataclasses import dataclass

# Built-in tools every worker needs to read the inputs it is given.
_READ = ("Read", "Grep", "Glob")

# Firecrawl MCP tools by name (server "firecrawl" in the script's --mcp-config).
_FC = "mcp__firecrawl__firecrawl_"


@dataclass(frozen=True)
class Worker:
    """One worker agent the script can run.

    name:       agent name, matches agents/<name>.md and EMBED_WORKER.
    tools:      built-in Claude tools it may load (also its allow-list in headless runs).
    statuses:   statuses its report may carry (orchestration/report-schema.md).
    mcp_tools:  Firecrawl MCP tools it may call, by full name; () = no Firecrawl server. Used only
                when the developer asked for Firecrawl (research --firecrawl).
    model:      Claude model of the worker; None = the session's model (plan-executor only).
    writes:     True for the one worker allowed to change the project (plan-executor).
    scratch_write: True for workers that write only Docs/ (doc-intake.sh) or /tmp/embed-verify-*
                scripts; agy/gemini/codex give them write mode, and the script's tree check keeps
                tracked files unchanged.
    web:        True when the agy/gemini/codex backends must allow URL reads.
    shell:      command prefixes Gemini CLI may run without a prompt (headless has nobody to
                ask); None = any command (plan-executor), () = none.
    """

    name: str
    tools: tuple
    statuses: frozenset
    mcp_tools: tuple = ()
    model: str = "sonnet"
    writes: bool = False
    scratch_write: bool = False
    web: bool = False
    shell: tuple = ()


WORKERS = {
    w.name: w
    for w in (
        Worker("plan-executor", _READ + ("Edit", "Write", "Bash"),
               frozenset({"done", "blocked", "check_failed"}), writes=True, shell=None, model=None),
        Worker("build-resolver", _READ + ("Bash", "WebSearch", "WebFetch"),
               frozenset({"done", "blocked"}), web=True),
        Worker("embedded-reviewer", _READ + ("Bash",), frozenset({"pass", "fail"})),
        Worker("review-combiner", _READ + ("Bash", "Write"), frozenset({"pass", "fail", "conflict"}),
               scratch_write=True, shell=("git", "python3", "bash")),
        Worker("code-explorer", _READ + ("Bash",), frozenset({"done", "no_results", "blocked"})),
        Worker("docs-researcher", _READ + ("Bash", "WebSearch", "WebFetch"),
               frozenset({"done", "no_results", "blocked"}),
               mcp_tools=tuple(_FC + t for t in ("search", "scrape", "map", "parse")),
               scratch_write=True, web=True,
               shell=("bash", "git")),
        Worker("docs-verifier", _READ + ("Bash", "Write", "WebSearch", "WebFetch"),
               frozenset({"verified", "conflict"}), scratch_write=True, web=True,
               shell=("git", "python3", "bash", "curl")),
    )
}
