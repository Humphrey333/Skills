"""Worker table: the one place that says which tools and statuses each worker gets.

A worker's tools are the built-in Claude tools it may load. Fewer tools means fewer tool
definitions in its context, which is the main fixed cost of each worker run. Read-only
workers get no Edit: they return their report as their final message and the script saves
it. Only review-combiner and docs-verifier keep Write, for /tmp/embed-verify-* check scripts
(report-write-guard.js allows nothing else).
"""
from dataclasses import dataclass

# Built-in tools every worker needs to read the inputs it is given.
_READ = ("Read", "Grep", "Glob")


@dataclass(frozen=True)
class Worker:
    """One worker agent the script can run.

    name:       agent name, matches agents/<name>.md and EMBED_WORKER.
    tools:      built-in Claude tools it may load (also its allow-list in headless runs).
    statuses:   statuses its report may carry (orchestration/report-schema.md).
    firecrawl:  True when it also gets the Firecrawl MCP server.
    writes:     True for the one worker allowed to change the project (plan-executor).
    web:        True when the agy/gemini/codex backends must allow URL reads.
    """

    name: str
    tools: tuple
    statuses: frozenset
    firecrawl: bool = False
    writes: bool = False
    web: bool = False


WORKERS = {
    w.name: w
    for w in (
        Worker("plan-executor", _READ + ("Edit", "Write", "Bash"),
               frozenset({"done", "blocked", "check_failed"}), writes=True),
        Worker("build-resolver", _READ + ("Bash", "WebSearch", "WebFetch"),
               frozenset({"done", "blocked"}), firecrawl=True, web=True),
        Worker("embedded-reviewer", _READ + ("Bash",), frozenset({"pass", "fail"})),
        Worker("review-combiner", _READ + ("Bash", "Write"), frozenset({"pass", "fail", "conflict"})),
        Worker("code-explorer", _READ + ("Bash",), frozenset({"done", "no_results", "blocked"})),
        Worker("docs-researcher", _READ + ("Bash", "WebSearch", "WebFetch"),
               frozenset({"done", "no_results", "blocked"}), firecrawl=True, web=True),
        Worker("docs-verifier", _READ + ("Bash", "Write", "WebSearch", "WebFetch"),
               frozenset({"verified", "conflict", "blocked"}), firecrawl=True, web=True),
    )
}
