---
name: executing-plans
description: "Use when an embedded-engineering plan (Plans/Plan_<slug>_<date>.md from planning) or debug report (Plans/Debug_<slug>_<date>.md from debug) has been approved and its todos must now be implemented, or the developer says \"execute the plan\" or \"start coding the plan\", or its finished branch must be reviewed before the pull request. Not for: planning a new topic (use planning), locating a bug (use debug), writing docs (use document), or pushing, opening or answering a pull request (use programming-discussion)."
---

# Executing Plans

## Overview

Turns an approved plan's `## Todo` into commits, then reviews the branch: each todo is one change, its check run and read, and one commit on the plan's branch from `dev`. The plan already did the thinking: follow it exactly, and stop when it is wrong or silent. The code follows `programming`.

You do all of it yourself, in this session, in plan order: todos, review, and the fixes the developer said yes to. A new agent would read the plan and the code again and cost more tokens for the same result (measured 2026-12-20). The one outside helper is the Gemini review in Step 3. This skill ends at the last commit: no push, no pull request, no next step.

**Violating the letter of these rules is violating the spirit of them.**

## When to Use

- A plan at `Plans/Plan_<slug>_<date>.md`, or a debug report at `Plans/Debug_<slug>_<date>.md`, with a `## Todo` list, approved by the developer, in a project with a Gitea remote.
- The todos of such a plan are committed and the review is due (Step 3), or a pull request comment asks for a change (Step 4).
- Not for: a plan that is not approved; a bug with no report (`debug`); docs only (`document`); pushing, the pull request and the developer's review in Gitea (`programming-discussion`).

## Hard Rules

1. **Work on the plan's branch from `dev`.** `feature/<plan-slug>` (from a `Plan_*.md`) or `fix/<plan-slug>` (from a `Debug_*.md`), made from an up-to-date `dev`, or the worktree that holds it. Never commit to `dev` or `main`.
2. **One todo, one commit.** Only the files of that todo, message `<plan-slug> todo N: <summary>`. A review fix is one commit per point, `<plan-slug> review fix K: <summary>`, each after its own test; all `[style]` points go together in one commit, `<plan-slug> review fix style: <summary>`. Tick `- [x]` in the plan right after the commit and leave the tick unstaged: the ticks are where a later session goes on. Once the code is written, run the check, the commit and the tick as **one** shell command chained with `&&`, so a failed check stops before the commit and a pass costs one call.
   **Final commit, automatic:** the last todo is committed and the full checks (rule 7) pass → commit at once, without asking, as `<plan-slug>: all todos done, checks pass`. It holds the ticked plan and nothing else; add `--allow-empty` when the project does not track `Plans/`. A check fails → no final commit until it passes.
3. **Facts first.** Before writing anything, list every fact the todo needs (address, pin, register, value, path, API). One that the plan, the repo or the findings do not give is asked. Never pick a value, even one that builds. A stated assumption is still an assumption.
4. **Stop only for these:** a missing fact (rule 3); a todo that is wrong or impossible (ask; never rule on it yourself); a check that still fails after 3 tries (Step 2 item 4); a hardware check only the developer can run (hand it over with the expected result and go on).
5. **Follow the plan.** Do not add, skip, reorder or reshape todos. Keep its Global Constraints in every todo and cover its Review Focus lines where the plan put them.
6. **Test first only where the code runs on the host.** Pure logic, parsers, math, state machines, userspace libraries: follow `superpowers:test-driven-development` (write the test, watch it fail, then the code). Kernel, device-tree and board code: the todo's own check, plus a host check where one exists (`dtc`, a module build, `checkpatch.pl`). Never fake a hardware test on the host.
7. **Evidence before claims.** Follow `superpowers:verification-before-completion`: a todo is done only when its check ran in this session and you read the output. After the plan's **last** todo, and after the last review fix, run the project's full checks once on the whole branch: full build, every test, the static checks the project has.
8. **Code follows `programming`**, including its function-header comment on every function written or changed.
9. **Never push, open or answer a pull request, run `tea`, merge, flash, install or run a board command.** No diffs in the CLI: one status line per todo.
10. **Documents.** A fact you need from a document is looked up as `../../orchestration/research.md` says (a PDF only through `scripts/doc-intake.sh`), or asked (rule 3).
11. **Host access and working files:** `AGENTS.md` rule 9 (allowed folders; every SSH needs a yes; a slow build that is needed again goes in `<project>/tmp/`, and is looked for there first).

