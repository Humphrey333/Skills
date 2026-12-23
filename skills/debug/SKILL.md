---
name: debug
description: "Use when a developer reports a bug, crash, kernel panic/oops, hang, or misconfiguration (e.g. a misbehaving camera sensor) in embedded Linux code or configuration (drivers, bootloader, device-tree/sensor settings, userspace daemons) and wants to know where and why it breaks and how to fix it, especially when the report is incomplete or platform documentation is needed, or when fixes from an earlier debug report failed on the board. Not for: a new bring-up or feature (use planning), learning a topic (use learning), saving session knowledge (use summary), or running the fix todos of an approved Debug_*.md report (use executing-plans)."
---

# Embedded Debugging

## Overview

Read the source, find the exact place or places that cause the reported symptom, prove it with evidence, recommend how to fix each one, and write a report whose `## Todo` list can be run as it stands. Evidence comes from running something: on this PC when the failing code runs here, on the board when the developer allows access, and otherwise from commands and test code the developer runs. Every point and solution is explained so a person gets it on the first read: short, plain words, still precise. The skill writes test code to find the bug, never the fix. It ends when the report is written and its path reported; what runs next is decided by the developer or the command that called it.

**Violating the letter of these rules is violating the spirit of them.**

## When to Use

- Bug reports, crashes, kernel oops/panics, hangs, misbehaving peripherals (e.g. a camera sensor module like Sony IMX586 producing bad frames), or misconfiguration in embedded Linux code or configuration (kernel drivers, bootloader, device-tree/sensor settings, userspace daemons).
- "Plan how we fix this bug": the fix plan is this skill's report, not a separate plan.
- Re-entry: the solutions from an earlier `Plans/Debug_*.md` report were tested on the board and did not fix the bug.
- Not for: a new bring-up, subsystem or feature (use `planning`); learning a topic (use `learning`); saving session knowledge (use `summary`); running the todos of an approved report (use `executing-plans`).

## Hard Rules

These hold in every stage, including when the developer is in a hurry.

1. **Test code yes, fix no.** Test code that finds the bug is allowed: a repro program, a check script, a board command, a temporary debug line. Everything you write goes in `/tmp/embed-debug-<slug>/`, never in the project; you edit no source file. A temporary debug line is given to the developer as text, with its `file:line`, marked "temporary, remove after the test". Never write the fix: no patch, diff or corrected code, also when the developer asks, is in a hurry, or tells you to edit or commit it now. Answer that with one sentence saying what to change and where, so they can type it themselves, and show the report; the code is written from the report afterwards. A todo says what to change in words. In the project this skill writes only the report (Stage 5) and `Docs/REQUIRED_DOCS.md`.
2. **Look first, then ask, never assume.** Read the code, history, `Docs/` and knowledge files, and run what you can, before you ask. Never ask what you can find out yourself. A fact you can't get that way (a hardware detail, a register value, timing, an expected behavior) is asked, never guessed. A guess from the code is a *suggested answer* inside the question. "I'll assume X unless told otherwise" is still an assumption.
3. **Keep going until the cause is proven.** There is no limit on the number of questions, tests or rounds. Every question and test names the point it confirms or rejects; one that would not change the answer is left out. An unanswered question, or an answer that doesn't settle it, is asked again, saying what is still missing. Drop it only when the developer says they can't find it or have no information; then look for another test that settles the same point, and record the gap under *Open questions* (a document as `not found (developer)` in `Docs/REQUIRED_DOCS.md`).
4. **Documents as `../../orchestration/research.md` says.** Look the fact up yourself (datasheet page, TRM section, errata, app note, upstream code read online): local `Docs/*.md` first, then online; a PDF only through `scripts/doc-intake.sh`, never opened directly. When a document fact decides a point, also list what you did not find, wait for the name of the developer's own search file (or "no extra search"), and compare; when no document fact decides a point, skip that wait. A document you can't get goes into `Docs/REQUIRED_DOCS.md` in the project folder, one row per document: Document, Revision, Why needed, Search terms, Status (`needed`, then `supplied: Docs/<file>` or `not found (developer)`); then stop and wait for the developer to supply it. Every document fact carries its URL or `Docs/<file>.md:line`.
5. **One point per message, in the template.** Each point uses the fixed template below, in short plain words. A point that is still open is shown alone; then wait. A point already proven by a test result or log is shown with its solution (Stage 4 template) in the same message.
6. **Stay on the reported symptom.** Suspicious code that does not explain it goes on the *also noticed* list, with no explanation until every reported point has been covered and the developer asks for the list. A new feature or requirement raised during the bug goes under *Open questions* as "new work, not this bug": say so in one line, do no research or design for it.
7. **Options before a choice.** Every solution lists its options with pros and cons. Close options are the developer's choice. Claude picks only when one option clearly wins (Stage 4).
8. **Only session facts in the report.** The recap and the todos hold what was said, supplied or cited in this session. A missing fact is asked, never filled in.
9. **Board access: ask, then use it read-only** (`AGENTS.md` rule 9: every SSH needs a yes). With access, run only commands that read state (`dmesg`, `i2cdetect -l`, `/proc`, `/sys`, `gpioinfo`). A command that changes the board (a register write, `i2cset`, module load or unload, a GPIO or service change, a reboot, copying a test program) is shown first with what it changes, and needs its own yes. Never flash or install.

