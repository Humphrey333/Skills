# Worker Report Schema (`Plans/runs/<run>/`)

`scripts/embed-run.py` runs every worker and passes files between them. A worker reads only the input paths in its prompt and returns its report as its final message; the script saves it, reads its `status` line and decides the next step. The orchestrator session reads the script's status lines, the `explore` and `verify` reports, the review report its `RESULT` line names, and the `## Open` part of a `blocked` or `stopped` report.

## Files in a run folder

`<run>` is the plan's file name without `.md` (`Plan_<slug>_<date>`, `Debug_<slug>_<date>`), so a later report on the same bug gets its own folder; research runs without a plan use `research`. `Plans/runs/` is local only: the script adds it to `.git/info/exclude`, and `bash-guard.js` blocks staging or committing it.

| File | Written by | Holds |
|---|---|---|
| `00-brief.md` | script, rewritten on every call | plan path, branch, Global Constraints, Review Focus, todo list |
| `progress.md` | script | one line per finished todo: commit, check, report |
| `usage.jsonl` | script | one line per worker run: worker, runtime, seconds, tokens in/out, cost |
| `todo-<N>-r<R>-exec.md` | `plan-executor` | R1: up to 5 todos in one run, saved under the first one's number (a later todo that stopped the run gets a copy under its own); R2 and R3: fix rounds of one todo; each blocked try adds a `b` to the next name (`r2b`) |
| `todo-<N>-r<R>-check.log`, `fix-<label>-r<R>-check.log` | script | output of the check the script re-ran (todos with the same command share the first one's log) |
| `todo-<N>-r<R>-build.md` | `build-resolver` | cause and smallest fix of a failed build |
| `fix-<label>-r<R>-exec.md` | `plan-executor` | one fix run over every review point (R starts at 2) |
| `review-<label>-r<R>-embed.md` | `embedded-reviewer` | static checks and rule review |
| `review-<label>-r<R>-agy.md` | script (Gemini's reply; it gets the diff in its prompt) | raw second-model findings, data to verify |
| `review-<label>-r<R>-combined.md` | `review-combiner` | merged, verified verdict; not there when Gemini was skipped |
| `research-<label>-{code,docs,verified}.md` | `code-explorer`, `docs-researcher`, `docs-verifier` | research facts with `file:line` or URL |
| `research-<label>-question.md` | script | the question, kept for `verify` |
| `answers-*.md`, `pr-<K>.md` | orchestrator | the developer's answers, decisions and pull request comments |
| `old-<time>/` | script | reports of a todo started again with `loop --restart N` |

The developer's own search result is a Markdown file they name (for example `Docs/<name>.md`), not a run file.

There is no state file. The plan's ticks say which todo is next (the orchestrator ticks the todos the `RESULT` line names as passed), and the report files say which round it is: every `-exec.md` whose status is not `blocked` is one finished round.

No worker writes anything under `Plans/runs/`. Read-only workers write no files at all, except `/tmp/embed-verify-*.{py,sh}` check scripts by `review-combiner` and `docs-verifier`, and what `doc-intake.sh` puts in `Docs/` for `docs-researcher` and `docs-verifier` (`report-write-guard.js`, worker identity from `EMBED_WORKER`).

## Report format (keep it under ~40 lines)

```markdown
---
worker: <worker name>
status: <one of the worker's statuses below>
todo: <N, the todo a run over several stopped at (else its last one), or n/a>
round: <R>
commit_sha: <sha or none>
check_cmd: <exact command the script re-runs, or none>
failure: <build or test, only with status check_failed>
---

## Done
- <facts with file:line, commit SHA, URL or log path; a fix run: one line per point with its commit and test; a run over todos starts with one line per finished todo, exactly `- todo <N>: <sha or none> | check: <command or none>`>

## Verification
- `<command>` -> exit <code>, <one-line summary>

## Tried & Failed
- <dead ends, carried forward across rounds> | none

## Open
- <findings with file:line, BLOCKED questions verbatim, Also noticed, board checks> | none
```

| Worker | Allowed `status` |
|---|---|
| `plan-executor` | `done`, `blocked`, `check_failed` |
| `build-resolver` | `done`, `blocked` |
| `embedded-reviewer` | `pass`, `fail` |
| `review-combiner` | `pass`, `fail`, `conflict` |
| `code-explorer`, `docs-researcher` | `done`, `no_results`, `blocked` |
| `docs-verifier` | `verified`, `conflict` |

A report with no `status` line, or a status not in its row, makes the script stop with `error`. The script never guesses a status. Before it re-runs `check_cmd`, the command goes through `scripts/hooks/bash-guard.js`; a blocked command is an `error` and is not run.

## Worker's final message

The report itself, from its opening `---`, and nothing else. No logs, diffs or text around it.
