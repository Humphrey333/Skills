---
name: debug
description: "Use when a developer reports a bug, crash, kernel panic/oops, hang, or misconfiguration (e.g. a misbehaving camera sensor) in embedded Linux code or configuration (drivers, bootloader, device-tree/sensor settings, userspace daemons) and wants to know where and why it breaks and how to fix it, especially when the report is incomplete or platform documentation is needed, or when fixes from an earlier debug report failed on the board. Not for: a new bring-up or feature (use planning), learning a topic (use learning), saving session knowledge (use summary), or running the fix todos of an approved Debug_*.md report (use executing-plans)."
---

# Embedded Debugging

## Overview

Collect the facts, understand the source, find the exact place or places that cause the reported symptom, recommend how to fix each one, and write a report whose `## Todo` list can be run as it stands. Every point and solution is explained so a person gets it on the first read: short, plain words, still precise. Claude reads and reasons only. It does not run or reproduce the failure, because target hardware is usually not available. It follows the same hard rules as `planning`: shared knowledge first, ask never assume, documents only through `docs-researcher`, no code, trade-offs before a choice, and a clean recap with an explicit yes before anything is saved. It ends when the report is written and its path reported; what runs next is decided by the developer or the command that called it.

**Violating the letter of these rules is violating the spirit of them.**

## When to Use

- Bug reports, crashes, kernel oops/panics, hangs, misbehaving peripherals (e.g. a camera sensor module like Sony IMX586 producing bad frames), or misconfiguration in embedded Linux code or configuration (kernel drivers, bootloader, device-tree/sensor settings, userspace daemons).
- "Plan how we fix this bug": the fix plan is this skill's report, not a separate plan.
- Re-entry: the solutions from an earlier `Plans/Debug_*.md` report were tested on the board and did not fix the bug.
- Not for: a new bring-up, subsystem or feature (use `planning`); learning a topic (use `learning`); saving session knowledge (use `summary`); running the todos of an approved report (use `executing-plans`); bugs in code Claude can directly execute/test (e.g. a hosted app with a runnable test suite), where normal debugging applies.

## Hard Rules

These hold in every stage, including when the developer is in a hurry.

1. **No code, no fix.** Write no patch, diff, code snippet, printk/debug line, repro program or script, and edit no source file. You may point at `file:line` and quote up to 2 *existing* lines that are wrong. A todo in the report says what to change in words. The only files this skill writes are the report (Stage 5) and `Docs/REQUIRED_DOCS.md`. If the developer asks for code or a patch, say that this skill stops at the agreed solution in words, and that the code is written from the report afterwards, not here.
2. **Ask, never assume.** If a fact the analysis depends on was not stated or supplied, ask, and wait for the answer. This covers requirements, hardware details, a register value, timing, an expected behavior, and a document. A guess from the code is a *suggested answer* inside the question, never a conclusion. "I'll assume X unless told otherwise" is still an assumption.
3. **Re-ask until answered.** Check every reply against the questions you asked. An unanswered question, an answer that doesn't settle it, or a supplied document that is the wrong part or revision or lacks the needed fact is asked again, saying what is still missing. Skip it only when the developer says they can't find it or have no information; then record it under *Open questions* (a document as `not found (developer)` in `Docs/REQUIRED_DOCS.md`).
4. **Documents through `docs-researcher` + the developer's own search file → `docs-verifier`.** Only the document workers (`docs-researcher`, `docs-verifier`) download a document. With a shell, run `embed-run.py research` for document facts (datasheet page, TRM section, errata, app note, upstream code read online): `docs-researcher` on its slice (local `Docs/*.md` and the vendor's pages to `--docs-slice`), then show the developer its `- Not found:` lines and wait for the name of their own search file; `embed-run.py verify --label <L> --manual <file>` (`--no-manual` when they need no extra search) runs `docs-verifier`; Firecrawl only when the developer asks (`research --firecrawl`); these two are the only ones that bring a `.pdf` or `.md` into `Docs/`. Without a shell, read online yourself; a document that can't be read online goes into `Docs/REQUIRED_DOCS.md` in the project folder, one row per document: Document, Revision, Why needed, Search terms, Status (`needed`, then `supplied: Docs/<file>` or `not found (developer)`); then stop and wait for the developer to supply it. Every document fact carries its URL or `Docs/<file>.md:line`.
5. **One point per message, in the template.** Each point and each solution uses the fixed template below, in short plain words. Then wait for the developer before moving on.
6. **Stay on the reported symptom.** Suspicious code that does not explain the reported symptom goes on the *also noticed* list. It gets no explanation until every reported point has been covered and the developer asks for the list.
7. **Options before a choice.** Every solution lists its options with pros and cons. Close options are the developer's choice. Claude picks only when one option clearly wins (Stage 4).
8. **Only session facts in the report.** The recap and the todos hold what was said, supplied or cited in this session. A missing fact is asked, never filled in.
9. **Host access** (`AGENTS.md` rule 9). Read, write, list or search only inside `~/Claude`, the folder the session started in, `~/.agents` and `/tmp`; a file elsewhere (`~/.claude`, `/opt`, `~/nvidia`, system files) is asked for by its full path. Every `ssh`, `scp`, `sftp`, `rsync` or git over SSH to the board or any other machine needs the developer's explicit yes for that command; a board fact is asked of the developer, who runs the command.

