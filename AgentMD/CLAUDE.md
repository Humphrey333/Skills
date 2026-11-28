# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Claude Code specifics

- Skills load through the Skill tool. Invoke the matching embed skill (`embed:<name>` in Claude Code) before acting, including before clarifying questions.
- Shared knowledge lives in `~/.agents/Knowledge/`. `planning` reads `INDEX.md` first (its Step 0); `summary` writes it.
- `summary`, `document`, `handoff` and `half-clone` are manual-only. Propose them, never self-trigger.
- The chains run as commands: `/embed:feature`, `/embed:fix`, `/embed:new-project`, `/embed:jetson-driver`, `/embed:equipment`. Their shared rules (gates, writing pass, the loop) are in the plugin's `orchestration/shared.md`.
