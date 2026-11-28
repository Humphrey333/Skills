---
description: "Build a feature in an existing Gitea project: planning, then the plan-executor ⇄ embedded-reviewer loop on a branch from dev, the pull request and review in Gitea, then document and summary. A yes between steps."
argument-hint: "<feature to build> | <Plans/Plan_*.md to resume>"
---

# /embed:feature

Read `${CLAUDE_PLUGIN_ROOT}/orchestration/shared.md` first and follow it for every step below.

Request: $ARGUMENTS

**Route first.** This command is for a new feature in a project that already has a Gitea remote (`localhost:3000`) and a `dev` branch. If the request is a bug, say `/embed:fix`; a project that doesn't exist yet, `/embed:new-project`; a Jetson overlay or driver, `/embed:jetson-driver`; choosing hardware, `/embed:equipment`. Then stop. A path to an existing plan means resume (shared rules, "Resuming").

## Steps

1. **Plan.** Invoke `embed:planning` with the request. Writing pass on the plan draft before its approval question. The step ends at the saved `Plans/Plan_<slug>_<date>.md`.
   Gate: *"Plan saved at <path>. Start coding it on `feature/<slug>`?"*
2. **Code.** The loop (shared rules) over the plan's `## Todo`, on `feature/<slug>`. Ends with the final report.
   Gate: *"Push `feature/<slug>` and open the pull request into `dev`?"*
3. **Pull request and review** (shared rules): open it, handle each review round, confirm the merge.
   Gate: *"Merged. Update README.md and BUILD.md with `document`?"*
4. **Document** (optional). Invoke `embed:document` in the project root. Writing pass on its draft before its diff; its own yes before it writes.
   Gate: *"Capture this session's knowledge with `summary`?"*
5. **Summary** (optional). Invoke `embed:summary`. Writing pass on its proposal; its own yes before it writes. Then one line: the chain is done.