| Rationalization | Reality |
|---|---|
| "The developer said skip the notes, just read the driver" | Step 0 is one read and one line. A knowledge entry may already hold the cause or a rejected fix. Do it, then go fast. |
| "A one-line diff is clearer than words" | Say what to change and where in words. The code is written from the report afterwards, not here. |
| "The developer asked for the patch / is in a hurry" | Give the cause and the solution in words, one at a time. Hurry is when a wrong guess costs most. |
| "It's only a debug print / test script, not a fix" | Still code. Describe what to check and what result to look for. |
| "Raising the timeout to N is a safe guess" | N is invented. Read the value online with its URL, or list the document in `Docs/REQUIRED_DOCS.md` and wait. |
| "The PDF is right there, I'll just download it" | Only the document workers bring a document in. Without them, read online or add a `needed` row to `Docs/REQUIRED_DOCS.md`. |
| "I can work out the rate/clock myself" | A number nobody supplied or cited is an assumption. Ask, read it online with its URL, or list the document. |
| "Listing every bug at once saves time" | The developer can't check five points at once. One point, then wait. |
| "Those cleanup bugs are real, I should mention them" | Put them on the *also noticed* list and offer it at the end. |
| "They didn't answer that one, I'll work without it" | Ask again until they answer or say they can't find it. Only then note the gap and go on. |
| "Both options work, I'll take the simpler one" | Close options are the developer's call. Show both with pros and cons and ask. |
| "There's only one sensible fix, no need to list options" | Write the option down with its pros and cons, and say in one line why the others lose. That line is what the developer can overrule. |
| "I'll fill in the log line so the report reads complete" | The report holds session facts only. Ask for what's missing. |
| "Planning will turn the report into todos" | The report carries the todos itself. Planning is for new work only. |
| "Three fixes failed, a fourth in the same place will do it" | Three failed fixes point at a wrong assumption. Name the assumption they share and ask the developer about it first (Stage 1, re-entry). |
| "systematic-debugging says reproduce and test a fix" | Not here. Its reading parts are built into Stages 2 and 3; its fix loop breaks Hard Rule 1. Do not invoke it. |
| "Report written, I'll tell them which skill runs it" | The skill ends at the path. The developer or the command decides the next step. |

Red flags: stop and rewrite the message if it contains any of these:
- a ```` ``` ```` block with new code
- `diff`/`+`/`-` lines
- "assuming…", "probably around…", "roughly N"
- a value you chose yourself
- more than one point
- an unrelated bug before the *also noticed* stage
- a solution with no options, or with a choice and no reason
- a report outside `Plans/`, without `## Todo`, or pointing to `planning`
- a next skill or next step named after the report is written