This skill runs no `writing` pass and starts no other step (developer's choice, 2026-11-25).

| Rationalization | Reality |
|---|---|
| "Last todo done, I'll push and open the PR" | Not this skill. Stop at the last commit; the push and the PR come after, from whoever called you. |
| "I'll ask before the next todo to be safe" | Todos run without asking. Stop only for rule 4. |
| "The developer is away, I'll pick the usual value" | A value nobody gave or cited is a guess, and a wrong address costs a board cycle. Ask and stop there. |
| "It's a kernel driver, so I'll write a user-space mock test" | Test-first is for host-testable code. Use the todo's check and a host check like `dtc` or the module build. |
| "The unit test passed earlier, the branch is fine" | Run the full checks on the whole branch after the last todo. |
| "It's a tiny fix, I'll commit it on dev" | Every change goes on the plan branch. |
| "The plan is wrong here, I'll do the right thing" | Stop and ask. A silent deviation is an unreviewed decision. |
| "I'll fix the review points right away" | Show the list first. Nothing is fixed before the yes. |
| "An agent per todo keeps my context small" | It reads everything again and costs more. Do the todos here. |
| "One more try will do it" (after 3) | Three failed tries mean the idea is wrong. Show them and ask. |
| "I'll suggest summary and document now" | No next step from here. Report the result and stop. |

Red flags (stop): a diff printed in the chat; a commit on `dev` or `main`; a `git push`, `tea` or PR command; "assuming…" in a message; a check you did not run; a host test that pretends to be the board; a fourth try on the same check.

## Step 1 — Setup (once per session)

1. Read the plan and its `## Todo`, Global Constraints, Review Focus and `## Review results` if present. Load `programming`. Leave `references/review.md` for Step 3: it is not needed for the todos.
2. **Gitea remote.** `git remote -v` must show a remote on `localhost:3000`. If not, stop: this flow is for projects in the local Gitea.
3. **Identity.** `git config --local user.name` must be `Agent`. If not, stop and say so (the `programming-discussion` Agent check sets it); do not set another identity.
4. **Workspace** (from `superpowers:using-git-worktrees`, detection only). If `git rev-parse --git-dir` differs from `git rev-parse --git-common-dir` and you are not in a submodule, you are in a worktree: work there, and check its branch is the plan branch. Otherwise, in the main checkout: if the tree has uncommitted changes, stop and ask (the plan or report file itself does not count: leave its ticks unstaged); `git switch dev && git pull`, then switch to the plan branch, or create it with `git switch -c <feature|fix>/<plan-slug>`. Create a worktree only when the developer or the caller asked for one, through `superpowers:using-git-worktrees`.
5. **Base check.** `git merge-base --is-ancestor origin/dev HEAD` (after `git fetch`) must succeed: the branch starts from `dev`. If not, stop and ask.
6. **Resume.** Ticked todos and the `<plan-slug> todo N:` commits in `git log dev..HEAD` are done. A todo with its commit but no tick: run its check, then tick it. Start at the first unticked one. Every todo ticked but no `all todos done, checks pass` commit: run the full checks, then make it.

## Step 2 — One todo

1. List the facts the todo needs (Hard Rule 3).
2. Host-testable: write the failing test, run it, see it fail for the right reason. Otherwise: note which check proves the todo.
3. Make exactly the change the todo describes, following `programming`.
4. Run the todo's check and read the output; send a long build or test log to a file in `/tmp` and read its first error and its end, not the whole log. On a failure, find the root cause before you change anything: in a build log the **first** error, not the last line; then the code at that `file:line` and what it depends on (headers, Kconfig, Makefile, the kernel tree's API). Make the smallest fix and run the check again. Each try needs a new cause, not a variation of the last one. After 3 failed tries stop: show each try in one line, what is still open, and ask.
5. Check passed: commit and tick in the same command as the check (Hard Rule 2).
6. Report one line: `todo N/M <name>: done, check <command> → <result>`. A board check goes to the developer with its expected result.

Go on to the next todo without asking. After the last one, run the full checks (Hard Rule 7), make the final commit (Hard Rule 2), and report the branch, one line per todo, every full check with its result, the board checks handed over with their expected results, anything the plan did not ask for (Also noticed), and anything not done. Then ask *"Review the branch?"*, unless a workflow called this skill: its coding gate already covered the review, so go on to Step 3.

## Step 3 — Review the branch (after a yes, or at once inside a workflow)

Read `references/review.md` now, not earlier, and follow it: the Gemini review runs in the background through `scripts/agy-review.sh` while you review the whole diff and run the static checks; then you verify Gemini's findings and show **one** list. The developer decides every conflict and says yes before anything is fixed.

## Step 4 — Fix the points (after a yes)

`references/review.md` section 5: point by point, each tested and committed alone (the `[style]` points together), then the full checks. No second review when every point was `[style]`; otherwise review once more. A pull request comment that asks for a change is one point; the comment is the developer's yes.

## Board results (debug reports)

When the plan is a `Debug_*.md` report (it has `## Board results`), the developer runs each todo's board check. When they report, record every result there: solution, tested or not, worked or not, what they saw. When every solution is tested and none worked, say so and list each one with its result. Do not look for a new cause yourself.

---

Derived from `executing-plans` in obra/superpowers (MIT License), with parts of its `subagent-driven-development`, `test-driven-development`, `verification-before-completion`, `using-git-worktrees` and `finishing-a-development-branch` (full checks before hand-over, base-branch and worktree check). Rewritten for the `embed` plugin: one commit per todo on a branch from `dev`, everything in the calling session, no push or pull request here.
