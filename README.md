# Skills

A library of skills for embedded Linux engineering with coding agents. The skills plan a new bring-up, scaffold the project, write the code from the plan, find bugs from a description, write the documents, and keep knowledge between sessions. Home: https://github.com/Humphrey333/Skills

## Table of Contents

- [About the Project](#about-the-project)
  - [Workflows](#workflows)
  - [How the review works](#how-the-review-works)
  - [Working rules](#working-rules)
  - [Hooks](#hooks)
- [Project Status](#project-status)
- [Getting Started](#getting-started)
  - [Dependencies](#dependencies)
  - [Getting the Source](#getting-the-source)
  - [Installation](#installation)
  - [Usage](#usage)
- [Shared Knowledge Layer](#shared-knowledge-layer)
- [Release Process](#release-process)
  - [Versioning](#versioning)
- [How to Get Help](#how-to-get-help)
- [Further Reading](#further-reading)
- [Authors](#authors)
- [License](#license)

## About the Project

Each skill is a `SKILL.md` that tells the agent how to work through one kind of task. There is nothing to build.

The library ships as one plugin, `embed`, for Claude Code, Antigravity (`agy`), Gemini CLI and Codex. It holds 20 skills:

- **5 workflows** run a whole chain, such as `/embed:feature`.
- **15 single skills** do one step and stop, so each also works on its own.

### Workflows

Read each chain from top to bottom. **[yes]** means the workflow stops there until you say yes. After a step's name, it means you see the draft first and it is written on your yes. You can leave out `document` or `summary` when you approve the pull request.

**`/embed:feature`**: build a feature in an existing project

```text
planning                write the plan
  → [yes] code          executing-plans: one commit per todo
  → reviewer            this session reviews the whole diff
  → co-reviewer         Gemini reviews the same diff, read-only
  → one list            both reviews merged, you decide conflicts
  → [yes] fixes         one commit per point
  → [yes] pull request  into dev, you review and merge in Gitea
  → document [yes]      README.md and BUILD.md, written on your yes
  → summary [yes]       what was learned, saved on your yes
```

**`/embed:fix`**: find and fix a bug

```text
debug                 find the cause, write the report
  → [yes] code        one commit per todo
  → reviewer → co-reviewer → one list → [yes] fixes
  → [yes] pull request
  → your board test   not fixed: [yes] back to debug
  → you review and merge
  → document [yes] → summary [yes]
```

**`/embed:new-project`**: start a new C/C++ userspace project

```text
planning                          write the plan
  → [yes] create-coding-template  CMake skeleton that builds
  → [yes] Gitea repo              with main and dev
  → [yes] code                    then the same steps as /embed:feature
```

**`/embed:jetson-driver`**: write a Jetson overlay (`.dtbo`) or driver (`.ko`)

```text
jetson-drivers              collect the facts in an info sheet
  → [yes] planning          write the plan from the sheet
  → [yes] jetson-drivers    source files and host build
  → your board steps        you install and test
  → [yes] summary           (optional)
```

**`/embed:equipment`**: choose hardware for a requirement

```text
planning                       write the research plan
  → [yes] equipment-searching  search, compared with your own search file
  → [yes] verify               every link and every spec
  → [yes] Export files         selection and vendors
```

To save tokens, run `/clear` once the plan is saved, then start the command again with the plan's path.

### How the review works

1. **Reviewer:** the session reads the whole diff and runs the static tools that apply (`cppcheck`, `clang-tidy`, `clang-format`, `checkpatch.pl`, `dtc`).
2. **Co-reviewer:** Gemini reviews the same diff on its own, at the same time (`scripts/agy-review.sh`).
3. **Check:** the session looks up each Gemini finding in the code and drops the false ones.
4. **One list:** you see which tools ran and what each found, then every point, worst first, and decide the conflicts.
5. **Fixes:** after your yes, each point is fixed, tested and committed alone. Style points share one commit.
6. **Second review:** runs unless every point was style only.

**Your code goes to Gemini:** the co-review sends the branch's diff to Gemini through the `agy` CLI. In a workflow, your yes to start coding covers this; say then if you want the review without Gemini. If `agy` is missing or fails, the co-review is skipped and the session's own review still runs.

### Working rules

- **One session:** the session you start does every step, with no worker agents (one exception: `learning` has a helper agent review each new lesson). In our test, splitting the same 5-todo plan over several sessions used 1.3 to 3 times the tokens.
- **Code:** the todos run in order on a branch from `dev`. Work stops after 3 failed tries on a check, or on a fact only you can give.
- **Gitea:** the agent works as the user `Agent`. It pushes, opens the pull request and answers your comments. Only you merge.
- **Research:** every fact has a source, and what was not found is listed. You can name a Markdown file with your own search result to compare. Firecrawl is used only when you ask.
- **PDFs:** `scripts/doc-intake.sh` downloads a PDF in a sandbox, scans it for viruses and converts it to Markdown. Only `Docs/<name>.md` is read.
- **Known limit:** `pdf2md` can mix lines from a two-column PDF. Check important quotes and table values against the PDF.
- **Writing:** the workflows run `writing` on the text you read. It replaces the signs of AI writing and keeps every fact, number and command.

### Hooks

Hooks run in Claude Code and Antigravity. Gemini CLI and Codex have none.

| Action | What |
|---|---|
| Asks you first | Paths outside your allowed folders, and any SSH |
| Blocks | Flashing, promoting, and kernel or module installs |
| | Merging a pull request (a local `git merge` is not blocked) |
| | Forced pushes, and pushes to an existing `main` or `dev` |
| | `agy --yolo`, and Claude runs that bypass permissions |
| | Opening a PDF directly (Claude Code only) |
| Warns | About C/C++ and device-tree edits, from `clang-format`, `checkpatch.pl` and `dtc` |
| Reminds | To load `isp-tuning` before a `*.isp` edit |
| Loads | `AGENTS.md` at session start (Claude Code only; the other agents read it without a hook) |
| Saves | Session notes, in `~/.agents/Sessions/` |

You set the allowed folders in `~/.agents/allowed-folders.json`. See [Allowed folders](AgentMD/README.md#allowed-folders).

**[Back to top](#table-of-contents)**

## Project Status

| Part | Status |
|---|---|
| `planning`, `executing-plans`, `debug`, `document` | working |
| `create-coding-template`, `programming`, `programming-discussion` | working |
| `equipment-searching`, `isp-tuning` | working |
| `summary`, `learning`, `writing` | working |
| Workflows `feature`, `fix`, `new-project`, `equipment` | working |
| Gemini review, hooks, `install.sh`, `init.sh` | working |
| `jetson-drivers` and the `jetson-driver` workflow | not verified: no real run on a Jetson |
| `handoff`, `half-clone` | not verified |

**[Back to top](#table-of-contents)**

## Getting Started

### Dependencies

- At least one agent: Claude Code (with `claude plugin`), Antigravity, Gemini CLI or Codex.
- Linux with bash. `AgentMD/init.sh` needs a Debian-based system, because it installs packages with `apt-get`.
- sudo, only for the `apt` packages: `cmake`, `cppcheck`, `clang-tidy`, `clang-format`, `clamav`, `bubblewrap`, `qpdf`, `poppler-utils`.
- Node.js with npm, and Python 3.
- A Firecrawl API key. `init.sh` asks for it once and stops without it.
- An SSH key with access to the `Humphrey333/pdf2md` repo on GitHub. `init.sh` clones it over SSH.
- For the Gemini co-review: the [`agy` CLI](https://antigravity.google/docs/cli-using), installed and signed in by you. `init.sh` only checks for it.
- For code review: a local Gitea and its CLI `tea`. See [Gitea setup](AgentMD/README.md#gitea-setup-once).

### Getting the Source

```bash
git clone https://github.com/Humphrey333/Skills.git
cd Skills
```

### Installation

1. On first setup, install the host tools, save the Firecrawl key, and add the companion `antigravity` (Claude Code) and `superpowers` plugins:

   ```bash
   bash AgentMD/init.sh
   ```

2. Install the rules and the plugin for all agents:

   ```bash
   bash AgentMD/install.sh
   ```

   Or only for some:

   ```bash
   bash AgentMD/install.sh --agents claude,codex
   ```

3. For Claude Code, make sure `~/.claude/CLAUDE.md` contains this line:

   ```text
   @~/.agents/AGENTS.md
   ```

   - **You already have that file:** add the line by hand.
   - **You don't have it:** run `bash AgentMD/install.sh --agents claude --claude-stub` to create it. On an existing file, this option can replace all of its content.

   Without the line, the rules come from a hook, and Claude Code shows only a preview of hook text over about 10,000 characters.

4. For `/embed:feature`, `/embed:fix` and `/embed:new-project`, set up the local Gitea once. This needs Docker, and Homebrew if `tea` is not installed yet. Add the same `--agents` choice if you made one in step 2:

   ```bash
   bash AgentMD/install.sh --gitea
   ```

5. Restart the agent session, then check:

   ```bash
   bash AgentMD/init.sh --check
   claude plugin list                  # shows embed@embed-local
   ```

**Before you overwrite:** when files already exist and differ, `install.sh` lists them and asks once: overwrite all or skip all. It makes no backup, so copy what you want to keep first. With no terminal, it skips them.

The installer also removes old standalone copies of the `embed` skills. Unrelated skills are not touched. Where each file goes is in [`AgentMD/README.md`](AgentMD/README.md#where-files-go).

### Usage

Start a workflow with its command, or resume one with the path of its saved plan or report:

```text
/embed:feature add a frame histogram
/embed:feature Plans/Plan_<slug>_<date>.md
```

In Antigravity, Gemini CLI and Codex, call the workflow by its skill name, such as `feature`.

**Skills that start on their own** when your request matches:

| You want to | Skill |
|---|---|
| Plan a new bring-up, subsystem, board support or feature | `planning` |
| Create a CMake project skeleton, or refine `.clang-format` and `.clang-tidy` | `create-coding-template` |
| Find where and why a bug happens (it writes test code, no fix) | `debug` |
| Run the todos of an approved plan or debug report, or review its branch | `executing-plans` |
| Write or change code | `programming` |
| Create the Gitea repo, open a pull request or answer its review | `programming-discussion` |
| Write a Jetson overlay or out-of-tree driver | `jetson-drivers` |
| Choose a sensor, lens, IMU, SoM or other part | `equipment-searching` |
| Port or tune a Jetson `camera_overrides.isp` | `isp-tuning` |
| Learn a topic from an offline HTML course with exams, or check written lessons for wrong and outdated facts (`review <topic>`) | `learning` |
| Make a draft read less like AI | `writing` |

**Skills that run only when you ask**, by command or by your yes in a workflow:

| You want to | Command |
|---|---|
| Update `README.md` and `BUILD.md` | `/embed:document` |
| Save what was learned in this session | `/embed:summary` |
| End a session and leave notes for a new one | `/embed:handoff` |
| Continue a long conversation in a new session | `/embed:half-clone` |

Each `skills/<name>/SKILL.md` says in full when to use the skill and when not to.

**[Back to top](#table-of-contents)**

## Shared Knowledge Layer

`~/.agents/Knowledge/` is the memory shared by all projects and agents.

- **Written by** `summary`: one `<topic-slug>.md` per topic, plus one line in `INDEX.md`.
- **Read first by** `planning`, `debug`, `jetson-drivers`, `equipment-searching` and `isp-tuning`.
- **On a conflict**, what you say now wins, and the old entry is flagged for `/embed:summary`.

The installer creates the folder once and never overwrites it.

**[Back to top](#table-of-contents)**

## Release Process

TODO: release cycle and how to find the latest release (no tags or release branches exist yet).

### Versioning

TODO: versioning scheme.

## How to Get Help

TODO: contact or issue tracker.

## Further Reading

- [`AgentMD/README.md`](AgentMD/README.md): installer, Gitea setup and where files go
- [`AgentMD/AGENTS.md`](AgentMD/AGENTS.md): the rules every agent follows
- [`CLAUDE.md`](CLAUDE.md): rules for working in this repo
- [`skills/CLAUDE.md`](skills/CLAUDE.md): conventions for writing or editing a skill
- [`orchestration/research.md`](orchestration/research.md): how facts are looked up and checked
- [`plugins_manage.json`](plugins_manage.json): every tool, server and plugin used, with its critical settings (no secrets)

## Authors

[Humphrey333](https://github.com/Humphrey333)

## License

MIT, see [LICENSE](LICENSE).

**[Back to top](#table-of-contents)**