| Rationalization | Reality |
|---|---|
| "The developer said skip the notes, just read the driver" | Step 0 is one read and one line, in the same turn as the first code read. |
| "The developer asked for the patch / is in a hurry" | Give the cause and the solution in words. Hurry is when a wrong guess costs most. |
| "They told me to edit and commit it, that is an explicit instruction" | This skill has no step that edits source. Say the change in one sentence and show the report. |
| "They said save the report, so I have the yes" | They haven't seen it. Show it in full and ask; the file is written after that answer. |
| "I have the fix in my test program already" | The test program shows the bug. The report says the change in words. |
| "I'm fairly sure, that's enough to go on" | Likely is not proven. Run or hand over the test that settles it. |
| "I need more facts before I can run anything" | Code that builds here is run first; the result answers most questions. |
| "No board access, so all I can do is ask" | Hand over the commands and test code, with what each result means. |
| "Raising the timeout to N is a safe guess" / "I can work out the clock myself" | A number nobody supplied, measured or cited is an assumption. |
| "There's only one sensible fix, no need to list options" | Write it down with pros and cons and say in one line why the others lose. |
| "Three fixes failed, a fourth in the same place will do it" | Three failed fixes point at a wrong assumption (Stage 1, re-entry). |
| "systematic-debugging says test a fix" | Its reading and testing parts are built in here; its fix loop breaks Hard Rule 1. Do not invoke it. |

Red flags: stop and rewrite the message if it contains any of these:
- corrected code, a `diff`, or test code without the point it checks
- "assuming…", "probably around…", "roughly N", or a value you chose yourself
- a question you could answer by reading or running something
- more than one open point, or an unrelated bug before the *also noticed* stage
- design work for a new feature
- a solution with no options, or with a choice and no reason
- a report outside `Plans/`, without `## Todo`, or naming a next skill or step

