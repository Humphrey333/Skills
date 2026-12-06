# Stage Handoff Report Schema (`Plans/runs/<slug>/`)

Every orchestrated run writes structured, pass-by-reference handoff files under `<project>/Plans/runs/<slug>/`, where `<slug>` matches `Plans/Plan_<slug>_<date>.md` or `Plans/Debug_<slug>_<date>.md`. This gives every fresh-context worker complete verified state while keeping the orchestrator's context small.

## 1. Git exclusion (mandatory, before creating files)

`Plans/runs/` is local-only and **must never be staged or committed** to git:

- Before creating `Plans/runs/<slug>/`, the orchestrator ensures `Plans/runs/` is present in `<project>/.git/info/exclude` (repo-local exclude; tracked `.gitignore` is untouched).
- `scripts/hooks/bash-guard.js` blocks any `git add` targeting `Plans/runs` and blocks `git commit` if any staged file lies under `Plans/runs/`.
- After `plan-executor` commits a todo, the orchestrator confirms `Plans/runs/` does not appear in `git show --name-only <sha>`.

## 2. Directory layout & file ownership

| File | Owner | Purpose |
|---|---|---|
| `Plans/runs/<slug>/00-brief.md` | Orchestrator only | Seeded before Todo 1 / Stage 1: goal, plan path, constraints, review focus, todo list, write-set scope, environment notes |
| `Plans/runs/<slug>/progress.md` | Orchestrator only | Updated after each approved todo: 1-line completion log, accumulated `Also noticed` and board checks |
| `Plans/runs/<slug>/todo-<N>-r<R>-exec.md` | `plan-executor` | Execution draft report for todo `N`, round `R` |
| `Plans/runs/<slug>/todo-<N>-r<R>-build.md` | `build-resolver` | Build diagnosis draft report for todo `N`, round `R` |
| `Plans/runs/<slug>/todo-<N>-r<R>-review-embed.md` | `embedded-reviewer` | Static-check and rule review draft report |
| `Plans/runs/<slug>/todo-<N>-r<R>-review-agy.md` (or `-review-claude.md`) | Cross-model co-reviewer (`agy-reviewer` in Claude Code; read-only `claude -p` subagent in `agy`) | Cross-model confirmed-findings review draft report |
| `Plans/runs/<slug>/todo-<N>-r<R>-review-combined.md` | `review-combiner` | Unified review report merging both reviewers (always runs, even on co-review `skipped`); flags `conflict` for developer discussion |
| `Plans/runs/<slug>/pr-review-<K>-r<R>-{exec,build,review-embed,review-agy,review-claude,review-combined}.md` | Matching worker | PR review comment `K`, round `R` draft reports |
| `Plans/runs/<slug>/research-<label>-{code,docs[-<K>],agy[-<K>],claude[-<K>],co[-<K>],verified}.md` | Matching research worker / `docs-verifier` | Partitioned research slice reports (`docs[-<K>]`, `co[-<K>]`) and `docs-verifier` verified report (`verified`) |

`scripts/hooks/report-write-guard.js` enforces that:
- Read-only workers (`code-explorer`, `docs-researcher`, `agy-docs-researcher`, `docs-verifier`, `embedded-reviewer`, `agy-reviewer`, `review-combiner`, `build-resolver`) may only call `Write` on `.md` files inside `<project>/Plans/runs/<slug>/` (never `Edit`, never source/config/plan files).
- `docs-verifier` and `review-combiner` may additionally `Write` temporary read-only verification scripts only at `/tmp/embed-verify-*.{py,sh}` (no symlinks or traversal outside `/tmp`, never `Edit`).
- **No worker** (including `plan-executor`) may write `00-brief.md`, `progress.md`, or `approved_by_orchestrator: true`.

## 3. Orchestrator initial brief (`00-brief.md`)

```markdown
---
schema_version: "1.0"
slug: "<plan-slug>"
plan_path: "Plans/Plan_<slug>_<date>.md"
branch: "feature/<slug>"
created_at: "<YYYY-MM-DDTHH:MM:SSZ>"
owner: "orchestrator"
---

# Run Brief: <slug>

## Goal & Plan Summary
- <2-4 lines summarizing the approved plan and exact plan path>

## Global Constraints & Review Focus
- <copied from the plan's Global Constraints and Review Focus>

## Todo List & Write-Set Scope
- Todo 1: <summary> — Allowed paths: <paths> — Do not touch: <paths>
- ...

## Environment & Tooling Notes
- <build command, toolchain/sysroot notes, known quirks, or "none">
```

