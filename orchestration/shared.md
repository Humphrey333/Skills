# Orchestration rules (shared by the embed workflows)

You are the **orchestrator**: the session running `feature`, `fix`, `new-project`, `jetson-driver` or `equipment` (`/embed:<name>` in Claude Code, the skill of that name in Antigravity, Gemini CLI and Codex). You talk with the developer, run the chat skills, and call `scripts/embed-run.py` for every step that needs no conversation. You never dispatch a worker agent yourself: the script runs the workers and passes files between them, and you read the lines it prints plus the few reports named below.

## The script

`python3 <plugin>/scripts/embed-run.py [--runtime claude|agy|gemini|codex] <step> ...`, run from the project root. `<plugin>` is `${CLAUDE_PLUGIN_ROOT}` in Claude Code, and the installed `embed` plugin folder elsewhere. Pass `--runtime` for the runtime you are in (default `claude`).

| Step | What it runs | Ends with |
|---|---|---|
| `explore --label L --question Q` | `code-explorer` | `done`, `no_results`, `blocked` |
| `research --label L --question Q --docs-slice A` [`--firecrawl`] | `docs-researcher` on slice A; prints one `- Not found:` line per missing fact | `waiting-manual`, `error` |
| `verify --label L --manual F` or `--no-manual` | `docs-verifier` on the research report and the developer's search file | `verified`, `conflict`, `error` |
| `loop <plan>` [`--answers F`] [`--restart N`] | the next unticked todos, at most 5, in one `plan-executor` run with one commit each; the script's own run of every check; for the first todo that fails, `build-resolver` on a failed build and fix rounds (3 rounds at most) | `todo-done`, `done` (every todo is ticked), `blocked`, `stopped`, `error` |
| `review <plan> --label L [--base dev] [--plan-review]` | `embedded-reviewer` and Gemini (`agy -p`, read-only) in parallel, then `review-combiner` merges both reports; Gemini skipped: no merge, `embedded-reviewer`'s report is the result | `pass`, `fail`, `conflict`, `error` |
| `fix <plan> --review F --label L` [`--answers F`] | one `plan-executor` run over every point of a combined review or comment file: fix, test and commit each point, then all checks (2 fix rounds per label) | `done`, `check_failed`, `blocked`, `stopped`, `error` |
| `build <plan> --todo N --log F --exec-report F` | `build-resolver` on a saved build log | `done`, `blocked` |

Output: one line per worker (`<worker> <status> <path>`), then `RESULT <status> <path> <detail>`. Exit 0 = done/todo-done/pass/verified, 3 = needs you, 2 = error. Reports and token use (`usage.jsonl`) stay in `Plans/runs/<run>/`, kept out of git by the script; `<run>` is the plan's file name without `.md` (`research` for `explore`, `research` and `verify`, unless `--slug` names one).

In Claude Code run `loop`, `review`, `fix` and `build` with the Bash tool's `run_in_background`, then wait for its completion notice: a foreground command stops at 10 minutes. On other runtimes, use the longest command timeout they offer.

