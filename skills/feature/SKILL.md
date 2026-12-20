---
name: feature
description: "Build a feature in an existing Gitea project: planning, then the scripted code step (embed-run.py loop, then review: embedded-reviewer + Gemini → review-combiner) on a branch from dev, the pull request and review in Gitea, then document and summary. A yes between steps. Manual workflow trigger only."
argument-hint: "<feature to build> | <Plans/Plan_*.md to resume>"
disable-model-invocation: true
---

# /embed:feature

Read `../../orchestration/shared.md` first and follow it for every step below. Every step without a conversation runs through `scripts/embed-run.py`; you read its `RESULT` lines and the reports the shared rules name.

Request: $ARGUMENTS

**Route first.** This workflow is for a new feature in a project that already has a Gitea remote (`localhost:3000`) and a `dev` branch. If the request is a bug, say `/embed:fix` (`fix`); a project that doesn't exist yet, `/embed:new-project` (`new-project`); a Jetson overlay or driver, `/embed:jetson-driver` (`jetson-driver`); choosing hardware, `/embed:equipment` (`equipment`). Then stop. A path to an existing plan means resume (shared rules, "Resuming").

## Steps

1. **Plan.** Run `planning` (`embed:planning` or `../planning/SKILL.md`) with the request. Writing pass on the plan draft before its approval question. The step ends at the saved `Plans/Plan_<slug>_<date>.md`.
   Gate: *"Plan saved at <path>. Start coding it on `feature/<slug>`?"*
2. **Code.** The code step (shared rules): `embed-run.py loop <plan>` (up to 5 todos per call) on `feature/<slug>` until every todo is ticked, then on yes `embed-run.py review` and, after the developer's yes to its points, `fix`. Ends with the final report.
   Gate: *"Push `feature/<slug>` and open the pull request into `dev`?"*
3. **Pull request and review** (shared rules): open it, handle each review round, confirm the merge.
   Gate: *"Merged. Update README.md and BUILD.md with `document`?"*
4. **Document** (optional). Run `document` (`embed:document` or `../document/SKILL.md`) in the project root. Writing pass on its draft before its diff; its own yes before it writes.
   Gate: *"Capture this session's knowledge with `summary`?"*
5. **Summary** (optional). Run `summary` (`embed:summary` or `../summary/SKILL.md`). Writing pass on its proposal; its own yes before it writes. Then one line: the chain is done.
