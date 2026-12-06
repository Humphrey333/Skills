---
name: jetson-driver
description: "Add or change a Jetson device-tree overlay (.dtbo) or out-of-tree driver (.ko) for a device on a carrier: jetson-drivers up to the info sheet, planning from the sheet, jetson-drivers source files and host build, the developer's board steps, then summary. A yes between steps. Manual workflow trigger only."
argument-hint: "<device and carrier> | <Plans/BSP_*.md or Plans/Plan_*.md to resume>"
disable-model-invocation: true
---

# /embed:jetson-driver

Read `../../orchestration/shared.md` first, for the Runtime adapter, gates and the writing pass. This chain has no loop, no branch from `dev` and no pull request: `jetson-drivers` commits through its own preview gate into `Source/bsp_sources`.

Request: $ARGUMENTS

**Route first.** This workflow is for a new or changed overlay or out-of-tree driver for a camera, bus device or USB port on a Jetson carrier. Pinmux, BCT, ODMDATA, clocks, fan and nvpmodel go to the matching `jetson-customize-*` skill; a bug in existing code is `/embed:fix` (`fix`). Say which and stop. An info sheet without an approved plan → step 2; an approved plan with its sheet → step 3.

## Steps

1. **Info sheet.** Run `jetson-drivers` (`embed:jetson-drivers` or `../jetson-drivers/SKILL.md`), Entry A (stages 0 to 5). It runs on its own and stops only for its Hard Rule 7 reasons. Writing pass on the sheet's prose before stage 5 writes it (values, tables, commands and sources pass through). The step ends at `Plans/BSP_<topic>_<date>.md`.
   Gate: *"Info sheet at <path>. Write the plan from it with `planning`?"*
2. **Plan.** Run `planning` (`embed:planning` or `../planning/SKILL.md`) and tell it:
   - skip Step 0 (stage 0 already loaded the knowledge);
   - the info sheet is the Stage 1 research: its sourced fields count as researched; brainstorming and the questions cover only what the sheet leaves open or lists in Open questions;
   - one todo per row of the sheet's "Files to create or change" table, except the stage 8 build row;
   - save as `Plans/Plan_<topic>_<date>.md` with the sheet's `<topic>`.
   Writing pass on the plan draft before its approval question. The step ends at the saved plan.
   Gate: *"Plan saved at <path>. Write the source files and build the `.dtbo` and `.ko`?"*
3. **Source and build.** Run `jetson-drivers` (`embed:jetson-drivers` or `../jetson-drivers/SKILL.md`), Entry B (stage 1 check, then stages 7 and 8). Its commit preview gate applies. Writing pass on the hand-off (paths, commands and expected results pass through). The step ends at the hand-off.
4. **Board steps.** The developer installs the files and runs the sheet's board checks; you run nothing on the board. Wait for their report, then record each check under `## Board results` in the plan: expected, seen, passed or not. A failed check: do not look for its cause; say in one line that `/embed:fix` (`fix`) handles it.
   Gate: *"Capture this session's knowledge with `summary`?"*
5. **Summary** (optional). Run `summary` (`embed:summary` or `../summary/SKILL.md`). Writing pass on its proposal; its own yes before it writes. Then one line: the chain is done.
