---
name: planning
description: "Use when starting a new embedded-engineering topic (new peripheral bring-up, subsystem, board support, or feature) that needs research and a plan before implementation. Not for: a bug, crash or misconfiguration in existing code, including planning its fix (use debug), or running an already approved plan or Debug_*.md report (use executing-plans)."
---

# Planning Embedded Topics

## Overview

A new embedded topic goes through two stages, in strict order: research (facts and trade-offs only, no code) and planning (the developer picks a direction, then a short plan: summary, recap, files, constraints, review focus, todo list). This skill never writes code. It ends when the approved plan is saved as `Plans/Plan_<topic-slug>_<YYYY-MM-DD>.md` and its path is reported. What runs next is decided by the developer or the command that called this skill, not here.

## When to Use

- Starting a new peripheral bring-up, subsystem, board support effort, or feature in embedded Linux/firmware work.
- Not for: a bug, crash or misconfiguration in existing code, including planning its fix (use `debug`, whose report carries the fix todos); running an approved plan or a `Debug_*.md` report (use `executing-plans`); or a trivial one-line change.
- Check this before Step 0. If the request is a bug or brings a `Debug_*.md` report, name the right skill in one line and stop. Load no knowledge and write no plan.

## Helpers this skill uses

| Need | With a shell (`scripts/embed-run.py`) | Without a shell |
|---|---|---|
| Facts from the project's code (`file:line`, git history) | `embed-run.py explore --label <L> --question <Q>` | Read and grep the code yourself |
| Facts from documents (datasheet, TRM, errata, app note, upstream code read online) | `embed-run.py research --label <L> --question <Q> --docs-slice <local Docs/*.md and the vendor's pages> --manual-slice <other sources>`: `docs-researcher`, then `waiting-manual` with a manual-search file for the developer; give them its path and wait. After they confirm, `embed-run.py verify --label <L>` (`--no-manual` when they need no extra search) runs `docs-verifier`; read its report. The slices never overlap. `blocked` (more than 3 values for one fact) means ask the developer before Firecrawl is used. Only `docs-researcher` brings a `.pdf` or `.md` into `Docs/` | Read online yourself and cite the URL; a document that can't be read online becomes a `needed` row in `Docs/REQUIRED_DOCS.md`, then wait for the developer |
| Exploring intent and approaches | `superpowers:brainstorming`, the parts named in Stage 1 | The same steps, done in your own words |

Each call runs its workers in their own processes and prints a `RESULT` line with the report path; read that research report, it is your facts. Independent questions can run as separate calls. The reports are facts for you to check and use, never decisions. Only `docs-researcher` downloads a document.

