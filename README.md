# Skills

A library of Claude Code skills for embedded Linux engineering. The skills plan a new bring-up, scaffold the project, write the code from the plan, find bugs from a description, write the documents, and keep knowledge between sessions. Home: https://github.com/Humphrey333/Skills

## Table of Contents

- [About the Project](#about-the-project)
- [Project Status](#project-status)
- [Getting Started](#getting-started)
  - [Dependencies](#dependencies)
  - [Getting the Source](#getting-the-source)
  - [Installation](#installation)
  - [Usage](#usage)
- [Shared Knowledge Layer](#shared-knowledge-layer)
- [Release Process](#release-process)
- [How to Get Help](#how-to-get-help)
- [Further Reading](#further-reading)
- [Authors](#authors)
- [License](#license)

## About the Project

These skills are prompt and workflow documents. There is nothing to build or test. Each is a `SKILL.md` that tells Claude Code how to work through one kind of embedded-engineering task.

The library ships as the self-contained `embed` plugin for **Claude Code, Antigravity (`agy`), Gemini CLI, and Codex** — bundling all 20 skills (15 leaf skills + 5 manual orchestrator workflows), `orchestration/` (+ worker specs), `AGENTS.md` rules, dual Claude/Antigravity hooks, `scripts/doc-intake.sh`, and the pinned `firecrawl` MCP launcher (reading `~/.agents/secrets/firecrawl.key`, mode `0600`). Five orchestrator skills run the chains, and each step waits for your yes before the next one starts:

| Workflow | Chain |
|---|---|
| `feature` (`/embed:feature`) | `planning` → `embed-run.py loop` (`plan-executor`, check, `build-resolver` on a failed build) → `embed-run.py review` (`embedded-reviewer` + Gemini → `review-combiner`) → your yes → `embed-run.py fix` → pull request and review in your local Gitea (`programming-discussion`) → `document` → `summary` |
| `fix` (`/embed:fix`) | `debug` → the same loop → pull request → your board test (nothing worked: back to `debug`) → review and merge → `document` → `summary` |
| `new-project` (`/embed:new-project`) | `planning` → `create-coding-template` → Gitea repo with `main` and `dev` → the `feature` steps |
| `jetson-driver` (`/embed:jetson-driver`) | `jetson-drivers` to the info sheet → `planning` from the sheet → `jetson-drivers` source and host build of `.dtbo`/`.ko` → your board steps → `summary` |
| `equipment` (`/embed:equipment`) | `planning` (research plan) → `equipment-searching` search (`embed-run.py research`: `docs-researcher` + your own search file → `docs-verifier`) → verify every link and spec → Export files |

The session you start the workflow in is the orchestrator: it talks with you, runs the chat skills, and calls `scripts/embed-run.py` for every step without a conversation. The script runs each worker as its own headless process (`claude -p --agent embed:<worker>` with only the tools it needs, or the agy, Gemini CLI or Codex equivalent), gives it only its input files, saves its report under `Plans/runs/<run>/` (kept out of git) and prints one status line; the orchestrator reads those lines, the research reports and the combined review, so the other reports never fill its context. In Claude Code the read-only workers run on Sonnet, and workers start with `AGENTS.md` but without your `CLAUDE.md` and other plugins. `embed-run.py loop` runs up to 5 todos in one `plan-executor` run: it writes them in order on a branch from `dev`, one commit each, and stops at the first that is blocked or fails. The script re-runs every check itself (after `bash-guard.js` allowed the command); a failed build goes to `build-resolver`, and a failed todo gets three rounds at most. The orchestrator ticks the passed todos in the plan and calls `loop` again without asking. `embed-run.py review` runs `embedded-reviewer` (static tools) and a read-only Gemini review (`agy -p`, with the diff in its prompt) in parallel, then `review-combiner` verifies and merges them (without a Gemini review, the first report is the result); a second review follows the fixes unless every point was style only; the orchestrator shows you the points, asks you to decide conflicts, and on your yes `fix` sends all points to one `plan-executor` run, which fixes, tests and commits them one by one. `embed-run.py research` runs `docs-researcher` on its sources and lists what it didn't find; you name a Markdown file with your own search result (or say none is needed), then `embed-run.py verify` runs `docs-verifier` on both. Firecrawl is used only when you ask for it. Token use per worker run is logged in `Plans/runs/<run>/usage.jsonl`. In Gitea the agent works as the user `Agent`: it pushes, opens the pull request into `dev`, fixes what you ask and replies; you merge. Only the document workers (`docs-researcher`, and `docs-verifier` for a PDF it must check) bring a document into a project, and the session does so for a PDF you supplied: `.pdf`/`.md` only, through a sandboxed intake (`scripts/doc-intake.sh`) with a virus scan and PDF-to-Markdown conversion. No agent opens a PDF directly; only the converted `Docs/<name>.md` is read. Known limit: in a two-column PDF, `pdf2md` can mix lines from both columns, so check a quote or a table value against the PDF yourself when it matters.

Each leaf skill does one step and stops, so it also works on its own in any agent. `writing` is run by the 5 orchestrator skills on the text you read: it replaces the signs of AI writing with plain words of the same meaning, never changes a fact, a reason, a command, a number or a feature status, and flags doubtful sentences instead of deleting them.

The dual-runtime hooks (`hooks/hooks.json` in Claude Code; `hooks.json` in Antigravity) load `AGENTS.md` (`agents-load.js` in Claude Code; native `rules/AGENTS.md` in Antigravity); keep read-only workers from writing files (except `/tmp/embed-verify-*` check scripts) and every worker out of `Plans/runs/`, whenever the runtime provides subagent identity (`report-write-guard.js`, enforced in Claude Code; in Antigravity the orchestrator enforces isolation via `EnableWriteTools: false` and post-run `git status` checks); block opening a PDF directly (`pdf-guard.js`, Claude Code only), block flashing, promoting, kernel and module installs, merges, pushes to `main` or `dev`, forced pushes, staging or committing `Plans/runs/`, `--yolo` Antigravity runs, and `--dangerously-skip-permissions`/`bypassPermissions` Claude runs; ask before paths outside the allowed folders or SSH (using `force_ask` in Antigravity and allowing read/exec of bundled plugin files); warn after C/C++ and device-tree edits (`clang-format`, the project's `checkpatch.pl`, `dtc`); remind to load `isp-tuning` before a `*.isp` edit; and keep session notes in `~/.agents/Sessions/`.

`handoff` and `half-clone` sit outside the chains and carry a session over to a new one. Four skills never self-trigger: `/embed:summary`, `/embed:document`, `/embed:handoff`, `/embed:half-clone`.

**[Back to top](#table-of-contents)**

## Project Status

| Skill | Status |
|---|---|
| `planning` | working |
| `executing-plans` | working |
| `debug` | working |
| `document` | TODO: verify |
| `create-coding-template` | TODO: verify |
| `programming` | TODO: verify |
| `programming-discussion` | TODO: verify |
| `jetson-drivers` | TODO: verify (tested with subagent thought exercises only; no real run on a Jetson) |
| `equipment-searching` | TODO: verify |
| `isp-tuning` | TODO: verify |
| `summary` | TODO: verify |
| `learning` | TODO: verify |
| `writing` | TODO: verify (tested on 3 sample drafts only) |
| `handoff` | TODO: verify |
| `half-clone` | TODO: verify |
| Commands (`/embed:feature`, `/embed:fix`, `/embed:new-project`, `/embed:jetson-driver`, `/embed:equipment`) | TODO: verify (dry runs with subagents only) |
| Agents (`code-explorer`, `docs-researcher`, `docs-verifier`, `embedded-reviewer`, `review-combiner`, `build-resolver`, `plan-executor`) | TODO: verify (scenario tests, and real runs in scratch projects: all but `build-resolver`) |
| Script orchestrator (`scripts/embed-run.py`) | TODO: verify (fake-backend checks, and real Claude Code runs in scratch projects: two todos with review and fix, one research question with verify; agy, Gemini CLI and Codex workers and `--firecrawl` not run) |
| Hooks (`hooks/hooks.json`) | TODO: verify (sample input for each case; `pdf-guard.js` also in a live worker) |
| `AgentMD/install.sh` | TODO: verify (tested in a temporary HOME only) |
| `AgentMD/init.sh` | TODO: verify |

**[Back to top](#table-of-contents)**

## Getting Started

### Dependencies

- Claude Code with plugin support (`claude plugin` commands).
- bash on Linux, to run `AgentMD/install.sh` and `AgentMD/init.sh`.
- sudo once, for the tools `AgentMD/init.sh` installs.

### Getting the Source

```bash
git clone https://github.com/Humphrey333/Skills.git
cd Skills
```

### Installation

`AgentMD/install.sh` installs the single agent-neutral rules file (`AgentMD/AGENTS.md`) to `~/.agents/AGENTS.md` and installs a self-contained `embed` plugin/extension for each selected agent: Claude Code (`embed@embed-local` from this clone: 20 skills, 7 agents, `orchestration/`, 9 hooks, `scripts/`, `.mcp.json`), Antigravity (`~/.gemini/config/plugins/embed`: 20 skills, `orchestration/` + `workers/`, `rules/AGENTS.md`, 7 native hooks, `scripts/`, `mcp_config.json`), Gemini CLI (`~/.gemini/extensions/embed`: 20 skills, `orchestration/` + `workers/`, `AGENTS.md`, `scripts/`, `gemini-extension.json`), and Codex (`~/.agents/plugins/embed` + `marketplace.json`: 20 skills, `orchestration/` + `workers/`, `scripts/`, `mcp.json`). Any old standalone copies of `embed` skills in each agent's standalone skills folder are removed so skills are not duplicated; unrelated skills are untouched.

Run `AgentMD/init.sh` once on first setup to install host tools, save your Firecrawl API key to `~/.agents/secrets/firecrawl.key` (`0600`, shared by every agent's plugin), install/check the `antigravity@antigravity-for-claude-code` plugin + `agy` CLI, and install the companion `superpowers` plugin (`https://github.com/obra/superpowers`) for all 4 agents (Claude Code, Antigravity, Gemini CLI, Codex).

```bash
bash AgentMD/install.sh                    # all agents
bash AgentMD/install.sh --agents claude    # only some
claude plugin list                         # shows embed@embed-local
```

Run it from a terminal. When targets already exist and differ, the script lists them all and asks once whether to overwrite all or skip all; with no terminal it skips them. An overwritten file is replaced with no backup, so copy anything you want to keep first. Restart the agent session afterwards. Paths, the workflow table and the details are in [`AgentMD/README.md`](AgentMD/README.md). A single skill can still be copied by hand into another agent's skills folder: `cp -r skills/<skill-name> <folder>/`.

### Usage

In Claude Code, start a chain with its command (table above), for example `/embed:feature add a frame histogram`. A command given the path of a saved plan or report resumes where it stopped. The skills below also trigger on their own for a single step.

| Skill | Use it when | Trigger | Not for |
|---|---|---|---|
| `planning` | Starting a new bring-up, subsystem, board support or feature | auto | an existing bug → `debug` |
| `create-coding-template` | A plan is agreed and you want the CMake skeleton on disk, or to refine `.clang-format`/`.clang-tidy` | auto | planning → `planning`; kernel modules, Yocto recipes, vendor patch projects |
| `debug` | A bug, crash, oops, hang or misconfiguration in embedded Linux code; you want to know where and why it breaks, explained point by point in plain words (no code), ending in a report with the fix todos | auto | new bring-up/feature → `planning`; learning → `learning`; saving knowledge → `summary`; code Claude can run and test directly |
| `executing-plans` | A plan from `planning` or a debug report from `debug` is approved and its todos must be implemented on a branch from `dev`, one commit per todo (preloaded by `plan-executor`; uses `programming`) | auto | planning → `planning`; bugs → `debug`; the pull request → `programming-discussion` |
| `jetson-drivers` | You want a new or changed Jetson device-tree overlay (`.dtbo`) or out-of-tree driver (`.ko`) for a device on a carrier: workspace, documents, carrier, board survey, info sheet; then, from the approved plan, source files and host build | auto | a bug → `debug`; flash or promote → `jetson-flash-image`, `jetson-promote-image`; README/BUILD → `document` |
| `programming` | Writing or changing code: extensible structure for new code, smallest complete change for existing code, test first for host code, a header comment on every function, a one-line comment on each block in userspace code; C/C++ follows `references/cpp-embedded.md` (C++20: RAII and move, concepts, named casts, one error style, `-Wall -Wextra -Wpedantic`, measure before optimizing; C++ rules partly from `cpp-pro`, MIT) | auto | planning, debugging, docs → their own skill |
| `programming-discussion` | A new project needs its Gitea repo, a finished branch must be pushed and opened as a pull request into `dev`, or you reviewed or merged that pull request (works as the Gitea user `Agent`) | the commands, or auto on review or merge | writing code → `programming`; running a plan → `executing-plans` |
| `document` | You want `README.md` / `BUILD.md` to match Plans, code and build files | `/embed:document`, or yes at a command's gate | session knowledge → `summary`; skeleton → `create-coding-template` |
| `summary` | End of a session or milestone; capture what was learned | `/embed:summary`, or yes at a command's gate | plans → `planning`; bugs → `debug` |
| `learning` | You want to learn a topic: a 5–7 day path built around the one artifact engineers actually use (proposed with evidence of real use, confirmed by you), with an intro day, core days from basic to advanced (on the diagram, rules, best practices, a real project cited by URL) and a summary day; bigger topics split into `Part1/`, `Part2/`. One single offline `index.html` holding every day (forest-green theme, side menu, works in Firefox/Zen, Safari, and Chrome), every point cited, with References naming each book by title and figures cropped from your book PDFs into `images/`. Core days end with a short main-points exam (5–6 questions, graded in the browser); 100% unlocks the next day. Intro and summary are read-only. Also: study a book you supply, or take/grade a short main-points exam | auto | implementing a topic → `planning`; bugs → `debug` |
| `writing` | A command is about to show text a person reads, or you want a draft to read less like AI | run by the commands, or on request | code → `programming`; what a document contains → the skill that owns it |
| `equipment-searching` | Choosing hardware (sensor, camera module, lens, IMU, SoM, radio, converter) against a requirement, in a project with `Requirements/`, `Vendors/`, `Research/`, `Export/`, `Feedback/` | auto | bring-up or drivers → `planning`, `jetson-drivers`; bugs → `debug` |
| `isp-tuning` | A Jetson Argus `camera_overrides.isp` is built or changed: porting a tune, a new `.isp` from a good one, fixing a colour cast, brightness or vignetting | auto (a hook reminds before a `*.isp` edit) | sensor drivers or overlays → `jetson-drivers`; a camera that does not stream → `debug` |
| `handoff` | End of a session; write `HANDOFF.md` for a fresh session | `/embed:handoff` | continuing mid-dialogue → `half-clone` |
| `half-clone` | A long conversation; write `HALF-CLONE.md` of the recent half | `/embed:half-clone` | end-of-session summary → `handoff` |

**[Back to top](#table-of-contents)**

## Shared Knowledge Layer

`~/.agents/Knowledge/` is the cross-project memory that ties the chain together. `summary` writes one `<topic-slug>.md` per topic plus a one-line entry in `INDEX.md`. `planning`, `debug`, `jetson-drivers`, `equipment-searching` and `isp-tuning` read `INDEX.md` first (Step 0) and open the matching topic files; the other skills do not. The folder is shared by all agents; the installer creates it empty and never overwrites it. If a knowledge entry conflicts with what you say now, your current statement wins and the conflict is flagged for `/embed:summary`.

**[Back to top](#table-of-contents)**

## Release Process

TODO: release cycle and how to find the latest release (no tags or release branches exist yet).

### Versioning

TODO: versioning scheme.

## How to Get Help

TODO: contact or issue tracker.

## Further Reading

- [`CLAUDE.md`](CLAUDE.md) — conventions for writing or editing a skill
- [`AgentMD/README.md`](AgentMD/README.md) — rules for all agents, the installer and where files go
- [`AgentMD/AGENTS.md`](AgentMD/AGENTS.md) — the rules and the command table
- [`plugins_manage.json`](plugins_manage.json) — every tool, server and plugin the workflow uses, with its critical settings (no secrets)
- [`orchestration/shared.md`](orchestration/shared.md) — how the workflows run each step: the `embed-run.py` steps, gates, writing pass, the code step, pull request
- [`orchestration/report-schema.md`](orchestration/report-schema.md) — `Plans/runs/<run>/` files and the worker report format the script reads
- Each skill's `SKILL.md`, e.g. [`skills/debug/SKILL.md`](skills/debug/SKILL.md)
- [`skills/document/references/readme-structure.md`](skills/document/references/readme-structure.md)

## Authors

[Humphrey333](https://github.com/Humphrey333)

## License

MIT — see [LICENSE](LICENSE).

**[Back to top](#table-of-contents)**
