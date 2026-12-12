# Worker Report Schema (`Plans/runs/<slug>/`)

`scripts/embed-run.py` runs every worker and passes files between them. A worker reads only the input paths in its prompt and writes one report to the `report_path` it is given. The script reads the report's `status` line and decides the next step; the orchestrator session reads only the script's status lines, never the reports.

## Files in a run folder

`Plans/runs/` is local only: the script adds it to `.git/info/exclude`, and `bash-guard.js` blocks staging or committing it.

| File | Written by | Holds |
|---|---|---|
| `00-brief.md` | script | plan path, branch, Global Constraints, Review Focus, todo list |
| `progress.md` | script | one line per finished todo, `Also noticed`, board checks for the developer |
| `state.json` | script | current todo, round per todo, last status (resume point) |
| `usage.jsonl` | script | one line per worker run: worker, runtime, seconds, tokens in/out, cost |
| `todo-<N>-r<R>-exec.md` | `plan-executor` | one todo or fix round |
| `todo-<N>-r<R>-build.md` | `build-resolver` | cause and smallest fix of a failed build |
| `review-<label>-r<R>-embed.md` | `embedded-reviewer` | static checks and rule review |
| `review-<label>-r<R>-agy.md` | script (Gemini reply through `agy-delegate`) | raw second-model findings, data to verify |
| `review-<label>-r<R>-combined.md` | `review-combiner` | merged, verified verdict |
| `research-<label>-{code,docs,agy,verified}.md` | `code-explorer`, `docs-researcher`, script (Gemini), `docs-verifier` | research facts with `file:line` or URL |

Workers never write `00-brief.md`, `progress.md`, `state.json` or `usage.jsonl`; read-only workers may only `Write` their own `.md` report (`report-write-guard.js`, worker identity from `EMBED_WORKER`).

## Report format (keep it under ~40 lines)

```markdown
---
worker: <worker name>
status: <one of the worker's statuses below>
todo: <N or n/a>
round: <R>
commit_sha: <sha or none>
check_cmd: <exact command the script re-runs, or none>
---

## Done
- <facts with file:line, commit SHA, URL or log path>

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
| `docs-verifier` | `verified`, `conflict`, `blocked` |

A report with no `status` line, or a status not in its row, makes the script stop with `error`. The script never guesses a status.

## Worker's final message

One line only, after the report is written: `Status: <status> Report: <report_path>`. No logs, diffs or report copy.
