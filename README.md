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

The library ships as the self-contained `embed` plugin for **Claude Code, Antigravity (`agy`), Gemini CLI, and Codex** — bundling all 20 skills (15 leaf skills + 5 manual workflows), `orchestration/`, `AGENTS.md` rules, dual Claude/Antigravity hooks, `scripts/doc-intake.sh`, and the pinned `firecrawl` MCP launcher (reading `~/.agents/secrets/firecrawl.key`, mode `0600`). Five workflow skills run the chains, and each step waits for your yes before the next one starts:

| Workflow | Chain |
|---|---|
| `feature` (`/embed:feature`) | `planning` → `executing-plans` (todos one by one, one commit each; then the session's own review beside a read-only Gemini review, one list) → your yes → the fixes → pull request and review in your local Gitea (`programming-discussion`) → `document` → `summary` |
| `fix` (`/embed:fix`) | `debug` → the same code step → pull request → your board test (nothing worked: back to `debug`) → review and merge → `document` → `summary` |
| `new-project` (`/embed:new-project`) | `planning` → `create-coding-template` → Gitea repo with `main` and `dev` → the `feature` steps |
| `jetson-driver` (`/embed:jetson-driver`) | `jetson-drivers` to the info sheet → `planning` from the sheet → `jetson-drivers` source and host build of `.dtbo`/`.ko` → your board steps → `summary` |
| `equipment` (`/embed:equipment`) | `planning` (research plan) → `equipment-searching` search, compared with your own search file → verify every link and spec → Export files |

The session you start the workflow in does every step itself: it researches, plans, writes the code, reviews and fixes, with no worker agents. One session reads the plan and the code once; in our test, splitting the same 5-todo plan over several sessions used 1.3 to 3 times the tokens for the same result.

- **Code.** `executing-plans` writes the todos in order on a branch from `dev`: run the check, commit, tick the todo, go on. It stops after 3 failed tries on a check, or on a fact only you can give.
- **Review.** On your yes, the session reviews the whole diff with the static tools (`cppcheck`, `clang-tidy`, `checkpatch.pl`, `dtc`), while Gemini reviews the same diff on its own, read-only (`scripts/agy-review.sh`). The session checks each Gemini finding in the code and shows you one list. You decide conflicts; nothing is fixed before your yes. Each point is fixed, tested and committed alone, with a second review unless every point was style only.
- **Research.** The session looks facts up itself, with a source for each one, and lists what it did not find. You name a Markdown file with your own search result (or say none is needed), and it compares the two. Firecrawl is used only when you ask for it.
- **Documents.** A PDF is never opened directly: `scripts/doc-intake.sh` downloads it in a sandbox, scans it for viruses and converts it to Markdown, and only `Docs/<name>.md` is read. Known limit: in a two-column PDF, `pdf2md` can mix lines from both columns, so check a quote or a table value against the PDF yourself when it matters.
- **Gitea.** The agent works as the user `Agent`: it pushes, opens the pull request into `dev`, fixes what you ask and replies; you merge.

To save tokens, run `/clear` once the plan is saved and start the command again with the plan's path: the plan file holds all the next step needs.

Each leaf skill does one step and stops, so it also works on its own in any agent. `writing` is run by the 5 workflow skills on the text you read: it replaces the signs of AI writing with plain words of the same meaning, never changes a fact, a reason, a command, a number or a feature status, and flags doubtful sentences instead of deleting them.

The dual-runtime hooks (`hooks/hooks.json` in Claude Code; `hooks.json` in Antigravity) load `AGENTS.md` (`agents-load.js` in Claude Code; native `rules/AGENTS.md` in Antigravity); block opening a PDF directly (`pdf-guard.js`, Claude Code only), block flashing, promoting, kernel and module installs, merges, pushes to `main` or `dev`, forced pushes, `--yolo` Antigravity runs, and `--dangerously-skip-permissions`/`bypassPermissions` Claude runs; ask before paths outside the allowed folders or SSH (using `force_ask` in Antigravity and allowing read/exec of bundled plugin files); warn after C/C++ and device-tree edits (`clang-format`, the project's `checkpatch.pl`, `dtc`); remind to load `isp-tuning` before a `*.isp` edit; and keep session notes in `~/.agents/Sessions/`.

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
| Gemini review (`scripts/agy-review.sh`) | TODO: verify |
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

`AgentMD/install.sh` installs the single agent-neutral rules file (`AgentMD/AGENTS.md`) to `~/.agents/AGENTS.md` and installs a self-contained `embed` plugin/extension for each selected agent: Claude Code (`embed@embed-local` from this clone: 20 skills, `orchestration/`, 8 hooks, `scripts/`, `.mcp.json`), Antigravity (`~/.gemini/config/plugins/embed`: 20 skills, `orchestration/`, `rules/AGENTS.md`, 6 native hooks, `scripts/`, `mcp_config.json`), Gemini CLI (`~/.gemini/extensions/embed`: 20 skills, `orchestration/`, `AGENTS.md`, `scripts/`, `gemini-extension.json`), and Codex (`~/.agents/plugins/embed` + `marketplace.json`: 20 skills, `orchestration/`, `scripts/`, `mcp.json`). Any old standalone copies of `embed` skills in each agent's standalone skills folder are removed so skills are not duplicated; unrelated skills are untouched.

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
| `debug` | A bug, crash, oops, hang or misconfiguration in embedded Linux code; you want to know where and why it breaks, proven by tests on this PC or the board and explained point by point in plain words (test code, no fix code), ending in a report with the fix todos | auto | new bring-up/feature → `planning`; learning → `learning`; saving knowledge → `summary`; running the todos of an approved report → `executing-plans` |
| `executing-plans` | A plan from `planning` or a debug report from `debug` is approved and its todos must be implemented on a branch from `dev`, one commit per todo, or its finished branch must be reviewed before the pull request (uses `programming`) | auto | planning → `planning`; bugs → `debug`; the pull request → `programming-discussion` |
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
- [`orchestration/research.md`](orchestration/research.md) — how facts from code and documents are looked up and checked
- Each skill's `SKILL.md`, e.g. [`skills/debug/SKILL.md`](skills/debug/SKILL.md)
- [`skills/document/references/readme-structure.md`](skills/document/references/readme-structure.md)

## Authors

[Humphrey333](https://github.com/Humphrey333)

## License

MIT — see [LICENSE](LICENSE).

**[Back to top](#table-of-contents)**
