# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

This repo is a library of Claude Code **skills** (prompt/workflow documents), not software: nothing to build or lint, no CI. "Correctness" means a skill triggers on the right requests, routes to the right sibling skill, and keeps its hard rules intact. The repo root is also the Claude Code plugin `embed` (marketplace `embed-local`, read in place from this clone).

## Read first, by task

- **Anything about a skill** (plan, create, edit, review, trigger wording, a workflow): read `skills/CLAUDE.md` before planning or editing. It holds the writing conventions, the skill roster and the shared-knowledge rules. It loads by itself only when a file under `skills/` is read.
- **Install, activation, Gitea setup, where files go per agent:** `AgentMD/README.md`; the target paths are one table at the top of `AgentMD/install.sh`.
- **How facts from code and documents are looked up:** `orchestration/research.md`. Skills point there instead of repeating it.

## Rules for work in this repo

- **Edit the working tree only** (developer's choice, 2026-10-24; generalized to all agents in `AgentMD/AGENTS.md` rule 11, 2026-12-06): before editing any file, show a short plan listing every file to create/change and what each change does, and wait for an explicit yes. Once approved, run every todo without a yes per step. Create no branch, commit or push in this repo; the developer does git by hand. Local tests are fine. The Gitea flow of `executing-plans` is for new projects, not for this repo.
- **One session does everything** (developer's choice, 2026-12-20). There are no worker agents and no orchestrator script: the earlier split passed the same tests but used 1.3 to 3 times the tokens on a 5-todo plan, because every new context reads the plan and the code again. Don't add an agent dispatch to a skill. One exception (developer's choice, 2026-12-27): `learning` starts one helper to review each new lesson, because a fresh context is the point there and it costs about what a separate review session would. The one outside helper is `scripts/agy-review.sh`: a read-only Gemini review (`agy -p`, the diff in its prompt) that runs in the background while the session does its own review.
- **There is no shared rules file for the workflows** (developer's choice, 2026-12-21: the session reads one file less). Each workflow skill carries its own rules (gates, writing pass, one session) and its steps.
- `scripts/doc-intake.sh` is the only path for a document into `Docs/`.
- `AgentMD/init.sh` is run by the developer only (it uses sudo for apt). Agents only run `bash AgentMD/init.sh --check`.
- Hooks serve two runtimes: `hooks/hooks.json` (Claude Code) and `AgentMD/agy-hooks.json` (Antigravity) run the scripts in `scripts/hooks/`. The allowed folders of `AGENTS.md` rule 9 come from `~/.agents/allowed-folders.json`, one per host and not in this repo. `AgentMD/allowed-folders.json` is the default `install.sh` copies when a host has none (agent folders only); host folders go in `AgentMD/allowed-folders.sample.json` as examples, never in the default.
- A new tool, server, plugin or changed setting gets its entry in `plugins_manage.json` (critical settings and where its secrets live, never their values).
- Update the README's catalog table and status list when a skill is added or its trigger changes.
- `.gitignore` is local only (it ignores itself). New files in `Plans/` and `tests/` are ignored; the two plans committed earlier stay tracked.
