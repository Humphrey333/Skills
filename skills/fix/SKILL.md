---
name: fix
description: "Fix a bug in a Gitea project: debug finds the cause and writes the fix report, the scripted code step (embed-run.py loop, then review) codes it on a branch from dev, the pull request opens, the developer tests on the board (failed: back to debug), then review, merge, document and summary. A yes between steps. Manual workflow trigger only."
argument-hint: "<bug report> | <Plans/Debug_*.md to resume>"
disable-model-invocation: true
---

# /embed:fix

Read `../../orchestration/shared.md` first and follow it for every step below. Every step without a conversation runs through `scripts/embed-run.py`; you read its `RESULT` lines and the reports the shared rules name.

Request: $ARGUMENTS

**Route first.** This workflow is for a bug, crash or misconfiguration in a project with a Gitea remote (`localhost:3000`) and a `dev` branch. A new feature is `/embed:feature` (`feature`); a Jetson overlay or driver to write is `/embed:jetson-driver` (`jetson-driver`). Say which and stop. A path to an existing `Debug_*.md` means resume (shared rules, "Resuming"); a report whose `## Board results` show every solution failed means step 1 as re-entry.

## Steps

1. **Debug.** Run `debug` (`embed:debug` or `../debug/SKILL.md`) with the report (on re-entry, with the earlier `Debug_*.md` reports). Writing pass on the report draft before its approval question. The step ends at the saved `Plans/Debug_<slug>_<date>.md`.
   Gate: *"Report saved at <path>. Start coding its todos on `fix/<slug>`?"*
2. **Code.** The code step (shared rules): `embed-run.py loop <report>` (up to 5 todos per call) on `fix/<slug>` until every todo is ticked, then on yes `embed-run.py review` and, after the developer's yes to its points, `fix`. Every todo ends in a board check: collect them for the final report.
   Gate: *"Push `fix/<slug>` and open the pull request into `dev`?"*
3. **Pull request.** Open it (shared rules, step 1). Ask the developer to build the branch, run each todo's board check, and tell you what they saw.
4. **Board test.** Record every result in the report's `## Board results`: solution, tested or not, worked or not, what the developer saw. Do not look for a cause yourself.
   - The developer says the bug is fixed: go on with the review and the merge (shared rules, steps 2 and 3).
   - Not fixed: gate *"Back to `debug` with the tried solutions?"* On yes, step 1 again as re-entry. Its new report has the same slug and its own date, so its todos run on the same `fix/<slug>` branch with a run folder of their own; after `embed-run.py loop`, push the branch (the open pull request picks up the commits) and go back to step 3.
   After the merge, gate: *"Merged. Update README.md and BUILD.md with `document`?"*
5. **Document** (optional). Run `document` (`embed:document` or `../document/SKILL.md`) in the project root. Writing pass on its draft before its diff; its own yes before it writes.
   Gate: *"Capture this session's knowledge with `summary`?"*
6. **Summary** (optional). Run `summary` (`embed:summary` or `../summary/SKILL.md`). Writing pass on its proposal; its own yes before it writes. Then one line: the chain is done.
