"""Command line of scripts/embed-run.py.

Output contract: one line per worker ('<worker> <status> <path>') and a last line
'RESULT <status> <path> <detail>'. The orchestrator reads only these lines.
Exit code: 0 done/pass/verified, 3 needs the orchestrator (blocked, fail, conflict,
stopped, check_failed, no_results, waiting-manual), 2 error.
"""
import argparse
import os
import subprocess
import sys
from pathlib import Path

from . import backends, run

PLUGIN_ROOT = Path(__file__).resolve().parents[2]
_OK = {"done", "pass", "verified"}


def _text(value):
    """A question given as a file path is read from the file; otherwise used as is."""
    p = Path(value)
    return p.read_text() if p.is_file() else value


def _repo(value):
    """Project root: --repo, else the git top level of the current folder."""
    if value:
        return Path(value).resolve()
    p = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True)
    return Path(p.stdout.strip()) if p.returncode == 0 else Path.cwd()


def parser():
    """Build the argument parser (one sub-command per step)."""
    ap = argparse.ArgumentParser(prog="embed-run.py", description="embed script orchestrator")
    ap.add_argument("--runtime", default=os.environ.get("EMBED_RUNTIME", "claude"),
                    choices=sorted(backends.BACKENDS), help="runtime that runs the workers")
    ap.add_argument("--repo", help="project root (default: git top level of the current folder)")
    ap.add_argument("--slug", help="run name under Plans/runs/ (default: from the plan file name)")
    ap.add_argument("--timeout", type=int, default=1800, help="seconds per worker run")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("explore", help="code-explorer answers one question about the code")
    p.add_argument("--label", required=True)
    p.add_argument("--question", required=True, help="text or a file holding it")

    p = sub.add_parser("research", help="docs-researcher, then a manual-search file for the developer")
    p.add_argument("--label", required=True)
    p.add_argument("--question", required=True, help="text or a file holding it")
    p.add_argument("--docs-slice", required=True, help="sources for docs-researcher only")
    p.add_argument("--manual-slice", required=True, help="sources the developer searches by hand (disjoint)")

    p = sub.add_parser("verify", help="docs-verifier on the research report and the developer's manual search")
    p.add_argument("--label", required=True, help="the research label")
    p.add_argument("--no-manual", action="store_true", help="the developer needs no extra search")

    p = sub.add_parser("loop", help="run every todo of an approved plan or Debug report")
    p.add_argument("plan")
    p.add_argument("--answers", help="file with the developer's answers to a blocked todo")

    p = sub.add_parser("review", help="embedded-reviewer + Gemini in parallel, then review-combiner")
    p.add_argument("plan")
    p.add_argument("--label", required=True, help="review name, e.g. branch or pr-3")
    p.add_argument("--base", default="dev", help="branch to diff against (default dev)")
    p.add_argument("--plan-review", action="store_true", help="review the plan file, not the code")

    p = sub.add_parser("fix", help="one fix round from a combined review or PR comment file")
    p.add_argument("plan")
    p.add_argument("--review", required=True, help="combined review report or comment file")
    p.add_argument("--label", required=True, help="same label as the review")
    p.add_argument("--answers", help="file with the developer's answers to a blocked fix")

    p = sub.add_parser("build", help="build-resolver on a failed build log")
    p.add_argument("plan")
    p.add_argument("--todo", type=int, required=True)
    p.add_argument("--log", required=True)
    p.add_argument("--exec-report", required=True)
    return ap


def main(argv=None):
    """Parse arguments, run the step, print the RESULT line, return the exit code."""
    args = parser().parse_args(argv)
    repo = _repo(args.repo)
    plan = Path(args.plan).resolve() if getattr(args, "plan", None) else None
    slug = args.slug or (run.slug_from_plan(plan) if plan else "research")
    ctx = run.Context(repo=repo, slug=slug, runtime=args.runtime, timeout=args.timeout)
    backend = backends.make_backend(args.runtime, PLUGIN_ROOT)
    answers = Path(args.answers).resolve() if getattr(args, "answers", None) else None

    # Run the chosen step.
    if args.cmd == "explore":
        out = run.explore(ctx, backend, _text(args.question), args.label)
    elif args.cmd == "research":
        out = run.research(ctx, backend, _text(args.question), args.label, args.docs_slice,
                           args.manual_slice)
    elif args.cmd == "verify":
        out = run.verify(ctx, backend, args.label, no_manual=args.no_manual)
    elif args.cmd == "loop":
        out = run.loop(ctx, backend, plan, answers=answers)
    elif args.cmd == "review":
        out = run.review(ctx, backend, plan, args.base, args.label, backends.agy_co,
                         plan_review=args.plan_review)
    elif args.cmd == "fix":
        out = run.fix(ctx, backend, plan, Path(args.review).resolve(), args.label, answers=answers)
    else:
        out = run.build(ctx, backend, plan, args.todo, args.log, args.exec_report)

    print(f"RESULT {out.status} {out.path} {out.detail}".rstrip(), flush=True)
    if out.status in _OK:
        return 0
    return 2 if out.status == "error" else 3


if __name__ == "__main__":
    sys.exit(main())
