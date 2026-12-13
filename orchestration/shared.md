# Orchestration rules (shared by the embed workflows)

You are the **orchestrator**: the session running `feature`, `fix`, `new-project`, `jetson-driver` or `equipment` (`/embed:<name>` in Claude Code, the skill of that name in Antigravity, Gemini CLI and Codex). You talk with the developer, run the chat skills, and call `scripts/embed-run.py` for every step that needs no conversation. You never dispatch a worker agent yourself and never open a worker's report: the script runs the workers and passes files between them, and you read only the lines it prints.

## The script

`python3 <plugin>/scripts/embed-run.py [--runtime claude|agy|gemini|codex] <step> ...`, run from the project root. `<plugin>` is `${CLAUDE_PLUGIN_ROOT}` in Claude Code, and the installed `embed` plugin folder elsewhere. Pass `--runtime` for the runtime you are in (default `claude`).

| Step | What it runs | Ends with |
|---|---|---|
| `explore --label L --question Q` | `code-explorer` | `done`, `no_results`, `blocked` |
| `research --label L --question Q --docs-slice A --manual-slice B` | `docs-researcher`, then the developer's manual-search file (slice B plus the facts it did not find) | `waiting-manual`, `error` |
| `verify --label L [--no-manual]` | `docs-verifier` on the research report and the filled manual file | `verified`, `conflict`, `blocked`, `error` |
| `loop <plan>` [`--answers F`] | each todo: `plan-executor`, the script's own run of the todo's check, `build-resolver` on a failed build, fix rounds (3 rounds at most) | `done`, `blocked`, `stopped`, `error` |
| `review <plan> --label L [--base dev] [--plan-review]` | `embedded-reviewer` and Gemini (`agy -p`, read-only) in parallel, then `review-combiner` on the current runtime | `pass`, `fail`, `conflict` |
| `fix <plan> --review F --label L` [`--answers F`] | one fix round by `plan-executor` from a combined review or a comment file, then its check (2 fix rounds per label) | `done`, `check_failed`, `blocked`, `stopped` |
| `build <plan> --todo N --log F --exec-report F` | `build-resolver` on a saved build log | `done`, `blocked` |

Output: one line per worker (`<worker> <status> <path>`), then `RESULT <status> <path> <detail>`. Exit 0 = done/pass/verified, 3 = needs you, 2 = error. Run it in the foreground and read only these lines; never read a `loop`, `review`, `fix` or `build` report into this session. Reports from `explore` and `verify` are the chat skill's facts: read those. Run state, reports and token use stay in `Plans/runs/<slug>/` (`state.json`, `usage.jsonl`), kept out of git by the script.

For the developer, open only the part they need: the `## Open` section of a `blocked`, `stopped` or `conflict` report (`sed -n '/^## Open/,$p' <path>`).

The two research slices must not overlap: local `Docs/*.md` and the vendor's own pages to `--docs-slice`, other sources to `--manual-slice`. After `waiting-manual`, give the developer the manual file's path and wait for their results (fact, value, URL) or "no extra search"; then run `verify` (`--no-manual` for none). Only `docs-researcher` brings a document into `Docs/` (`scripts/doc-intake.sh`).

## Who does what

- **Chat skills** run in this session: `planning`, `debug`, `create-coding-template`, `programming-discussion`, `document`, `summary`, `writing`, `jetson-drivers`, `equipment-searching`. Each ends where it says. When one needs facts from code or documents, call `explore` or `research` instead of dispatching an agent.
- **Workers** (`plan-executor`, `embedded-reviewer`, `review-combiner`, `build-resolver`, `code-explorer`, `docs-researcher`, `docs-verifier`) run only through the script, each in its own process with only its input files. They never see each other.
- **Code for a plan's todos and review fixes** is written only by `plan-executor`. You never edit that source, even a one-line fix. Files a chat skill makes in its own step stay with it (the `create-coding-template` skeleton, the `jetson-drivers` sources, the `equipment-searching` scripts).
- You never flash, install, promote, merge, push to `dev` or `main`, or run a board command. The hooks block these too; a block is never worked around.