**Reports you read:** the `explore` and `verify` reports (the chat skill's facts) and the report `review`'s `RESULT` line names. Never read the executor, build, other review or check-log files into this session.

For a `blocked` or `stopped` report, open only its `## Open` section (`sed -n '/^## Open/,$p' <path>`).

**Research.** Give `--docs-slice` the local `Docs/*.md` and the vendor's own pages. After `waiting-manual`, show the developer the `- Not found:` lines and the other sources worth searching, then wait. They put their own result in a Markdown file and tell you its name (for example `Docs/<name>.md`): run `verify --label L --manual Docs/<name>.md`. "No extra search" → `verify --label L --no-manual`. `conflict` → show the values and sources from its `## Open` and let the developer decide. Only the document workers (`docs-researcher`, `docs-verifier`) download a document into `Docs/` (`scripts/doc-intake.sh`); you run that script only for a PDF the developer supplied, and read only the converted `.md`.

**Firecrawl** is used only when the developer asks for it: run `research` again with a new label and `--firecrawl`. No other worker has it, and you don't call it yourself.

## Who does what

- **Chat skills** run in this session: `planning`, `debug`, `create-coding-template`, `programming-discussion`, `document`, `summary`, `writing`, `jetson-drivers`, `equipment-searching`. Each ends where it says. When one needs facts from code or documents, call `explore` or `research` instead of dispatching an agent.
- **Workers** (`plan-executor`, `embedded-reviewer`, `review-combiner`, `build-resolver`, `code-explorer`, `docs-researcher`, `docs-verifier`) run only through the script, each in its own process with only its input files. They never see each other.
- **Code for a plan's todos and review fixes** is written only by `plan-executor`. You never edit that source, even a one-line fix. Files a chat skill makes in its own step stay with it (the `create-coding-template` skeleton, the `jetson-drivers` sources, the `equipment-searching` scripts).
- You never flash, install, promote, merge, push to `dev` or `main`, or run a board command. The hooks block these too; a block is never worked around.

## Gates

- **Between steps**: one line with what the step produced (path, branch, URL), then one question: *"Go on to <next step>?"* Only an explicit yes counts (AGENTS.md rule 7). Silence, a question or "whatever" is not a yes.
- "no" or "skip" at an optional step (`document`, `summary`) goes to the next gate; "no" at any other step stops the chain (say how to resume).
- **Inside a step** the skill's own gates apply (plan approval, report approval, `document` and `equipment-searching` diffs, `summary` proposal, `jetson-drivers` commit preview).
- **Between todos** there is no gate: tick the passed ones and call `loop` again. A fix of review points starts only on the developer's yes. `document` and `summary` run only on the developer's yes at their gate.

## Writing pass

Before showing a text a person reads, run `writing` (`embed:writing` or `../writing/SKILL.md`) on it and show its `writing changed: …` line: plan and debug report drafts, the `document` draft, the `summary` proposal, the final report, the `jetson-drivers` sheet and hand-off, `equipment-searching` findings and Export files. No pass on pull request text, Gitea replies, code, commit messages, status lines, questions or `Plans/runs/` reports.

## The code step

1. `programming-discussion` Step 1 (Gitea, `Agent` login and identity). If it stops, nothing runs.
2. `embed-run.py loop <plan>` runs the next unticked todos, at most 5. The `RESULT` detail names the todos that passed (`todos 1, 2, 3 of 8 passed: tick in the plan`), also when a later one ended the call: tick exactly those first (`- [ ] N.` → `- [x] N.`), in one edit. Only you tick; the script and `plan-executor` never do. Then by `RESULT`:
   - `todo-done`: tell the developer in one line which todos passed, and run `loop <plan>` again.
   - `done`: every todo is ticked. Commit the ticked plan (only that file, message `<plan-slug>: tick todos`) when the project tracks `Plans/`. Write the final report from `Plans/runs/<run>/progress.md` (branch, one line per todo, the full checks, board checks with expected results, Also noticed, anything not done). Writing pass, then the gate *"Review the branch?"*.
   - `blocked`: show the developer the questions from the report's `## Open`, re-ask what stays unanswered, save the answers to `Plans/runs/<run>/answers-<N>.md`, run `loop <plan> --answers <file>`. Not a round.
   - `stopped` (3 rounds): show the todo, each round's one-line finding and what is still open; ask how to go on (a fact, a plan change through `planning` or `debug`, or their decision). Never start a fourth round yourself; when the developer decides to try again, save what they said as an answers file and run `loop <plan> --restart <N> --answers <file>`.
   - `error`: show the detail and stop.
3. **Review.** On yes: `embed-run.py review <plan> --label branch`. The two reviewers run at the same time and `review-combiner` merges their reports; when Gemini was skipped, the `RESULT` line says so and names `embedded-reviewer`'s report. "The review report" below is the one that line names. `pass` → gate to the pull request. `fail` or `conflict`:
   1. Read the review report. Show the developer each point in one line (`file:line`, what is wrong, the fix in words), and say so when the Gemini review was skipped.
   2. For each conflict show both positions and the evidence, and ask the developer to decide. Ask again until every conflict is decided.
   3. Ask *"Fix these points?"* and wait for an explicit yes. Save the decisions, and any point the developer drops, to `Plans/runs/<run>/answers-review-<R>.md`.
   4. Run `fix <plan> --review <review report> --label branch --answers <file>`: one executor run fixes, tests and commits each point, then runs all checks.
   5. `done` with `review again` → `review` again with the same label. `done` with `style points only: no second review` (every point was marked `[style]`, and the checks passed) → gate to the pull request. `check_failed` → run the same `fix` command again; the script adds the failed report and its log. `blocked` → as in item 2. `stopped` (2 fix rounds used) → show what is still open and ask the developer.
4. A board check in a todo is never run by anyone here; it goes in the final report.

## Pull request and review

1. **Open it**: `programming-discussion` Step 3 with the branch, the plan and the final report; wait for the developer.
2. **Review**: when the developer says it is done, Step 4 items 1 to 3. Save each comment `K` that asks for a change to `Plans/runs/<run>/pr-<K>.md` and run `fix <plan> --review <that file> --label pr-<K>` (the comment is the developer's yes; results as in the code step); call `review <plan> --label pr-<K>` when the developer wants it checked. Then the push and one-line replies of Step 4 item 4, and item 5.
3. **Merge**: when the developer says it is merged, Step 5.

## Resuming

Run the workflow again with the plan or report path. `embed-run.py loop` goes on at the first unticked todo and knows the round from the reports in `Plans/runs/<run>/`; todos that passed but were not ticked come back as `todo-done` without running again. Plan saved but no branch → code step; branch pushed and a pull request open (`tea pulls list --login Agent --state open`) → the review; `Merged into dev` under `## Review results` → the `document` gate. Say where it stopped in one line.

## Common mistakes

- Dispatching a worker with the Agent tool, or running `agy`, `agy-delegate` or `claude -p` yourself, instead of `embed-run.py`.
- Writing the developer's search file yourself, or running `verify` before they name their file or say no extra search.
- Using Firecrawl when the developer did not ask for it.
- Reading an executor, build or check-log file, or a review file the `RESULT` line did not name, into this session.
- Running `review` again after `style points only: no second review`, or skipping it after `review again`.
- Forgetting to tick the todos a `RESULT` names as passed (also on `blocked`, `stopped` or `error`), or ticking one it does not name.
- Starting `fix` before the developer decided every conflict and said yes.
- Running `loop`, `review` or `fix` in the foreground in Claude Code.
- Editing todo or review-fix source yourself; starting a fourth round; treating `blocked` as a round.
- A document brought in by anyone but the document workers (`docs-researcher`, `docs-verifier`), except a PDF the developer supplied; a PDF opened directly instead of its converted `.md`.
- Moving to the next step without an explicit yes, running `document` or `summary` without one, or a gate between todos.
- Showing a plan, report or hand-off without the writing pass, or running it over pull request text.
- Working around a hook block.
