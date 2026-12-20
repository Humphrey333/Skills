---
name: executing-plans
description: "Use when an embedded-engineering plan (Plans/Plan_<slug>_<date>.md from planning) or debug report (Plans/Debug_<slug>_<date>.md from debug) has been approved and its todos must now be implemented, or the developer says \"execute the plan\" or \"start coding the plan\". Not for: planning a new topic (use planning), locating a bug (use debug), writing docs (use document), or pushing, opening or answering a pull request (use programming-discussion)."
---

# Executing Plans

## Overview

The rule set for turning an approved plan's `## Todo` into commits: each todo is one change, its check run and read, and one commit on the plan's branch from `dev`. The plan already did the thinking: follow it exactly, and stop when it is wrong or silent. The code follows `programming`.

`plan-executor` preloads this skill and runs the todos its task names (at most 5 per dispatch), in order. Used alone, you run the todos in order yourself. Either way this skill ends at the last commit: no push, no pull request, no review, no next step.

**Violating the letter of these rules is violating the spirit of them.**

## When to Use

- A plan at `Plans/Plan_<slug>_<date>.md`, or a debug report at `Plans/Debug_<slug>_<date>.md`, with a `## Todo` list, approved by the developer, in a project with a Gitea remote.
- As `plan-executor`: the orchestrator gave you up to 5 todos, or one fix round with findings.
- Not for: a plan that is not approved; a bug with no report (`debug`); docs only (`document`); pushing, the pull request and the review (`programming-discussion`).

## Hard Rules

1. **Work on the plan's branch from `dev`.** `feature/<plan-slug>` (from a `Plan_*.md`) or `fix/<plan-slug>` (from a `Debug_*.md`), made from an up-to-date `dev`, or the worktree that holds it. Never commit to `dev` or `main`.
2. **One todo, one commit.** Only the files of that todo, message `<plan-slug> todo N: <summary>`; a fix round is `<plan-slug> todo N fix: <summary>`. A fix run over review points is one commit per point, `<plan-slug> review fix K: <summary>`, each after its own test. Used alone, tick `- [x]` in the plan after the commit; as `plan-executor`, never tick: the orchestrator does.
3. **Facts first.** Before writing anything, list every fact the todo needs (address, pin, register, value, path, API). One that the plan, the repo or the findings do not give is asked (alone) or returned as `BLOCKED` (as `plan-executor`). Never pick a value, even one that builds. A stated assumption is still an assumption.
4. **Stop only for these:** a missing fact (rule 3); a todo that is wrong or impossible (ask; never rule on it yourself); a check that still fails after one root-cause fix; a hardware check only the developer can run (hand it over with the expected result and go on).
5. **Follow the plan.** Do not add, skip, reorder or reshape todos. Keep its Global Constraints in every todo and cover its Review Focus lines where the plan put them.
6. **Test first only where the code runs on the host.** Pure logic, parsers, math, state machines, userspace libraries: follow `superpowers:test-driven-development` (write the test, watch it fail, then the code). Kernel, device-tree and board code: the todo's own check, plus a host check where one exists (`dtc`, a module build, `checkpatch.pl`). Never fake a hardware test on the host.
7. **Evidence before claims.** Follow `superpowers:verification-before-completion`: a todo is done only when its check ran in this session and you read the output. Before returning (or stopping) after the plan's **last** todo, run the project's full checks once on the whole branch: full build, every test, the static checks the project has.
8. **Code follows `programming`**, including its function-header comment on every function written or changed.
9. **Never push, open or answer a pull request, run `tea`, merge, flash, install or run a board command.** No diffs in the CLI: one status line per todo.
10. **Documents.** Only the document workers (`docs-researcher`, `docs-verifier`) download a document. A fact you need from a document is asked (rule 3) or, with an Agent tool, fetched by `docs-researcher`.
11. **Host access** (`AGENTS.md` rule 9). Read, write, list or search only inside `~/Claude`, the folder the session started in, `~/.agents` and `/tmp`; a file elsewhere (`~/.claude`, `/opt`, `~/nvidia`, system files) is asked for by its full path. Every `ssh`, `scp`, `sftp`, `rsync` or git over SSH to the board or any other machine needs the developer's explicit yes for that command.

