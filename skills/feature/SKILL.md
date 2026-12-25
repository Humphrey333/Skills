---
name: feature
description: "Build a feature in an existing Gitea project: planning, then executing-plans on a branch from dev (one commit per todo, then a review beside Gemini's), the pull request and review in Gitea, then document and summary. A yes at each gate. Manual workflow trigger only."
argument-hint: "<feature to build> | <Plans/Plan_*.md to resume>"
disable-model-invocation: true
---

# /embed:feature

You run this workflow yourself, in this session, step by step.

Request: $ARGUMENTS

**Route first.** This workflow is for a new feature in a project that already has a Gitea remote (`localhost:3000`) and a `dev` branch. If the request is a bug, say `/embed:fix` (`fix`); a project that doesn't exist yet, `/embed:new-project` (`new-project`); a Jetson overlay or driver, `/embed:jetson-driver` (`jetson-driver`); choosing hardware, `/embed:equipment` (`equipment`). Then stop. A path to an existing plan means resume (see Resume below).

## Rules

- **One session.** Do every step yourself, here: start no agent and no second Claude, because each would read the plan and the code again and cost more tokens for the same result (measured 2026-12-20). The one outside helper is the Gemini review that `executing-plans` Step 3 starts beside your own.
- **Gates.** After each step, one line with what it produced (path, branch, URL), then the step's gate question if it has one; a step without a gate goes straight on. A yes covers everything its question names; what the developer leaves out (Gemini, `document`, `summary`) you write at once as one line under `## Left out` in the plan or report file, so a resumed session keeps it. Only an explicit yes goes on (AGENTS.md rule 7); silence, a question or "whatever" is not a yes. "no" or "skip" at `document` or `summary` goes to the next step; "no" anywhere else stops the chain (say how to resume). A skill's own gates inside a step still apply; between todos there is no gate.
- **Writing pass.** Before showing the plan draft, the final report, the `document` draft or the `summary` proposal, run `writing` (`embed:writing` or `../writing/SKILL.md`) on it and show its `writing changed: …` line. No pass on pull request text, Gitea replies, code, commit messages, status lines or questions.
- Each skill ends where it says; this workflow decides what comes next. Never flash, install, promote, merge, push to `dev` or `main`, or run a board command. A hook block is never worked around.

## Steps

1. **Plan.** Run `planning` (`embed:planning` or `../planning/SKILL.md`) with the request. Writing pass on the plan draft before its approval question. The step ends at the saved `Plans/Plan_<slug>_<date>.md`.
   Gate: *"Plan saved at <path>. Start coding it on `feature/<slug>`? The review follows on its own and sends the branch's diff to Gemini; say so if you want it without Gemini."* (To save tokens you can run `/clear` first, then `/embed:feature <path>`.)
2. **Code.** Run `programming-discussion` (`embed:programming-discussion` or `../programming-discussion/SKILL.md`) Step 1, the Agent check; if it stops, nothing runs. Then `executing-plans` (`embed:executing-plans` or `../executing-plans/SKILL.md`) Steps 1 and 2 with the plan on `feature/<slug>`: every todo with its commit, the full checks, the automatic final commit and its report, with no question in between. It stops only for a fact you must ask, a wrong todo or a check that failed 3 times: show that, wait, go on at the same todo. Writing pass on the report.
   Then, without asking, its Step 3 (your review and Gemini's, one list; no Gemini when the developer left it out at the coding gate). Its *"Fix these points?"* is the gate; after the developer decided every conflict and said yes to the points, its Step 4.
   Gate: *"Push `feature/<slug>` and open the pull request into `dev`? After the merge I draft the README.md and BUILD.md update (`document`) and the knowledge notes (`summary`), and write each only on your yes. Tell me now if you want to leave one out."*
3. **Pull request and review.** `programming-discussion` Step 3 with the branch, the plan and the final report; wait for the developer. When the developer says a review is done, `programming-discussion` Step 4 (a fix they want checked again: `executing-plans` Step 3 first). When they say it is merged, its Step 5.
   Merged: go straight on to the document step.
4. **Document** (unless left out at the pull request gate). Run `document` (`embed:document` or `../document/SKILL.md`) in the project root. Writing pass on its draft before its diff; its own yes before it writes.
   Then go straight on to the summary.
5. **Summary** (unless left out at the pull request gate). Run `summary` (`embed:summary` or `../summary/SKILL.md`). Writing pass on its proposal; its own yes before it writes. Then one line: the chain is done.

**Resume** with a plan path: no branch yet or a todo unticked → step 2 (`executing-plans` goes on at the first unticked todo); every todo committed but the branch not pushed → the review, without asking (say in one line that the diff goes to Gemini; when `review fix` commits are already there, ask whether to review again or go to the pull request gate); a pull request open (`tea pulls list --login Agent --state open`) → step 3; `Merged into dev` under `## Review results` → the document step. Read `## Left out` first and keep to it. Say where it stopped in one line.
