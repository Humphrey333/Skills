---
name: new-project
description: "Start a new embedded C/C++ userspace project: planning, the CMake skeleton from create-coding-template, its Gitea repo with main and dev, then the feature steps (scripted code step through embed-run.py, pull request, document, summary). A yes between steps. Manual workflow trigger only."
argument-hint: "<project to start> | <Plans/Plan_*.md to resume>"
disable-model-invocation: true
---

# /embed:new-project

Read `../../orchestration/shared.md` first and follow it for every step below. Every step without a conversation runs through `scripts/embed-run.py`; you read its `RESULT` lines and the reports the shared rules name.

Request: $ARGUMENTS

**Route first.** This workflow is for a new userspace C/C++ project that has no folder or repo yet. A feature in an existing project is `/embed:feature` (`feature`); kernel modules, overlays and Yocto recipes are outside the skeleton (`/embed:jetson-driver` / `jetson-driver` for a Jetson driver). Say which and stop. A path to an existing plan means resume (shared rules, "Resuming"; a project folder without `.git` → step 3).

## Steps

1. **Plan.** Run `planning` (`embed:planning` or `../planning/SKILL.md`) with the request. Writing pass on the plan draft before its approval question. The step ends at the saved `Plans/Plan_<slug>_<date>.md`.
   Gate: *"Plan saved at <path>. Create the project skeleton from it?"*
2. **Skeleton.** Run `create-coding-template` (`embed:create-coding-template` or `../create-coding-template/SKILL.md`) with the plan. Its interview and its yes before it creates anything apply. Writing pass on its report. The step ends when the skeleton builds and its report is shown.
   Gate: *"Skeleton builds at <folder>. Move the plan into `<folder>/Plans/` and create its Gitea repo with `main` and `dev`, as `Agent`?"*
3. **Gitea repo.** Move the plan into the project with `mv` (same file name, `<folder>/Plans/`), so it is part of the first commit and the todos are ticked inside the project; use that path from here on. Then run `programming-discussion` (`embed:programming-discussion` or `../programming-discussion/SKILL.md`) Step 2 in the new project folder. It ends when the developer accepted the transfer and `Agent` can push.
   Gate: *"Repo ready at <URL>. Start coding the plan on `feature/<slug>`?"*
4. **Feature steps.** Steps 2 to 5 of `feature` (the code step, the pull request and review, `document`, `summary`), in the new project folder, with the plan's new path from step 3:
   - **Code.** The code step (shared rules: `embed-run.py loop`, up to 5 todos per call, until every todo is ticked, then `review` and `fix`). Gate: *"Push `feature/<slug>` and open the pull request into `dev`?"*
   - **Pull request and review** (shared rules). Gate: *"Merged. Update README.md and BUILD.md with `document`?"*
   - **Document** (optional), writing pass on its draft. Gate: *"Capture this session's knowledge with `summary`?"*
   - **Summary** (optional), writing pass on its proposal. Then one line: the chain is done.