This skill runs no `writing` pass and starts no other step (developer's choice, 2026-11-25); when a command called it, the command does both.

## Helpers this skill uses

| Need | With a shell (`scripts/embed-run.py`) | Without a shell |
|---|---|---|
| Facts from the code: the path behind the symptom, recent changes, a working example | `embed-run.py explore --label <L> --question <Q>` (one call per independent question) | Read, grep and run read-only `git log`/`git diff` yourself |
| Facts from documents | `embed-run.py research --label <L> --question <Q> --docs-slice <A>`, then `embed-run.py verify --label <L> --manual <the developer's file>` or `--no-manual` (Hard Rule 4; only the document workers bring files into `Docs/`) | Read online yourself (Hard Rule 4) |

Each call prints a `RESULT` line with its report path; read that research report. Worker reports are compact facts with `file:line` or a URL from isolated contexts, never causes or decisions: you weigh them into points, and the developer confirms. Agents never edit, and neither do you.

## Step 0 — Load Shared Knowledge (mandatory, do this first)

Before anything else, read `~/.agents/Knowledge/INDEX.md` (one line per topic, maintained by `summary`).

- Open every topic file in `~/.agents/Knowledge/` whose entry matches the bug (part number, subsystem, board, driver) and apply what it records: constraints, prior decisions and rejected options, key documents, corrections, open questions.
- Tell the developer in one line which knowledge files you loaded, or that none matched; they can point you to one you missed.
- If an entry conflicts with what the developer says now, the developer's statement wins; flag the conflict so the developer can correct the knowledge file.
- If `INDEX.md` doesn't exist or nothing matches, say so and continue.

## Stage 1 — Collect Data (ask before pointing at anything)

**Re-entry after failed solutions.** If the developer says the solutions from an earlier `Plans/Debug_<bug-slug>_<date>.md` did not fix the bug on the board, read that report (and every earlier one for the same bug), including its `## Board results`. Show every point and solution already tried, each with its board result. Then run the info gate below again: ask about the symptom now, new logs or error output, what changed, and any document that could settle it. New points must differ from the tried ones; a tried point comes back only with new evidence.

**Three or more failed solutions: question the approach first.** When three or more solutions have failed on the board (over all rounds), do not look for a next fix in the same area. Say which assumption the tried fixes share (for example "all three assumed a power-up timing problem"), and when each fix moved the symptom elsewhere, say so: that points at a wrong model of the problem, not at a missing fourth fix. Ask the developer whether that shared assumption still holds and what a working setup does differently, before any new point. Give no fourth fix in the same area until they answer.

1. **Run the info gate** against the developer's report.
   - **Context**: what the system/component is supposed to do
   - **Code/file references**: relevant files, functions, or subsystem
   - **Exact error output**: verbatim (oops/panic trace, log lines, error codes), not paraphrased
   - **Symptoms**: *known* (observed) kept apart from *suspected* (guessed)
   - **What's been tried**: causes or fixes already ruled out
   - **Verification**: how a point can be checked (a log line, a register read, a test)
   - **Focus**: anything the developer wants looked at or left out
2. **Ask for everything missing in one message**: facts, files, documents. Before sending, you may open the files the developer named to offer a suggested answer inside a question; the full read is Stage 2, and no point is shown before Stage 3. You may also suggest answers from the knowledge files. Then re-ask until answered (Hard Rule 3).

## Stage 2 — Understand the Source

1. **Scan the code.** Get the overall structure first, then the code path behind the symptom: error string, function, probe path, IRQ/register, device-tree node/property, sensor mode/register table.
2. **Trace backwards.** Start at the error line and follow the bad value back through its callers to where it is first set or read (DT parse, probe, mode table, register write). The cause is where it first goes wrong, not where it is reported.
3. **Recent changes.** Read the history of the files on that path (`git log`, `git diff` between the last good and the first bad version, the kernel or BSP update, the board-revision diff).
4. **Working example.** Find something close that works (the other board revision, another sensor on the same port, the upstream driver read online, NVIDIA's reference DT) and list every difference from the broken one, small ones included.
5. **Mental-model check.** Ask what the code is *supposed* to do at the failure point. The gap between that and what it does is often the bug.
6. **Any new gap** the code shows (a value, a wiring fact, a document) is asked before Stage 3, in one message, with re-asking as in Hard Rule 3.

With a shell, items 1 to 4 go to `embed-run.py explore` (one call per independent question) and the document side of item 4 to `embed-run.py research`. You read their compact reports and do item 5 yourself.

## Stage 3 — Identify the Problem (point by point)

1. List the candidate points that explain the **reported** symptom, most likely first. Each point is one hypothesis ("X is the cause because Y") with the one check that confirms or rejects it. Anything that doesn't explain it goes on the *also noticed* list (Hard Rule 6).
2. Present **one point per message** in this template, then wait:

   ```
   Point N of M — <short name>
   - Where: `path/file.c:123` in `function()`
   - What goes wrong: 1–3 short sentences in everyday words. Use a technical
     term only when needed, and explain it in a few words.
   - Why this gives your symptom: tie it to the exact error/log the developer gave.
   - How sure: confirmed / likely / possible, and what that rests on.
   - How to check: one thing the developer can run or look at, and which
     result means yes or no (see references/techniques.md).
   ```

   Then ask: *"Does this match what you see? Shall I go to the next point?"*

3. The developer agrees, rejects or asks for a check. Record the outcome (confirmed / rejected and why / open) and only then present the next point.
4. **Documentation stop.** If a point can't be settled from the code alone, look for the document (Hard Rule 4). This happens with configuration (register settings, DT properties, init/mode-switch sequences, timing) and with vendor BSP/downstream code (NVIDIA L4T, TI Processor SDK, NXP BSP). Quote the fact with its URL in the point. If it can only be downloaded, add its row to `Docs/REQUIRED_DOCS.md` (exact title, or search terms if unsure) and tell the developer. Mark the point *open* and do not guess register values or timing from memory. Resume when the developer supplies the document in `Docs/`.
5. **When every point is covered**, give one line per point with its outcome. Then ask whether to go through the *also noticed* list. If yes, use the same loop and template.
6. **Nothing found?** Ask specific narrowing questions tied to what you've already ruled out, not a repeat of Stage 1. For example:
   - "Does this reproduce with `<subsystem/config>` disabled?"
   - "What's the value of `<variable/register>` at the point of failure?"
   - "All boards/revisions, or just one?"

Example. The developer reported `chip id mismatch: got 0x0000` at probe, on the new board revision only.

Bad (jargon, a fix, and several points in one message):
> `reset-gpios` is `GPIO_ACTIVE_HIGH` but `gpiod_set_value(reset, 0)` deasserts logically, so the line stays physically asserted and the I2C read returns 0; change the DT flag to `GPIO_ACTIVE_LOW`. Also `of_node_put` is missing and the regulator delay is short.

Good:
> **Point 1 of 2 — the camera is kept in reset**
> - Where: `board-revb.dts:212`, the `reset-gpios` line of the camera node
> - What goes wrong: the board file says the reset pin is "on when high". The new board wires it the other way round. So when the driver lets go of reset, the pin actually ends up holding the camera in reset.
> - Why this gives your symptom: a camera held in reset doesn't answer, so the ID read comes back as all zeros, which is the `0x0000` in your log.
> - How sure: likely. It rests on the board-rev diff; the schematic isn't checked yet.
> - How to check: measure the reset pin while the driver probes. If it stays low the whole time, this is it.

## Stage 4 — Recommend Solutions (in words, one per message)

Once every point has an outcome, recommend a solution for each confirmed point. If one change fixes several points, give one solution for that group. Use this template, one solution per message, then wait:

```
Solution for Point N (or Points N, M) — <short name>
- Options:
  (a) <what to change and where, in plain words> — pros: … ; cons: …
  (b) <…> — pros: … ; cons: …
- Chosen: <(a) — your choice, please pick> or <(a) — Claude's pick: one-line reason it clearly wins; say if you want another>
- Why it fixes it: link back to the point
- Watch out for: side effects or risks
- How to verify: what the developer should see on the board afterwards
```

When the bad value passes several layers (DT parse, probe, runtime), an option may add a check at each layer, so the same bug can't come back by another path. It is an option with its cost, never added on your own.

**Who chooses:**
- **Close options** (each wins on something the developer has to weigh, such as effort against flexibility): write `your choice, please pick` and wait for the developer's pick.
- **One option clearly wins** (the others break something that works, contradict a confirmed fact or a cited document, or add cost with no gain): pick it and give the one-line reason. The developer can overrule it now or at the Stage 5 gate.
- **Only one way exists:** list it as (a) and say in one line why there is no other.

The developer discusses each solution. Update it until they agree. Values that need a document follow Hard Rule 4. Hard Rule 1 still holds: no code or patch, even when the developer asks.

## Stage 5 — Report (the fix plan)

1. **Show the report cleanly**, with nothing new added, in this structure:
   - `## Summary`: the bug and what the fix changes, in a few lines
   - `## Recap`: **Symptom** as reported; **Knowledge loaded**; **Facts and documents provided** (URLs or `Docs/` paths); **Points**, in the template, each with its outcome; **Agreed solutions**, in the template, with the chosen option; **Also noticed**; **Tried solutions and results** (carried over on re-entry; "none yet" on a first run)
   - `## Todo`: one numbered todo per agreed solution, `- [ ] N. <what to change, in which files/DT nodes/registers, and why, in words>`. Each carries enough concrete detail (file, function, value with its source) to code it without asking, and ends with its check: `developer builds and runs on the board: <expected result from the solution>`.
   - `## Board results`: empty; filled when the developer reports the board checks.
   - `## Open questions`
2. **Propose the path** `Plans/Debug_<bug-slug>_<YYYY-MM-DD>.md` in the project the bug is in (create `Plans/` if missing). On re-entry, use a new file with today's date; the old report stays. If a report with that name exists already (a second round on the same day), add `-2`, `-3` after the date (`Debug_<bug-slug>_<YYYY-MM-DD>-2.md`); the slug stays the same. Ask once: *"Do you agree with this report and its name?"*
3. **Write it only on an explicit yes.** A correction or a "no" means fix it, show it again and ask again. Silence or "whatever" is not a yes.
4. **Stop.** Tell the developer the path in one line. **The skill ends here.** Name no next skill, propose no next step, start nothing, write no fix.

## Common Mistakes

- Skipping Step 0 because the developer is in a hurry or said to skip notes, or re-proposing a fix a knowledge file records as rejected.
- Pointing at a cause before the Stage 1 and Stage 2 questions are answered.
- Dropping an unanswered question, or accepting a wrong or incomplete document, instead of asking again until the developer answers or says they can't find it.
- Assuming, or stating an assumption as a caveat, instead of asking.
- Writing any code: a patch, a diff, a debug print, a test script, or a changed value. Also editing a source file. This holds even when the developer is in a hurry or asks for it.
- Inventing a number (timeout, clock, rate) instead of naming the document it comes from.
- Downloading a document yourself, using a document fact without its URL or `Docs/` line, or (without agents) listing a document in `Docs/REQUIRED_DOCS.md` before trying to read it online.
- Reading the code yourself when a shell is there instead of `embed-run.py explore`, dispatching research agents with the Agent tool, or stopping because there is no shell instead of doing it inline.
- Skipping the backward trace, the recent-changes read or the working-example comparison in Stage 2.
- A point with more than one hypothesis, or without the check that settles it.
- On re-entry after three or more failed solutions: offering a next fix in the same area before naming the shared assumption and asking about it; or invoking `superpowers:systematic-debugging`.
- Putting more than one point or solution in a message, or moving on before the developer has answered.
- Leaving out a template field, or explaining in jargon without plain words.
- Mixing suspicious code that doesn't explain the reported symptom into the points instead of the *also noticed* list.
- Giving solutions before every point has an outcome.
- A solution without options and their pros and cons; picking between close options for the developer; or picking a clear winner without the one-line reason.
- Filling the report with a fact, log line or value that wasn't given, supplied or cited in the session.
- Writing the report without `## Todo` (one per agreed solution, each ending in a board check) or without the empty `## Board results`.
- Writing the report without an explicit yes, under another name, or outside the project's `Plans/`.
- Sending the report to `planning`, or after writing it, naming or starting the next skill or step, or running a `writing` pass yourself.
- Asking generic follow-ups ("more info?") instead of specific narrowing questions.
- On re-entry: skipping the tried-solutions list from the old report's `## Board results`, overwriting the old report, or bringing back a tried point without new evidence.
- Trying to run or reproduce the bug yourself, instead of giving the developer a check to run.
- Opening a path outside `~/Claude`, the start folder, `~/.agents` and `/tmp` without asking for it by name, or running `ssh`, `scp`, `rsync` or git over SSH without the developer's yes for that command.

---

The backward trace, recent changes, working-example comparison, one hypothesis per point, the three-failed-fixes rule and the layered-check option are adapted from `systematic-debugging` in obra/superpowers (MIT License), as reading and asking only.
