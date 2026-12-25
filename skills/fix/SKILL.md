---
name: fix
description: "Fix a bug in a Gitea project: debug finds the cause and writes the fix report, executing-plans codes and reviews it on a branch from dev, the pull request opens, the developer tests on the board (failed: back to debug), then review, merge, document and summary. A yes at each gate. Manual workflow trigger only."
argument-hint: "<bug report> | <Plans/Debug_*.md to resume>"
disable-model-invocation: true
---

# /embed:fix

You run this workflow yourself, in this session, step by step.

Request: $ARGUMENTS

**Route first.** This workflow is for a bug, crash or misconfiguration in a project with a Gitea remote (`localhost:3000`) and a `dev` branch. A new feature is `/embed:feature` (`feature`); a Jetson overlay or driver to write is `/embed:jetson-driver` (`jetson-driver`). Say which and stop. A path to an existing `Debug_*.md` means resume (see Resume below); a report whose `## Board results` show every solution failed means step 1 as re-entry.

## Rules

- **One session.** Do every step yourself, here: start no agent and no second Claude, because each would read the plan and the code again and cost more tokens for the same result (measured 2026-12-20). The one outside helper is the Gemini review that `executing-plans` Step 3 starts beside your own.
- **Gates.** After each step, one line with what it produced (path, branch, URL), then the step's gate question if it has one; a step without a gate goes straight on. A yes covers everything its question names; what the developer leaves out (Gemini, `document`, `summary`) you write at once as one line under `## Left out` in the plan or report file, so a resumed session keeps it. Only an explicit yes goes on (AGENTS.md rule 7); silence, a question or "whatever" is not a yes. "no" or "skip" at `document` or `summary` goes to the next step; "no" anywhere else stops the chain (say how to resume). A skill's own gates inside a step still apply; between todos there is no gate.
- **Writing pass.** Before showing the report draft, the final report, the `document` draft or the `summary` proposal, run `writing` (`embed:writing` or `../writing/SKILL.md`) on it and show its `writing changed: …` line. No pass on pull request text, Gitea replies, code, commit messages, status lines or questions.
- Each skill ends where it says; this workflow decides what comes next. Never flash, install, promote, merge, push to `dev` or `main`, or run a board command; the one exception is a check in step 1 that the developer allowed under `debug` Hard Rule 9. A hook block is never worked around.

## Steps

1. **Debug.** Run `debug` (`embed:debug` or `../debug/SKILL.md`) with the report (on re-entry, with the earlier `Debug_*.md` reports). Writing pass on the report draft before its approval question. The step ends at the saved `Plans/Debug_<slug>_<date>.md`.
   Gate: *"Report saved at <path>. Start coding its todos on `fix/<slug>`? The review follows on its own and sends the branch's diff to Gemini; say so if you want it without Gemini."* (To save tokens you can run `/clear` first, then `/embed:fix <path>`.)
2. **Code.** Run `programming-discussion` (`embed:programming-discussion` or `../programming-discussion/SKILL.md`) Step 1, the Agent check; if it stops, nothing runs. Then `executing-plans` (`embed:executing-plans` or `../executing-plans/SKILL.md`) Steps 1 and 2 with the report on `fix/<slug>`: every todo with its commit, the full checks, the automatic final commit and its report, with no question in between. It stops only for a fact you must ask, a wrong todo or a check that failed 3 times: show that, wait, go on at the same todo. Every todo ends in a board check: you never run it; collect them for the report. Writing pass on the report.
   Then, without asking, its Step 3 (your review and Gemini's, one list; no Gemini when the developer left it out at the coding gate). Its *"Fix these points?"* is the gate; after the developer decided every conflict and said yes to the points, its Step 4.
   Gate: *"Push `fix/<slug>` and open the pull request into `dev`? After the merge I draft the README.md and BUILD.md update (`document`) and the knowledge notes (`summary`), and write each only on your yes. Tell me now if you want to leave one out."*
3. **Pull request.** `programming-discussion` Step 3 with the branch, the `Debug_*.md` report and the final report. Ask the developer to build the branch, run each todo's board check, and tell you what they saw.
4. **Board test.** Record every result in the report's `## Board results`: solution, tested or not, worked or not, what the developer saw. Do not look for a cause yourself.
   - The developer says the bug is fixed: go on with the review and the merge: when the developer says a review is done, `programming-discussion` Step 4 (a fix they want checked again: `executing-plans` Step 3 first). When they say it is merged, its Step 5.
   - Not fixed: gate *"Back to `debug` with the tried solutions?"* On yes, step 1 again as re-entry. Its new report has the same slug and its own date, so its todos run on the same `fix/<slug>` branch; after its todos are committed, push the branch (the open pull request picks up the commits) and go back to step 3.
   After the merge, go straight on to the document step.
5. **Document** (unless left out at the pull request gate). Run `document` (`embed:document` or `../document/SKILL.md`) in the project root. Writing pass on its draft before its diff; its own yes before it writes.
   Then go straight on to the summary.
6. **Summary** (unless left out at the pull request gate). Run `summary` (`embed:summary` or `../summary/SKILL.md`). Writing pass on its proposal; its own yes before it writes. Then one line: the chain is done.

**Resume** with a `Debug_*.md` path: no branch yet or a todo unticked → step 2 (`executing-plans` goes on at the first unticked todo); every todo committed but the branch not pushed → the review, without asking (say in one line that the diff goes to Gemini; when `review fix` commits are already there, ask whether to review again or go to the pull request gate); a pull request open (`tea pulls list --login Agent --state open`) → step 3 or 4 (ask whether the board test is done); `Merged into dev` under `## Review results` → the document step. Read `## Left out` first and keep to it. Say where it stopped in one line.
