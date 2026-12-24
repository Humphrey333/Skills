# AgentMD

The single agent-neutral rules file (`AGENTS.md`) and the installer that puts it, together with all skills in this repo, on any Linux machine. No agent-specific rule files exist.

## Table of Contents

- [Workflow and skills](#workflow-and-skills)
- [Install](#install)
- [Gitea setup (once)](#gitea-setup-once)
- [Where files go](#where-files-go)
- [Changing a skill later](#changing-a-skill-later)
- [Reference clones](#reference-clones)

## Workflow and skills

All 5 workflow chains (`feature`, `fix`, `new-project`, `jetson-driver`, `equipment`) ship as manual skills inside the `embed` plugin for every agent (invoked as `/embed:<name>` in Claude Code, or by skill name in Antigravity, Gemini CLI, and Codex). Each step waits for the developer's explicit yes, except the todos: they run in order with one commit and one tick each, and stop after 3 failed tries on a check or on a question only the developer can answer. Review points are fixed only after the developer's yes. Everything runs in the session you started (no worker agents); only the Gemini review runs beside it. Each workflow skill holds its own rules; the research rules are in `orchestration/research.md`.

| Workflow | Chain |
|---|---|
| `feature` (`/embed:feature`) | `planning` → `executing-plans` (todos one by one, one commit each; then the session's own review beside a read-only Gemini review, one list) → your yes → the fixes → pull request and review in Gitea (`programming-discussion`) → `document` → `summary` |
| `fix` (`/embed:fix`) | `debug` → the same code step → pull request → your board test (nothing worked: back to `debug`) → review and merge → `document` → `summary` |
| `new-project` (`/embed:new-project`) | `planning` → `create-coding-template` → Gitea repo → the `feature` steps |
| `jetson-driver` (`/embed:jetson-driver`) | `jetson-drivers` to the info sheet → `planning` from the sheet → `jetson-drivers` source and host build of `.dtbo`/`.ko` → your board steps → `summary` |
| `equipment` (`/embed:equipment`) | `planning` (research plan) → `equipment-searching` search, compared with your own search file → verify every link and spec → Export files |

Every leaf skill does one step and stops; it starts no other skill and runs no `writing` pass of its own. The 5 workflow skills run `writing` on the text you read. Used on their own: `learning`, `isp-tuning`, `writing`, `handoff`, `half-clone` (session continuity), and any chain skill for a single step. To swap a skill, change its name in the 5 workflow skills (`skills/{feature,fix,new-project,jetson-driver,equipment}/SKILL.md`), `AGENTS.md`, and the routing lines of its siblings.

The dual-runtime hooks (`hooks/hooks.json` for Claude Code; `AgentMD/agy-hooks.json` bundled as `hooks.json` for Antigravity) load `AGENTS.md` (`agents-load.js` in Claude Code; native `rules/AGENTS.md` in Antigravity); stop and ask you before touching a path outside the session's start folder / workspace, `/tmp` and the folders listed in `~/.agents/allowed-folders.json` (plus read/exec of the plugin's own files and `agy` artifacts), and before every `ssh`, `scp`, `sftp`, `rsync` or git-over-SSH (`AGENTS.md` rule 9, using `force_ask` in Antigravity); block opening a PDF directly (`pdf-guard.js`, Claude Code only), block flashing, promoting, kernel and module installs, merges, pushes to `main` or `dev`, forced pushes, `--yolo` Antigravity runs, and `--dangerously-skip-permissions`/`bypassPermissions` Claude runs; warn after C/C++ and device-tree edits (`clang-format`, the project's `checkpatch.pl`, `dtc`); remind to load `isp-tuning` before a `*.isp` edit; and keep session notes in `~/.agents/Sessions/` (30 days), loaded at the start as historical reference only.

`executing-plans` is forked from superpowers `executing-plans`, and `programming` from ponytail. `writing` is forked from humanize-writing plus the Wikipedia list of AI-writing signs. The hook and session-note patterns are adapted from everything-claude-code. The attribution is at the end of each `SKILL.md` and in each script.

## Allowed folders

`~/.agents/allowed-folders.json` lists the folders agents may use on this host without asking: `rw` (read and write) or `ro` (read only). Edit it by hand; the next tool call uses it. The session's start folder and `/tmp` are always allowed, `/` and the whole home folder are refused, and login tokens, agent settings, SSH and any change to the list itself still ask. In a `ro` folder, a command that may change files asks too. In an inline Python script (`python3 - <<'EOF'`) the guard checks the quoted paths and SSH commands, not the rest of the text; it never changes the script. A path the script builds from pieces is not seen, so this is a check, not a sandbox. If the file is missing or broken, only the start folder and `/tmp` are allowed.

`install.sh` creates it from `allowed-folders.json` (agent folders only) and never overwrites yours. `allowed-folders.sample.json` shows how to add your own.

For Antigravity (`agy`), run `bash install.sh --agy-permissions` after editing `~/.agents/allowed-folders.json` to mirror your `rw` (`write_file(<dir>)`) and `ro` (`read_file(<dir>)`) folders plus safe local workflow commands and `agentMode: "auto"` into `~/.gemini/antigravity-cli/settings.json` (while keeping `allowNonWorkspaceAccess` off, `ask` rules on SSH/sudo/secrets/settings, `deny` rules on flashing/`dd`, and all existing `model`/`trustedWorkspaces`/custom entries intact). Re-running `--agy-permissions` prunes folders you removed or downgraded from `rw` to `ro` (tracked in `~/.agents/.agy-permissions-managed.json`).

## Install

```bash
git clone <your Skills repo URL> Skills
cd Skills/AgentMD
bash install.sh                     # all agents, copy mode
bash install.sh --link              # symlink to this clone instead of copying
bash install.sh --agents claude,codex
bash install.sh --claude-stub       # also write 1-line @~/.agents/AGENTS.md at ~/.claude/CLAUDE.md
bash install.sh --agy-permissions   # also sync allowed-folders.json + safe command rules into agy settings.json
bash install.sh --gitea             # also set up the local Gitea review workspace
```

- Agents: `claude`, `codex`, `gemini`, `antigravity` (default: all).
- If a target already exists and differs, the script lists every such item first, then asks once: overwrite all or skip all. With no terminal it skips all. An overwritten file or skill is replaced with no backup, so copy anything you want to keep first.
- Developer-only files (`Requi*`, `Plans*`) are never copied into the installed skills.
- Restart your agent sessions afterwards.
- Without `--gitea`, the installer ends with a warning (and changes nothing) if `tea` is missing or there is no `Agent` login. See the next section.
- Run `bash init.sh` once on first setup for host tools (`cppcheck`, `clang-tidy`, `clamav`, `bwrap`, `qpdf`, `poppler-utils`, `pdf2md`), `firecrawl-mcp` + shared key, the `antigravity` Claude plugin, and the companion `superpowers` plugin (`https://github.com/obra/superpowers`) across all 4 agents (`bash init.sh --check` checks all of them).

## Gitea setup (once)

Code review runs in a local Gitea at `http://localhost:3000`. Two accounts take part:

- `Agent`: the agent's own Gitea user (the agent). All code from the agent is pushed as `Agent`. It never uses your token.
- `Humphrey333`: you, the reviewer and maintainer. You own every repo, review the pull requests and merge.

### Automatic: `bash install.sh --gitea`

Run it in a terminal. Each step is skipped when it is already done, so running it again is safe.

| Step | Done by |
|---|---|
| Install `tea`, the Gitea CLI (`brew install tea`) | script |
| Start Gitea: `docker run -d --name=gitea --restart unless-stopped -p 3000:3000 -p 222:22 -v gitea-data:/data gitea/gitea:latest` (or `docker start gitea` if it exists) | script |
| Type the Gitea URL (Enter keeps `http://localhost:3000`); the script waits until Gitea answers | you type, script checks |
| Open the URL, finish the install page the first time, and register your own account (the first account is the admin) | you, in the browser |
| Type your Gitea username (Enter keeps `Humphrey333`); the script checks it exists | you type, script checks |
| Create the user `Agent` and its token (the script prints the steps, the same as steps 2 and 3 below) | you, in the browser |
| Paste the `Agent` token at the hidden prompt; the script runs `tea login add --name Agent` and checks it | you paste, script logs in |
| Name the repos you already own that `Agent` should work on; add `Agent` as Write collaborator on each; the script checks `Agent` can push | you, in the browser; script checks |

The `gitea-data` volume keeps repos and accounts when the container is removed. A `gitea` container started earlier without that volume is reused as it is, and its data is lost if you remove it.

### By hand (fallback)

1. Install `tea`, the Gitea CLI (https://gitea.com/gitea/tea). Tested with `tea` 0.16 and Gitea 28.2.
2. As a Gitea admin, create the user `Agent`: Site Administration → User Accounts → Create User Account. Log in as `Agent` once to set its password.
3. As `Agent`: Settings → Applications → Generate token, with these scopes: repository read/write, user read, issue read/write.
4. Add the token as the `tea` login named `Agent`:

   ```bash
   tea login add --name Agent --url http://localhost:3000 --token <Agent's token>
   tea login list          # the Agent row must show USER Agent
   ```

5. For an existing repo of yours, add `Agent` as a **Write** collaborator (Repo → Settings → Collaborators).

### New repos

`Agent` creates the repo when the project is first set up (`create-coding-template` → `programming-discussion`), pushes `main` and `dev`, then transfers it to you. Accept the transfer in Gitea and keep `Agent` as a **Write** collaborator (Repo → Settings → Collaborators).

The agent sets two things per repo, only in that repo's `.git/config`: the commit identity `Agent`, and a credential helper that asks `tea` for the `Agent` token on push. Your global git config is not touched.

When you review: comment on lines, then submit with the green **Review** button (Comment, Approve or Request changes). A review you only started stays a draft that `Agent` can't see.

## Where files go

| Agent | Rules | Self-contained plugin/extension |
|---|---|---|
| Shared canonical | `~/.agents/AGENTS.md` | — |
| Claude Code | a line `@~/.agents/AGENTS.md` in `~/.claude/CLAUDE.md` (`--claude-stub` writes it); without it the `SessionStart` hook `agents-load.js` loads the file, but Claude Code shows only a preview of hook text over about 10,000 characters. | `embed@embed-local` (read in place): 20 skills, `orchestration/`, 8 hooks, `scripts/`, `.mcp.json` (`firecrawl`) |
| Antigravity (`agy`) | native `rules/AGENTS.md` inside the plugin | `~/.gemini/config/plugins/embed` (`agy plugin install`, clean copy even with `--link` since `agy` skips symlinked skills): 20 skills, `orchestration/`, `rules/AGENTS.md`, 6 native hooks, `scripts/`, `mcp_config.json` (`firecrawl`) |
| Gemini CLI | native `AGENTS.md` via extension `contextFileName` | `~/.gemini/extensions/embed`: 20 skills, `orchestration/`, `AGENTS.md`, `scripts/`, `gemini-extension.json` (`firecrawl`) |
| Codex | `~/.codex/AGENTS.md` (same `AGENTS.md`) | `~/.agents/plugins/embed` + `~/.agents/plugins/marketplace.json` (enable via `/plugins`): 20 skills, `orchestration/`, `scripts/`, `mcp.json` (`firecrawl`) |

Old standalone copies of `embed` skills in `~/.claude/skills/`, `~/.agents/skills/`, `~/.gemini/skills/`, and `~/.gemini/config/skills/` — as well as obsolete installer-managed `~/.claude/AGENTS.md` and `~/.gemini/GEMINI.md` files — are removed automatically so no agent loads duplicates; unrelated skills and user-edited rule files are untouched. The installer also creates `~/.agents/Knowledge/INDEX.md` and `~/.agents/Learning/INDEX.md` once, for every agent, and never overwrites them. There are no agent-specific rule files: every agent receives the identical `AGENTS.md`. The paths come from each agent's documentation and are one table at the top of `install.sh`. If an agent moves them, edit that table.

## Changing a skill later

Edit the skill under `../skills/` in this repo. Claude Code reads the plugin in place, so a restart (or `/reload-plugins`) picks the change up; for the other agents run `bash install.sh` again (in `--link` mode nothing needs re-running). The skill rules for editing are in `../CLAUDE.md`.

## Reference clones

`andrej-karpathy-skills/`, `ponytail/`, `superpowers/` and `humanize-writing-skill/` in this folder are upstream clones kept as reading material. They are git-ignored and never installed.