## 4. Running progress file (`progress.md`)

Updated by the orchestrator after each todo passes both reviews:

```markdown
# Progress: <slug>

## Completed Todos
- Todo 1 (<sha7>): <check command -> result> | Key decision: <one line> | Reports: todo-1-r1-exec.md, todo-1-r1-review-embed.md, todo-1-r1-review-agy.md, todo-1-r1-review-combined.md

## Also Noticed (outside todo scope)
- <file:line — issue> | none

## Board Checks Pending (for developer)
- Todo <N>: <board check> — expected: <expected result> | none
```

## 5. Worker draft report schema (keep concise, ~40–60 lines)

Every worker writes its report to the exact `report_path` assigned by the orchestrator, always starting with `approved_by_orchestrator: false`:

```markdown
---
schema_version: "1.0"
stage: exec | review-embed | review-agy | review-claude | review-combined | build | research-code | research-docs | research-agy | research-claude | research-verify
todo: <N or n/a>
round: <R or 1>
source_agent: <worker name>
target_agent: <next worker or orchestrator>
status: done | blocked | check_failed | pass | fail | conflict | skipped | no_results
branch: <branch or n/a>
commit_sha: <sha or none>
approved_by_orchestrator: false
---

# <Stage> Report — Todo <N>, Round <R>

## Write-Set Boundaries
- **Allowed paths:** <paths owned by this stage, or "read-only (report file only)">
- **Do not touch:** <forbidden paths>

## Done & Provenance
- <factual bullets with exact file:line, commit SHA, /tmp/*.log path, or verified URL>

## Verification & Tree State
- **Command:** `<exact check, build, or static command>` -> exit `<code>`, `<one-line verbatim summary>`
- **Git status:** clean | dirty (<reason>) | n/a

## Key Decisions & Constraints Applied
- <why an approach was chosen so the next fresh worker does not undo it> | none

## Tried & Failed
- <what failed and why, carried forward across rounds to prevent oscillation> | none

## Concerns, Findings & Open Risks
- <findings with file:line + evidence, BLOCKED questions, or edge cases; list `Also noticed` separately> | none

## Environment & Tooling Gotchas
- <non-obvious build flags, mock paths, checkpatch.pl path, or quirks> | none

## Not Checked / Deferred
- <board checks, missing static tools, or out-of-scope items> | none

## Immediate Next Obligation
- <one concrete line stating what the next worker or orchestrator must do>
```

## 6. Compact worker return pointer (sent back to orchestrator)

After writing the report file, the worker returns **only** this 5-line pointer in its final message (no raw logs, diffs, or full report copy):

```text
Status: <done | blocked | check_failed | pass | fail | conflict | skipped | no_results>
Report: Plans/runs/<slug>/<filename>.md
Commit: <sha or none>
Check: <command -> one-line result | verdict>
Summary: <1-2 line summary, or BLOCKED questions verbatim>
```

*(When a read-only research worker is invoked outside an orchestrated run with no `report_path`, it writes no file and returns the structured report inline.)*

## 7. Orchestrator approval gate

Before passing any worker report forward to the next fresh subagent, the orchestrator must:
1. Read `Plans/runs/<slug>/<filename>.md` and verify frontmatter, status, provenance (`file:line` / URL / SHA), and required sections are present.
2. Run independent checks where required: for `plan-executor` `done`, run the todo's check command itself, confirm clean `git status`, and confirm `Plans/runs/` is absent from `git show --name-only <sha>`.
3. If the work fulfills requirements: edit `approved_by_orchestrator: false` → `approved_by_orchestrator: true` in the report file, update `progress.md` when a todo passes, and hand the approved report path(s) to the next worker.
4. If the work fails verification or is incomplete: leave `approved_by_orchestrator: false`, record the rejection reason under `## Orchestrator Rejection` if needed, and route to the next fix round or stop per `orchestration/shared.md`.
