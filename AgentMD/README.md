# AgentMD

The single agent-neutral rules file (`AGENTS.md`) and the installer that puts it, together with all skills in this repo, on any Linux machine. No agent-specific rule files exist.

## Table of Contents

- [Workflow and skills](#workflow-and-skills)
- [Allowed folders](#allowed-folders)
- [Install](#install)
- [Gitea setup (once)](#gitea-setup-once)
- [Where files go](#where-files-go)
- [Changing a skill later](#changing-a-skill-later)
- [Reference clones](#reference-clones)

## Workflow and skills

The `embed` plugin holds 5 workflows and 15 single skills for every agent. Call a workflow as `/embed:<name>` in Claude Code, or by its skill name in Antigravity, Gemini CLI and Codex.

The main README shows [each workflow step by step](../README.md#workflows) and [how the review works](../README.md#how-the-review-works).

**Workflows** (`feature`, `fix`, `new-project`, `jetson-driver`, `equipment`):

- Each gate question waits for your explicit yes, and names every step that yes covers. The todos run in order without a question, with one commit and one tick each.
- In `feature`, `fix` and `new-project` the review starts on its own after the last todo. Your yes to start coding covers it, including sending the diff to Gemini.
- The todos stop after 3 failed tries on a check, or on a question only you can answer.
- Review points are fixed only after your yes.
- Everything runs in the session you started, with no worker agents. Only the Gemini review runs beside it.
- Each workflow skill holds its own rules. The research rules are in [`orchestration/research.md`](../orchestration/research.md).
- The workflows run `writing` on the text you read.

**Single skills:**

- Each does one step and stops. It starts no other skill and runs no `writing` pass of its own.
- Used on their own: `learning`, `isp-tuning`, `writing`, `handoff`, `half-clone`, and any chain skill for a single step.
- To swap a skill, change its name in the 5 workflow skills (`skills/{feature,fix,new-project,jetson-driver,equipment}/SKILL.md`), in `AGENTS.md`, and in the routing lines of its siblings.

**Hooks** run in Claude Code (`hooks/hooks.json`) and Antigravity (`AgentMD/agy-hooks.json`, installed as `hooks.json`). The main README lists [what they ask, block and warn about](../README.md#hooks). In addition:

- **Rules:** `agents-load.js` loads `AGENTS.md` in Claude Code. Antigravity reads its own `rules/AGENTS.md`.
- **Paths:** the guard asks before a path outside the start folder, `/tmp` and your [allowed folders](#allowed-folders). The plugin's own files and `agy` artifacts can be read and run without asking.
- **SSH:** it asks before every `ssh`, `scp`, `sftp`, `rsync` or git over SSH (`AGENTS.md` rule 9). In Antigravity it uses `force_ask`.
- **Session notes:** kept for 30 days in `~/.agents/Sessions/`, and loaded at the start as historical reference only.

`executing-plans` is forked from superpowers `executing-plans`, and `programming` from ponytail. `writing` is forked from humanize-writing plus the Wikipedia list of AI-writing signs. The hook and session-note patterns are adapted from everything-claude-code. The attribution is at the end of each `SKILL.md` and in each script.

## Allowed folders

`~/.agents/allowed-folders.json` lists the folders agents may use on this host without asking: `rw` (read and write) or `ro` (read only). Edit it by hand; the next tool call uses it. The session's start folder and `/tmp` are always allowed, `/` and the whole home folder are refused, and login tokens, agent settings, SSH and any change to the list itself still ask. In a `ro` folder, a command that may change files asks too. In an inline Python script (`python3 - <<'EOF'`) the guard checks the quoted paths and SSH commands, not the rest of the text; it never changes the script. A path the script builds from pieces is not seen, so this is a check, not a sandbox. If the file is missing or broken, only the start folder and `/tmp` are allowed.

`install.sh` creates it from `allowed-folders.json` (agent folders only) and never overwrites yours. `allowed-folders.sample.json` shows how to add your own.

For Antigravity (`agy`), `bash install.sh` automatically syncs your `rw` (`write_file(<dir>)`) and `ro` (`read_file(<dir>)`) folders from `~/.agents/allowed-folders.json` plus safe local workflow commands and `agentMode: "auto"` into `~/.gemini/antigravity-cli/settings.json` whenever `antigravity` is selected (printing the diff, keeping `allowNonWorkspaceAccess` off, `ask` rules on SSH/sudo/secrets/settings, `deny` rules on flashing/`dd`, and all existing `model`/`trustedWorkspaces`/custom entries intact). Re-running `bash install.sh` after editing `allowed-folders.json` prunes folders you removed or downgraded from `rw` to `ro` (tracked in `~/.agents/.agy-permissions-managed.json`).

## Install

```bash
git clone <your Skills repo URL> Skills
cd Skills/AgentMD
bash install.sh                     # all agents, copy mode
bash install.sh --link              # symlink to this clone instead of copying
bash install.sh --agents claude,codex
bash install.sh --claude-stub       # also create ~/.claude/CLAUDE.md with the line @~/.agents/AGENTS.md
bash install.sh --gitea             # also set up the local Gitea review workspace
```

- Agents: `claude`, `codex`, `gemini`, `antigravity` (default: all).
- If a target already exists and differs, the script lists every such item first, then asks once: overwrite all or skip all. With no terminal it skips all. An overwritten file or skill is replaced with no backup, so copy anything you want to keep first.
- `--claude-stub` is for a machine with no `~/.claude/CLAUDE.md`. If you already have one, add the line `@~/.agents/AGENTS.md` by hand: "overwrite all" replaces the whole file.
- Developer-only files (`Requi*`, `Plans*`) are never copied into the installed skills.
- Restart your agent sessions afterwards.
- Without `--gitea`, the installer ends with a warning (and changes nothing) if `tea` is missing or there is no `Agent` login. See the next section.
- Run `bash init.sh` once on first setup for host tools (`cmake`, `cppcheck`, `clang-tidy`, `clang-format`, `clamav`, `bwrap`, `qpdf`, `poppler-utils`, `pdf2md`), `firecrawl-mcp` + shared key, the `antigravity` Claude plugin, and the companion `superpowers` plugin (`https://github.com/obra/superpowers`) across all 4 agents (`bash init.sh --check` checks all of them).

## Gitea setup (once)

Code review runs in a local Gitea at `http://localhost:3000`. Two accounts take part:

- `Agent`: the agent's own Gitea user (the agent). All code from the agent is pushed as `Agent`. It never uses your token.
- `Humphrey333`: you, the reviewer and maintainer. You own every repo, review the pull requests and merge.

### Automatic: `bash install.sh --gitea`

Run it in a terminal. Each step is skipped when it is already done, so running it again is safe.

| Step | Done by |
|---|---|
| Install `tea`, the Gitea CLI (`brew install tea`) | script |
| Start Gitea: `docker run -d --name=gitea --restart unless-stopped -p 3000:3000 -p 222:22 -v gitea-data:/data gitea/gitea:28.2.0` (or `docker start gitea` if it exists) | script |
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

Edit the skill under `../skills/` in this repo, then:

| Agent | Installed as a copy (default) | Installed with `--link` |
|---|---|---|
| Claude Code | restart, or `/reload-plugins` | the same |
| Antigravity | `bash install.sh` | `bash install.sh --link --agents antigravity` |
| Gemini CLI, Codex | `bash install.sh` | nothing to re-run |

Antigravity needs a new install even with `--link`, because it skips symlinked skills and always gets a copy.

The conventions for editing a skill are in [`skills/CLAUDE.md`](../skills/CLAUDE.md).

## Reference clones

`andrej-karpathy-skills/`, `ponytail/`, `superpowers/` and `humanize-writing-skill/` in this folder are upstream clones kept as reading material. They are git-ignored and never installed.