## Gates

- **Between steps**: one line with what the step produced (path, branch, URL), then one question: *"Go on to <next step>?"* Only an explicit yes counts (AGENTS.md rule 7). Silence, a question or "whatever" is not a yes.
- "no" or "skip" at an optional step (`document`, `summary`) goes to the next gate; "no" at any other step stops the chain (say how to resume).
- **Inside a step** the skill's own gates apply (plan approval, report approval, `document` and `equipment-searching` diffs, `summary` proposal, `jetson-drivers` commit preview).
- **Inside `loop`** there is no gate. `document` and `summary` run only on the developer's yes at their gate.

## Writing pass

Before showing a text a person reads, run `writing` (`embed:writing` or `../writing/SKILL.md`) on it and show its `writing changed: …` line: plan and debug report drafts, the `document` draft, the `summary` proposal, the final report, the `jetson-drivers` sheet and hand-off, `equipment-searching` findings and Export files. No pass on pull request text, Gitea replies, code, commit messages, status lines, questions or `Plans/runs/` reports.

## The code step

1. `programming-discussion` Step 1 (Gitea, `Agent` login and identity). If it stops, nothing runs.
2. `embed-run.py loop <plan>`. Then by `RESULT`:
   - `done`: write the final report from `Plans/runs/<slug>/progress.md` (branch, one line per todo, the full checks, board checks with expected results, Also noticed, anything not done). Writing pass, then the gate *"Review the branch?"*.
   - `blocked`: show the developer the questions from the report's `## Open`, re-ask what stays unanswered, save the answers to `Plans/runs/<slug>/answers-<N>.md`, run `loop <plan> --answers <file>`. Not a round.
   - `stopped` (3 rounds): show the todo, each round's one-line finding and what is still open; ask how to go on (a fact, a plan change through `planning` or `debug`, or their decision). Never start a fourth round.
   - `error`: show the detail and stop.
3. On yes: `embed-run.py review <plan> --label branch`. `pass` → gate to the pull request. `fail` → `fix <plan> --review <path> --label branch`, then `review` again (2 fix rounds). `conflict` → show the `## Open` points, wait for the developer's decision, save it to a file, and pass it to `fix` as `--answers`, or record that nothing needs changing.
4. A board check in a todo is never run by anyone here; it goes in the final report.

## Pull request and review

1. **Open it**: `programming-discussion` Step 3 with the branch, the plan and the final report; wait for the developer.
2. **Review**: when the developer says it is done, Step 4 items 1 to 3. Save each comment `K` that asks for a change to `Plans/runs/<slug>/pr-<K>.md` and run `fix <plan> --review <that file> --label pr-<K>`; call `review <plan> --label pr-<K>` when the developer wants it checked. Then the push and one-line replies of Step 4 item 4, and item 5.
3. **Merge**: when the developer says it is merged, Step 5.

## Resuming

Run the workflow again with the plan or report path. `embed-run.py loop` resumes from `state.json` by itself. Plan saved but no branch → code step; branch pushed and a pull request open (`tea pulls list --login Agent --state open`) → the review; `Merged into dev` under `## Review results` → the `document` gate. Say where it stopped in one line.

## Common mistakes

- Dispatching a worker with the Agent tool, or running `agy`, `agy-delegate` or `claude -p` yourself, instead of `embed-run.py`.
- Filling the manual-search file yourself, or running `verify` before the developer confirms.
- Reading a whole report into this session instead of the `RESULT` line and, for the developer, its `## Open` part.
- Editing todo or review-fix source yourself; starting a fourth round; treating `blocked` as a round.
- Overlapping research slices, or a document brought in by anyone but `docs-researcher`.
- Moving to the next step without an explicit yes, running `document` or `summary` without one, or a gate inside `loop`.
- Showing a plan, report or hand-off without the writing pass, or running it over pull request text.
- Working around a hook block.
