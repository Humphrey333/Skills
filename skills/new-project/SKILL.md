---
name: new-project
description: "Start a new embedded C/C++ userspace project: planning, the CMake skeleton from create-coding-template, its Gitea repo with main and dev, then the feature steps (code and review with executing-plans, pull request, document, summary). A yes at each gate. Manual workflow trigger only."
argument-hint: "<project to start> | <Plans/Plan_*.md to resume>"
disable-model-invocation: true
---

# /embed:new-project

You run this workflow yourself, in this session, step by step.

Request: $ARGUMENTS

**Route first.** This workflow is for a new userspace C/C++ project that has no folder or repo yet. A feature in an existing project is `/embed:feature` (`feature`); kernel modules, overlays and Yocto recipes are outside the skeleton (`/embed:jetson-driver` / `jetson-driver` for a Jetson driver). Say which and stop. A path to an existing plan means resume (see Resume below; a project folder without `.git` → step 3).

## Rules

- **One session.** Do every step yourself, here: start no agent and no second Claude, because each would read the plan and the code again and cost more tokens for the same result (measured 2026-12-20). The one outside helper is the Gemini review that `executing-plans` Step 3 starts beside your own.
- **Gates.** After each step, one line with what it produced (path, branch, URL), then the step's gate question if it has one; a step without a gate goes straight on. A yes covers everything its question names; what the developer leaves out (Gemini, `document`, `summary`) you write at once as one line under `## Left out` in the plan or report file, so a resumed session keeps it. Only an explicit yes goes on (AGENTS.md rule 7); silence, a question or "whatever" is not a yes. "no" or "skip" at `document` or `summary` goes to the next step; "no" anywhere else stops the chain (say how to resume). A skill's own gates inside a step still apply; between todos there is no gate.
- **Writing pass.** Before showing the plan draft, the skeleton report, the final report, the `document` draft or the `summary` proposal, run `writing` (`embed:writing` or `../writing/SKILL.md`) on it and show its `writing changed: …` line. No pass on pull request text, Gitea replies, code, commit messages, status lines or questions.
- Each skill ends where it says; this workflow decides what comes next. Never flash, install, promote, merge, push to `dev` or `main`, or run a board command. A hook block is never worked around.

## Steps

1. **Plan.** Run `planning` (`embed:planning` or `../planning/SKILL.md`) with the request. Writing pass on the plan draft before its approval question. The step ends at the saved `Plans/Plan_<slug>_<date>.md`.
   Gate: *"Plan saved at <path>. Create the project skeleton from it?"* (To save tokens you can run `/clear` first, then `/embed:new-project <path>`.)
2. **Skeleton.** Run `create-coding-template` (`embed:create-coding-template` or `../create-coding-template/SKILL.md`) with the plan. Its interview and its yes before it creates anything apply. Writing pass on its report. The step ends when the skeleton builds and its report is shown.
   Gate: *"Skeleton builds at <folder>. Move the plan into `<folder>/Plans/` and create its Gitea repo with `main` and `dev`, as `Agent`?"*
3. **Gitea repo.** Move the plan into the project with `mv` (same file name, `<folder>/Plans/`), so it is part of the first commit and the todos are ticked inside the project; use that path from here on. Then run `programming-discussion` (`embed:programming-discussion` or `../programming-discussion/SKILL.md`) Step 2 in the new project folder. It ends when the developer accepted the transfer and `Agent` can push.
   Gate: *"Repo ready at <URL>. Start coding the plan on `feature/<slug>`? The review follows on its own and sends the branch's diff to Gemini; say so if you want it without Gemini."*
4. **Code**, in the new project folder. Run `programming-discussion` (`embed:programming-discussion` or `../programming-discussion/SKILL.md`) Step 1, the Agent check; if it stops, nothing runs. Then `executing-plans` (`embed:executing-plans` or `../executing-plans/SKILL.md`) Steps 1 and 2 with the plan's new path from step 3 on `feature/<slug>`: every todo with its commit, the full checks, the automatic final commit and its report, with no question in between. It stops only for a fact you must ask, a wrong todo or a check that failed 3 times: show that, wait, go on at the same todo. Writing pass on the report.
   Then, without asking, its Step 3 (your review and Gemini's, one list; no Gemini when the developer left it out at the coding gate). Its *"Fix these points?"* is the gate; after the developer decided every conflict and said yes to the points, its Step 4.
   Gate: *"Push `feature/<slug>` and open the pull request into `dev`? After the merge I draft the README.md and BUILD.md update (`document`) and the knowledge notes (`summary`), and write each only on your yes. Tell me now if you want to leave one out."*
5. **Pull request and review.** `programming-discussion` Step 3 with the branch, the plan and the final report; wait for the developer. When the developer says a review is done, `programming-discussion` Step 4 (a fix they want checked again: `executing-plans` Step 3 first). When they say it is merged, its Step 5.
   Merged: go straight on to the document step.
6. **Document** (unless left out at the pull request gate). Run `document` (`embed:document` or `../document/SKILL.md`) in the project root. Writing pass on its draft before its diff; its own yes before it writes.
   Then go straight on to the summary.
7. **Summary** (unless left out at the pull request gate). Run `summary` (`embed:summary` or `../summary/SKILL.md`). Writing pass on its proposal; its own yes before it writes. Then one line: the chain is done.

**Resume** with a plan path: no branch yet or a todo unticked → step 4 (`executing-plans` goes on at the first unticked todo); every todo committed but the branch not pushed → the review, without asking (say in one line that the diff goes to Gemini; when `review fix` commits are already there, ask whether to review again or go to the pull request gate); a pull request open (`tea pulls list --login Agent --state open`) → step 5; `Merged into dev` under `## Review results` → the document step. Read `## Left out` first and keep to it. Say where it stopped in one line.