This skill runs no `writing` pass and starts no other step (developer's choice, 2026-11-25); when a command called it, the command does both.

## Step 0 — Load Shared Knowledge (mandatory, do this first)

Right after the routing check in When to Use, before anything else, read `~/.agents/Knowledge/INDEX.md` (one line per topic).

- Open every topic file in `~/.agents/Knowledge/` whose entry matches the current request (part number, subsystem, board, feature) and apply what it records: constraints, prior decisions and trade-offs, key documents, corrections, preferences, open questions.
- Tell the developer in one line which knowledge files you loaded, or that none matched — they can point you to one you missed.
- Knowledge entries are previously confirmed facts, but if one conflicts with what the developer says now, the developer's current statement wins — flag the conflict so the developer can correct the knowledge file.
- If `INDEX.md` doesn't exist or nothing matches, say so and continue.
- A command can tell you to skip Step 0 (for example when its earlier stage already loaded the knowledge). Then skip it.

## Stage 1 — Research (facts and trade-offs only — no code)

> **We are not coding yet. Ask questions about anything you're uncertain about.**

- **Start with `superpowers:brainstorming`** (invoke it with the Skill tool when you have one). Use only its exploring part: look at the project context, ask clarifying questions one at a time (purpose, constraints, success criteria), and propose 2–3 approaches with trade-offs. Stop there: write no design doc, commit nothing, and do not invoke `writing-plans`; Stage 2 below replaces those. Where brainstorming and this skill differ, this skill's rules win (the developer picks the direction; you may recommend).
- **Scope check.** If the topic covers several independent subsystems, propose one plan per subsystem, each producing something that works and can be checked on its own.
- Gather and summarize what's known, starting from the knowledge loaded in Step 0: relevant existing code in the project (through `embed-run.py explore`), documents and prior art (through `embed-run.py research`), platform and hardware constraints. Open questions recorded in knowledge files are still open — ask them, don't treat them as answered.
- **Hard rule — ask, never assume:** if any point relevant to the topic isn't explicitly stated by the developer — requirements, constraints, hardware details, desired behavior, scope, edge cases, a platform/component document (datasheet, TRM, errata) — stop and ask. Do not guess, infer a "reasonable default," or fill the gap yourself, even temporarily. Every fact taken from a document carries its URL or its `Docs/<file>.md:line`.
  - Stating an assumption out loud ("I'll assume X unless told otherwise") does not satisfy this rule — it is still an assumption. Ask the question and wait for an explicit answer instead of proceeding on a caveat.
  - An inference drawn from the existing codebase (or from a `code-explorer` report) is a *suggested answer*, not a confirmed one — surface it as part of the question, don't substitute it for asking.

  | Rationalization | Reality |
  |---|---|
  | "This detail is minor/obvious" | If the developer didn't say it, it isn't confirmed. Ask. |
  | "I'll state my assumption and keep going" | A stated assumption is still unconfirmed — get an explicit answer before using it. |
  | "Asking slows things down" | An acted-on wrong assumption costs far more than one question. |
  | "I can infer this from the code" | Inference isn't the developer's confirmation — offer it as your suggested answer within the question. |
  | "It's just research, not code yet" | Research is exactly where an unconfirmed assumption gets baked into the plan, then the code. |
  | "They skipped that question, so it can't matter" | Unanswered is not "not needed". Ask again until they answer or say they can't. |
  | "The document they sent is close enough" | A wrong part, revision or a document without the needed fact does not answer the question. Say what is wrong and ask again. |
  | "AGENTS.md says the embed skill wins over brainstorming, so I skip it" | That line settles conflicts. This skill calls brainstorming for its exploring part; use it. |
  | "I'll just download the PDF and read it" | Only `docs-researcher` brings documents in. Without it, read online or add a `needed` row. |

  Red flags — stop and ask instead of continuing: writing "assuming…"/"presumably…" anywhere in the doc; filling in a register value, pin, timing, protocol detail, or behavior that wasn't stated or supplied; picking a default for anything the developer left open; a `curl`/`wget` of a document by you.
- **Re-ask until answered.** Check every reply against the questions you asked. A question left unanswered, an answer that doesn't settle it, or a supplied document that is the wrong part or revision or doesn't hold the needed fact is asked again in the next message, saying what is still missing. Skip it only when the developer says they can't find it or have no information; then record it under the plan's open questions, and a document as `not found (developer)` in `Docs/REQUIRED_DOCS.md`. Never drop a question silently, and don't move to Stage 2 while one is still open.
- For every viable approach/aspect, write out explicit **pros, cons, and trade-offs**. This comparison is the most important output of this stage — don't skip or shortcut it even when one option looks obviously best.
- Note any experiments that would help down-select between close options (e.g. a quick spike, a benchmark, a hardware-in-loop check).
- **Do not generate pseudocode or implementation code here or anywhere in this skill.**

## Stage 2 — Planning (three steps, in order)

### Step 1 — Choose Direction

Present the researched approaches with their trade-offs and ask the developer which direction/technology/method to pursue. You may recommend one with a one-line reason; the choice is theirs. Wait for an explicit choice before moving on.

### Step 2 — Write the Plan

The questions were asked carefully in Stage 1, so the plan stays short. Write it in this order:

1. **Summary**: what the plan is for and what it changes, in a few lines.
2. **Recap**: a short table of what was discussed and decided (constraints, chosen direction and the main trade-off, answers the developer gave, documents with their URL or `Docs/` path).
3. **Files**: a table of every file to create or change and what it is responsible for, one responsibility per file. In an existing project, follow its layout.
4. **Global Constraints**: the project-wide requirements every todo must keep, one line each, exact values as given (kernel or L4T version, toolchain, C/C++ standard, coding style, license, "drivers out-of-tree").
5. **Review Focus**: up to five inputs or failure modes that no todo's check covers yet and that are most likely to bite on the target (power-up order, a missing device, an I2C NACK, a full buffer, a mode switch), most likely first. For each, add the check to the todo that owns the code. An empty section means you checked and found none.
6. **`## Todo`**: a numbered checklist, `- [ ] N. <what to change, in which files/APIs/registers, and why>`. A todo is the smallest change that carries its own check and that a reviewer could reject on its own; fold setup and config into the todo that needs them. A todo that involves programming carries enough concrete detail to code it without asking: file, function name and signature, values with their source, and the names later todos rely on. Each todo ends with its check (test, host build, expected log or register state, or a board check for the developer).
7. **Open questions**, if any.

No step-by-step section besides the todo list. The todos are run in order, one commit per todo, without asking between them.

The README and build/run instructions are not todos here; they are written afterwards from the finished work.

**Self-review before showing it.** Check, and fix inline: every requirement from Stage 1 has a todo; every todo can be coded without asking and holds no "TBD", "handle errors" or other line that decides nothing; names and signatures match across todos; each Review Focus line has its check in a todo; the plan is shorter than the code it describes.

### Step 3 — Final Review and Approval

Once the plan is settled, do not move on silently:

1. **Show the plan cleanly and briefly** as a standalone document the developer can read without the discussion: all parts of Step 2, nothing new, only what was already agreed.
2. **Propose the file name** `Plan_<topic-slug>_<YYYY-MM-DD>.md` (slug = what the plan is for, e.g. `Plan_imx586-mipi-csi-bringup_2026-10-10.md`) and ask exactly once: *"Do you agree with this plan, and with saving it under this name?"*
3. **Wait for an explicit yes.** Corrections or "no" → fix the plan, show it again, and ask again. Silence, "looks fine, whatever", or your own judgment that it's agreed does not count.
4. **On yes:** write the plan to `Plans/Plan_<topic-slug>_<YYYY-MM-DD>.md` in the current directory (create `Plans/` if missing) and tell the developer the path in one line. **The skill ends here.** Name no next skill, propose no next step, start nothing.

## Save the Topic Doc

The stored doc is `Plans/Plan_<topic-slug>_<YYYY-MM-DD>.md` in the current directory, written once at the Stage 2 Step 3 approval gate (not before, not left unsaved after). Content: the parts of Stage 2 Step 2, with the Stage 1 trade-offs and the chosen direction in the recap. Whoever runs the plan later ticks the todos and adds `## Review results`. If the plan changes later, update the same file and re-confirm with the developer.

## Common Mistakes

- Skipping Step 0 — re-researching or re-asking what's already recorded in `~/.agents/Knowledge/`, or re-proposing an option a prior session already rejected.
- Skipping `superpowers:brainstorming` at the start of research, or letting it write a design doc, commit, or hand off to `writing-plans`.
- Doing the code and document research yourself when a shell is there, instead of `embed-run.py explore` and `research`; dispatching research agents with the Agent tool; or stopping because there is no shell instead of doing it inline.
- Downloading a document yourself, using a document fact without its URL or `Docs/` line, or (without agents) listing a document in `Docs/REQUIRED_DOCS.md` before trying to read it online.
- Generating pseudocode or code at any stage — this skill plans only.
- Skipping the pros/cons/trade-offs comparison in Stage 1 because one option "obviously" wins.
- Picking the direction for the developer instead of asking in Stage 2 Step 1.
- A plan without the Files table, Global Constraints or Review Focus, or skipping the self-review.
- Writing todos without concrete, actionable detail or without a check, todos too big to review on their own, or setup todos that check nothing.
- Writing a long step-by-step section instead of the parts of Stage 2 Step 2.
- Moving to the save without the clean plan, the single final "do you agree?" question, and an explicit yes.
- Treating the developer's lack of objection as approval, or saving the plan file before they confirm it (and its name).
- Saving the plan under any name other than `Plans/Plan_<topic-slug>_<YYYY-MM-DD>.md`, or outside the current directory's `Plans/`.
- After the save, naming or starting the next skill or step, or running a `writing` pass yourself.
- Taking a bug or a `Debug_*.md` report and planning its fix here, instead of naming `debug` or `executing-plans` and stopping.
- Dropping a question the developer didn't answer, or accepting a wrong or incomplete document, instead of asking again until they answer or say they can't find it.
- Filling any undeclared point — a detail, default, or inference — with an assumption instead of stopping to ask, or stating the assumption as a caveat instead of getting explicit confirmation.

---

The plan parts (scope check, Files, Global Constraints, Review Focus, todo size, self-review) are adapted from `writing-plans` in obra/superpowers (MIT License).