This skill runs no `writing` pass and starts no other step (developer's choice, 2026-11-25).

| Rationalization | Reality |
|---|---|
| "Last todo done, I'll push and open the PR" | Not this skill. Stop at the last commit; the push and the PR come after, from whoever called you. |
| "I'll ask before the next todo to be safe" | Todos run without asking. Stop only for rule 4. |
| "The developer is away, I'll pick the usual value" | A value nobody gave or cited is a guess. Ask, or return `BLOCKED` with the question. |
| "It's a kernel driver, so I'll write a user-space mock test" | Test-first is for host-testable code. Use the todo's check and a host check like `dtc` or the module build. |
| "The unit test passed earlier, the branch is fine" | Run the full checks on the whole branch before you return after the last todo. |
| "It's a tiny fix, I'll commit it on dev" | Every change goes on the plan branch. |
| "The plan is wrong here, I'll do the right thing" | Stop and ask. A silent deviation is an unreviewed decision. |
| "Get the reviewer to check it, then push" | You don't start reviewers or push. Return; the caller does that. |
| "I'll suggest summary and document now" | No next step from here. Report the result and stop. |

Red flags (stop): a diff printed in the chat; a commit on `dev` or `main`; a `git push`, `tea` or PR command; "assuming…" in a message; a check you did not run; a host test that pretends to be the board.

## Step 1 — Setup (once per session or dispatch)

1. Read the plan and its `## Todo`, Global Constraints, Review Focus and `## Review results` if present. Load `programming`.
2. **Gitea remote.** `git remote -v` must show a remote on `localhost:3000`. If not, stop: this flow is for projects in the local Gitea.
3. **Identity.** `git config --local user.name` must be `Agent`. If not, stop and say so (the `programming-discussion` Agent check sets it); do not set another identity.
4. **Workspace** (from `superpowers:using-git-worktrees`, detection only). If `git rev-parse --git-dir` differs from `git rev-parse --git-common-dir` and you are not in a submodule, you are in a worktree: work there, and check its branch is the plan branch. Otherwise, in the main checkout: if the tree has uncommitted changes, stop and ask (the plan or report file itself does not count: its ticks belong to the orchestrator, leave them unstaged); `git switch dev && git pull`, then switch to the plan branch, or create it with `git switch -c <feature|fix>/<plan-slug>`. Create a worktree only when the developer or the caller asked for one, through `superpowers:using-git-worktrees`.
5. **Base check.** `git merge-base --is-ancestor origin/dev HEAD` (after `git fetch`) must succeed: the branch starts from `dev`. If not, stop and ask.
6. **Local-only folders.** `Docs/` is in `.git/info/exclude`; add it if missing.
7. **Resume.** Ticked todos and the `<plan-slug> todo N:` commits in `git log dev..HEAD` are done. Start at the first todo you were given that has no commit yet, or the first unticked one.

## Step 2 — One todo

1. List the facts the todo needs (Hard Rule 3).
2. Host-testable: write the failing test, run it, see it fail for the right reason. Otherwise: note which check proves the todo.
3. Make exactly the change the todo describes, following `programming`.
4. Run the todo's check and read the output. A failure gets one root-cause fix; still failing: stop (`CHECK_FAILED`).
5. Last todo of the plan: run the full checks (Hard Rule 7).
6. Commit (Hard Rule 2) and, used alone, tick the todo.
7. Report one line: `todo N/M <name>: done, check <command> → <result>`. A board check goes to the developer with its expected result.

As `plan-executor`, go on to the next todo your task names; after the last one, or at the first that is blocked or fails, return one report in the format of your agent file. Used alone, go on to the next todo without asking; after the last one, report the branch, every check with its result, the board checks handed over, and anything the plan did not ask for or a todo left undone. Then stop.

### Used alone, with an Agent tool (no command running the loop)

Follow `superpowers:subagent-driven-development`: dispatch one fresh `plan-executor` per group of at most 5 todos, in order, giving it the plan path, the todo numbers, the Global Constraints and Review Focus. After each `DONE`, dispatch `embedded-reviewer` once on those commits. A `BLOCKED` status goes to the developer as its questions; a `CHECK_FAILED` or a reviewer `FAIL` is shown to the developer and the run stops there. Never run two executors at once on one branch.

## Board results (debug reports)

When the plan is a `Debug_*.md` report (it has `## Board results`), the developer runs each todo's board check. When they report, record every result there: solution, tested or not, worked or not, what they saw. When every solution is tested and none worked, say so and list each one with its result. Do not look for a new cause yourself.

## Common Mistakes

- Pushing, opening a pull request, running `tea`, reading the review, or proposing summary, document or any next step.
- Printing diffs in the CLI, or stopping between todos for a yes.
- Branching from a stale `dev`, committing on `dev` or `main`, ignoring the worktree you are in, mixing two todos in one commit, or committing `Docs/`.
- Running on a project with no Gitea remote or without the `Agent` identity instead of stopping, or branching over uncommitted changes without asking.
- Deviating from the plan (adding, skipping, reordering, reshaping a todo) instead of stopping to ask.
- Assuming a missing value, or returning `DONE` with a value nobody gave.
- Writing host code before its failing test; or forcing a host test onto kernel, DT or board code.
- Claiming a todo done without running its check; skipping the full checks after the last todo; marking a hardware-only check as passed.
- Used alone: forgetting to tick `- [x]` in the plan, so a resumed run redoes finished todos. As `plan-executor`: ticking it, or committing the orchestrator's ticks.
- Mixing several review points in one commit, or leaving a point without its own test.
- As `plan-executor`: doing a todo the task does not name, going on past a blocked or failed one, leaving a finished one out of the report, or starting another agent.
- Not recording board results, or hunting for a new cause when no solution worked.
- Writing code without `programming`, or without the function-header comments.
- Downloading a document.
- Opening a path outside `~/Claude`, the start folder, `~/.agents` and `/tmp` without asking for it by name, or running `ssh`, `scp`, `rsync` or git over SSH without the developer's yes for that command.

---

Derived from `executing-plans` in obra/superpowers (MIT License), with parts of its `subagent-driven-development`, `test-driven-development`, `verification-before-completion`, `using-git-worktrees` and `finishing-a-development-branch` (full checks before hand-over, base-branch and worktree check). Rewritten for the `embed` plugin: one commit per todo on a branch from `dev`, no push or pull request here.