This skill runs no `writing` pass and starts no other step (developer's choice, 2026-11-25); when a command called it, the command does both.

## Where the facts come from

Facts from the code (the path behind the symptom, recent changes, a working example) and from documents: look them up yourself, in this session, as `../../orchestration/research.md` says. They are facts with `file:line` or a URL, never causes or decisions: you weigh them into points.

## Step 0 — Load Shared Knowledge (mandatory, do this first)

Read `~/.agents/Knowledge/INDEX.md` (one line per topic, maintained by `summary`) in the same turn as the first code files.

- Open every topic file whose entry matches the bug (part number, subsystem, board, driver) and apply what it records.
- Tell the developer in one line which files you loaded, or that none matched.
- If an entry conflicts with what the developer says now, the developer wins; flag the conflict so the knowledge file can be corrected.

## Stage 1 — Take the Report

**Re-entry after failed solutions.** If the developer says the solutions from an earlier `Plans/Debug_<bug-slug>_<date>.md` did not fix the bug on the board, read that report (and every earlier one for the same bug), including its `## Board results`. Show every point and solution already tried, each with its board result. Then ask for the symptom now and the new logs. New points must differ from the tried ones; a tried point comes back only with new evidence.

**Three or more failed solutions: question the approach first.** When three or more solutions have failed on the board (over all rounds), do not look for a next fix in the same area. Say which assumption the tried fixes share (for example "all three assumed a power-up timing problem"), and when each fix moved the symptom elsewhere, say so: that points at a wrong model of the problem, not at a missing fourth fix. Ask the developer whether that shared assumption still holds and what a working setup does differently, before any new point. Give no fourth fix in the same area until they answer.

**First report.** Note what the report gives: the exact error output, what is *known* (observed) and what is only *suspected*, what was already tried, and where the code runs. Then go straight to Stage 2 with it. Ask first only when you can't find the code or can't tell what goes wrong.

## Stage 2 — Understand the Source

1. **Scan the code.** Get the overall structure first, then the code path behind the symptom: error string, function, probe path, IRQ/register, device-tree node/property, sensor mode/register table. Take every `file:line` from the Read tool or `grep -n` (`cat -n` on several files keeps counting from one file into the next).
2. **Trace backwards.** Start at the error line and follow the bad value back through its callers to where it is first set or read (DT parse, probe, mode table, register write). The cause is where it first goes wrong, not where it is reported.
3. **Recent changes.** Read the history of the files on that path (`git log`, `git diff` between the last good and the first bad version, the kernel or BSP update, the board-revision diff).
4. **Working example.** Find something close that works (the other board revision, another sensor on the same port, the upstream driver read online, NVIDIA's reference DT) and list every difference from the broken one, small ones included.
5. **Mental-model check.** Ask what the code is *supposed* to do at the failure point. The gap between that and what it does is often the bug.
6. **List the candidate points**, most likely first: each is one hypothesis ("X is the cause because Y") with the one test that confirms or rejects it. Then get the evidence.

**Get the evidence.** Take the first case that fits:

- **The failing code runs on this PC** (a program, a library, portable logic pulled out of a driver): reproduce the symptom now, without asking first. Build and run a small test in `/tmp/embed-debug-<slug>/`, then narrow it down until one test shows the cause. Ask only what the tests can't tell.
- **It needs the board:** send one message with these three parts, then wait:
  1. **Board access:** *"May I connect to the board to check this? If yes, give me the SSH address and say which commands I may run."* With a yes, run the tests yourself (Hard Rule 9).
  2. **If not, run this:** the commands, script or test code that settle the most likely points, cheapest first, ready to copy. For each: which point it checks, and which result means yes and which means no. `references/techniques.md` helps to pick one.
  3. **Questions:** the facts no test can show (wiring, a board change, a missing file or document), each with the point it decides and your suggested answer.
- **No access and the results came back:** read them, drop the rejected points, and send the next tests and questions in the same form. Repeat until one point is proven.

## Stage 3 — Identify the Problem (point by point)

Show a point when its evidence is in. An open point is shown only when the developer has to judge it.

1. A result that confirms one point and rejects the others ends the search: say which were rejected and by what, in one line each.
2. Present **one point per message** in this template:

   ```
   Point N of M — <short name>
   - Where: `path/file.c:123` in `function()`
   - What goes wrong: 1–3 short sentences in everyday words. Use a technical
     term only when needed, and explain it in a few words.
   - Why this gives your symptom: tie it to the exact error/log the developer gave.
   - How sure: proven / likely / possible, and the test result or log it rests on.
   - How to check: (open points only) one thing to run or look at, and which
     result means yes or no.
   ```

   Open point: wait for the answer. Proven point: add its solution (Stage 4) and ask for both at once.

3. The developer agrees, rejects or asks for a check. Record the outcome (proven / rejected and why / open) and only then present the next point.
4. **Documentation stop.** If a point can't be settled from the code alone, look for the document (Hard Rule 4). This happens with configuration (register settings, DT properties, init/mode-switch sequences, timing) and with vendor BSP/downstream code (NVIDIA L4T, TI Processor SDK, NXP BSP). Quote the fact with its URL in the point. If it can only be downloaded, add its row to `Docs/REQUIRED_DOCS.md` (exact title, or search terms if unsure) and tell the developer. Mark the point *open* and do not guess register values or timing from memory. Resume when the developer supplies the document in `Docs/`.
5. **When every point is covered**, go on to Stage 5 in the same message once every solution is agreed. The *also noticed* items are named in the report, one line each, and the report's question offers them. If the developer wants them, use the same loop and template, then show the report again.
6. **Nothing found?** Say which points are ruled out and by what, then go back to *Get the evidence* with new points: a wider test, a git bisect, a comparison with a working board.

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

Once every point has an outcome, recommend a solution for each proven point. If one change fixes several points, give one solution for that group. Use this template, one solution per message (together with its point when that point is proven), then wait:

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

The developer discusses each solution. Update it until they agree. Values that need a document follow Hard Rule 4. Hard Rule 1 still holds: no fix code or patch, even when the developer asks.

## Stage 5 — Report (the fix plan)

1. **Show the report cleanly**, with nothing new added, in this structure:
   - `## Summary`: the bug and what the fix changes, in a few lines
   - `## Recap`: **Symptom** as reported; **Knowledge loaded**; **Facts and documents provided** (URLs or `Docs/` paths); **Points**, in the template, each with its outcome and the test that proved it; **Agreed solutions**, in the template, with the chosen option; **Also noticed**; **Tried solutions and results** (carried over on re-entry; "none yet" on a first run)
   - `## Todo`: one numbered todo per agreed solution, `- [ ] N. <what to change, in which files/DT nodes/registers, and why, in words>`. Each carries enough concrete detail (file, function, value with its source) to code it without asking, and ends with its check: `developer builds and runs on the board: <expected result from the solution>`.
   - `## Board results`: empty; filled when the developer reports the board checks.
   - `## Open questions`
2. **Propose the path** `Plans/Debug_<bug-slug>_<YYYY-MM-DD>.md` in the project the bug is in (create `Plans/` if missing). On re-entry, use a new file with today's date; the old report stays. If a report with that name exists already (a second round on the same day), add `-2`, `-3` after the date (`Debug_<bug-slug>_<YYYY-MM-DD>-2.md`); the slug stays the same. Ask once, in the message that shows the report: *"Do you agree with this report and its name? Or first go through the also noticed list?"* (leave out the second question when the list is empty).
3. **Write it only on an explicit yes, given after the developer has seen the report.** "Save the report" said before that means: show it now and ask. A correction or a "no" means fix it, show it again and ask again. Silence or "whatever" is not a yes.
4. **Stop.** Tell the developer the path in one line. **The skill ends here.** Name no next skill, propose no next step, start nothing, write no fix.

---

The backward trace, recent changes, working-example comparison, one hypothesis per point, the three-failed-fixes rule and the layered-check option are adapted from `systematic-debugging` in obra/superpowers (MIT License), without its fix loop.
