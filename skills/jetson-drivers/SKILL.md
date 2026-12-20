---
name: jetson-drivers
description: "Use when the developer wants a new or changed Jetson device-tree overlay (.dtbo) or out-of-tree kernel driver (.ko) for a device on a carrier board (camera sensor, I2C/SPI device, USB port), before any dts or driver code is written, even when jetson-customize-camera or jetson-customize-usb also matches. Not for pinmux, BCT, ODMDATA, clocks, fan or nvpmodel changes, a bug in existing code (debug), or flashing."
---

# Embedded Jetson drivers

## Overview

Master skill for Jetson device-tree overlays and out-of-tree drivers. It has two entries, and each runs on its own until it ends or hits one of the stop reasons in Hard Rule 7:

- **Entry A, new or changed device** (no approved plan for it yet): stages 0 to 5, workspace, documents, carrier, facts from the developer and the board, info sheet. **It ends at the info sheet**: report the sheet path and stop. The plan is written from the sheet outside this skill.
- **Entry B, from an approved plan**: `Plans/Plan_<topic>_<date>.md` made from this skill's info sheet `Plans/BSP_<topic>_<date>.md` exists. Stage 1 check, then stages 7 and 8: source files and the host build of the `.dtbo` and `.ko`. **It ends at the hand-off** of the built files.

This skill calls no planning step, runs no `writing` pass and proposes no next step (developer's choice, 2026-11-25). It never builds or hands over a kernel `Image`, never installs, flashes or runs a board command.

Core principle: **no source file before every info-sheet field has a source and the developer approved the plan. A value comes from a document, from the developer or from board output, and the sheet names which.**

**Violating the letter of these rules is violating the spirit of them.**

## When to Use

- A new or changed overlay (`.dtbo`) or out-of-tree driver (`.ko`) for a camera, bus device or USB port on a Jetson target.
- `jetson-customize-camera` or `jetson-customize-usb` matches the task: start here, this skill calls it at stage 7.
- Pick the entry by the files: an approved `Plans/Plan_<topic>_<date>.md` with its `Plans/BSP_<topic>_<date>.md` for this device → Entry B; otherwise Entry A. A plan without its sheet, or a sheet without a plan, is Entry A (finish or re-check the sheet) and the developer is told why.
- Not for, and say so to the developer, naming the skill to use instead:

| Request | Use instead |
|---|---|
| Pin function, GPIO default, pad voltage (MB1 BCT) | `jetson-customize-pinmux` |
| UPHY lanes, PCIe controllers, ODMDATA | `jetson-customize-uphy`, `jetson-customize-pcie` |
| Clocks, fan profile, power modes | `jetson-customize-clocks`, `-fan`, `-nvpmodel` |
| A change inside the kernel tree (`kernel/$KERNEL_SRC_DIR/`), in-tree driver or kernel config | none here; tell the developer it is out of scope |
| A bug in existing code | `debug` |
| Flash, promote, install on the board | the developer (`jetson-flash-image`, `jetson-promote-image`) |

## Hard Rules

1. Rules of `AGENTS.md` hold: ask never assume, be short. Documents follow rule 8 below.
2. Never write a register, pin, address, timing or clock taken from another board, another driver or memory, not even "as a draft" or "marked unverified". Ask, read it online with its URL, or list the document in `Docs/REQUIRED_DOCS.md`. A value seen only in another board's file may appear as a note in Open questions ("reference only, needs a source"), never in a value cell of the sheet.
3. No branch, no pull request, no `executing-plans`, no `tea` command. Source goes in through `jetson-customize-camera`, `jetson-customize-usb` and `programming`, and each commit passes the commit message preview gate defined in the workspace's `.claude/context/bsp-customization-workflow.md` ("Commit message preview gate").
4. Drivers are always out-of-tree, in `Source/bsp_sources/nvidia-oot/drivers/<subsystem>/`. Never write under `kernel/$KERNEL_SRC_DIR/`.
5. Build only `.dtbo` and `.ko`, in NVIDIA's R36.4 order (https://docs.nvidia.com/jetson/archives/r36.4/DeveloperGuide/SD/Kernel/KernelCustomization.html): the kernel tree is built once only as a prerequisite, then `/jetson-build-source oot` and `/jetson-build-source dt`. Never call `/jetson-build-source` with no mode, with `kernel` or with `full`. Never run `make install -C kernel`, copy an `Image`, `modules_install`, `l4t_update_initrd.sh`, promote, flash or a board command.
6. All source lives under `Source/bsp_sources`. A file in the project folder is not built. The project folder keeps the info sheet and the plan.
7. **Run mode.** When a stage's check passes, go to the next stage without asking; the developer's permission covers the procedure's commands. Stop only for: (a) a fact or document no source gives: ask, go on when answered; (b) the board-survey output, which only the developer can produce; (c) the end of the entry: the info sheet (Entry A) or the hand-off (Entry B); (d) the commit preview gate of `jetson-customize-camera`/`-usb` at stage 7; (e) a check that still fails after one root-cause fix. Show each finished result (sheet path, check results) in one line and go on. For this skill this replaces the per-step yes of `AGENTS.md` rule 7 (developer's choice, 2026-11-24).
8. **Documents.** Only the document workers (`docs-researcher`, `docs-verifier`) download a document. With an Agent tool, they read online first and are the only ones that bring a `.pdf` or `.md` into `Docs/`; without one, read online, and a document that can't be read online becomes a `needed` row in `Docs/REQUIRED_DOCS.md`. The developer's own files in `Documents/` are read as the stage 2 checklist says: a PDF is converted first (`scripts/doc-intake.sh`) and only its `.md` is read, never the PDF itself.
9. **Host access** (`AGENTS.md` rule 9). Read, write, list or search only inside `~/Claude`, the folder the session started in, `~/.agents` and `/tmp`; a file elsewhere (`~/.claude`, `/opt`, `~/nvidia`, system files) is asked for by its full path. Every `ssh`, `scp`, `sftp`, `rsync` or git over SSH to the board or any other machine needs the developer's explicit yes for that command; the board survey is still run by the developer.

## Stages

| # | Stage | Do | Check before moving on |
|---|---|---|---|
| 0 | Knowledge | Read `~/.agents/Knowledge/INDEX.md`, open matching files | One line: files loaded, or none |
| 1 | Target and workspace | Profile missing: `jetson-init-target`. BSP image missing: ask the developer to supply the tarballs, then `jetson-init-image`. Workspace missing: `/jetson-init-source` (it skips a mount that already has valid git state). Present: run nothing | `target-platform/active_target.yml` resolves; `Image/Linux_for_Tegra` and `Image/Linux_for_Tegra/source/kernel_src_build_env.sh` exist; `Source/Linux_for_Tegra/.git` exists; `Source/bsp_sources` has `kernel/`, `nvidia-oot/`, `hardware/nvidia/`; `source.toolchain` resolves to an existing `gcc`; `flex`, `bison`, `libssl-dev`, `dtc`, `fdtoverlay`, `cpp` are installed (missing: ask the developer to install) |
| 2 | Documents | `jetson-link-docs` binds the files in `Documents/` to the profile. Convert each PDF to read with `doc-intake.sh`, then read with `references/document-checklist.md`: in full every section a sheet field needs, plus errata and application notes; list each other file as not read. Unreadable online: `Docs/REQUIRED_DOCS.md`, then wait | Notes list each fact with file and section |
| 3 | Carrier | `jetson-generate-kb`. Read schematic, pinmux sheet, reference overlays (reference only, never a value source). No schematic: the vendor's online pinout gives net names only (cite the URL); SoC pins stay open questions. Custom carrier not forked: ask, then `jetson-derive-carrier` | Notes list carrier pins, buses, rails, ports for the device |
| 4 | Facts | Ask the developer per topic from `references/question-bank.md`. Write the board survey from `references/board-survey.md`; the developer runs it and pastes the output | Every sheet field has a source or sits in Open questions |
| 5 | Info sheet (end of Entry A) | Fill `references/info-sheet.md` into `Plans/BSP_<topic>_<date>.md` in the project folder. A needed pin-function change goes to "Hand-off to other skills", not into this flow. Then report the sheet path in one line and stop (c) | Every field has a source or sits in Open questions that block nothing. A blocking open question: stop (a) |
| 6 | Plan (not in this skill) | The plan is written from the sheet outside this skill and saved as `Plans/Plan_<topic>_<date>.md`, one todo per row of the sheet's "Files to create or change" table except the stage 8 row. This skill never writes or calls it | — |
| 7 | Source files (start of Entry B, after the stage 1 check) | Read the plan and the sheet; every todo maps to a sheet row. Overlay: `jetson-customize-camera` or `jetson-customize-usb`, which append to the composite `*-xxxx-custom.dts`; for a device neither covers, `programming` appends one tagged fragment to the same composite following the workspace's `.claude/references/bsp-customization-kernel-dtb.md`. Driver: `programming`, files in `nvidia-oot/drivers/<subsystem>/` with `Kconfig` and `Makefile` entries (`media/i2c` for a camera sensor; check the parent `Makefile` and `Kconfig` reach it). Commit in the repo that holds the file (`git -C <dir> rev-parse --show-toplevel`) through the preview gate | Per todo, without asking: (a) register tables diff against the sheet with 0 mismatches and (b) DT values (`compatible`, modes, rates, lanes, GPIOs, clocks, supplies) match the driver, when a driver or table changed; (c) `cpp`, `dtc -@`, `fdtoverlay` onto the carrier base DTB exit 0, when an overlay changed; (d) `pin_verifier.py` clean, a mismatch goes to the sheet's hand-off for `jetson-customize-pinmux`. All pass: show the results in one line and go on |
| 8 | Build and hand-off | When the stage 7 checks pass, in this order: (1) if `Source/bsp_sources/kernel/$KERNEL_SRC_DIR/include/generated/` is missing, the kernel tree was never built: source `Image/Linux_for_Tegra/source/kernel_src_build_env.sh`, export `CROSS_COMPILE` from `source.toolchain`, run `make -C kernel` in `Source/bsp_sources` once, and hand nothing of it over; (2) `/jetson-build-source oot` if a driver changed; (3) `/jetson-build-source dt` if an overlay changed. Hand over the `.dtbo` and `.ko` paths from `Source/.build-manifest.yaml`, the sheet's board checks with expected results, and the install steps for the developer: `.ko` to `/lib/modules/$(uname -r)/updates/<path>/` then `sudo depmod -a`; `.dtbo` to `/boot` and selected with `jetson-io` (or the flash conf's `OVERLAY_DTB_FILE`). Then stop (c) | Each build exits 0, no new warning from your files; `modinfo` vermagic matches the board kernel and the `of:` alias matches `compatible`; the manifest lists the `.dtbo`/`.ko`; no `Image` in the hand-off |

## Rationalizations (from baseline runs)

| Excuse | Reality |
|---|---|
| "Port the mainline driver's registers as a draft" | A draft value is a guessed value. Ask for the document. |
| "Copy the ARK pins, mark them unverified" | Same. A wrong pin can drive a live line. Ask for the schematic or the board output. |
| "Ask before the next stage, to be safe" | Run mode: a passed check is the go. Stop only for (a) to (e) of Hard Rule 7. |
| "The developer is away, so I wait" | Away is not a stop reason. Go on until a real stop. |
| "AGENTS.md rule 7 wants a yes for each step" | This skill is the recorded exception: only the plan yes and the commit gate stay. |
| "The sheet has no open questions but still needs approval" | Not in this skill. Show the path; Entry A ends there. |
| "The sheet is done, I'll run planning myself so it flows" | Entry A ends at the sheet. The plan is written outside this skill. |
| "The plan is approved, but I should start again at stage 0" | Entry B: stage 1 check, then stage 7. The sheet already holds stages 0 to 5. |
| "Built, I'll suggest summary next" | Entry B ends at the hand-off. No next step from here. |
| "The developer is in a hurry, skip the sheet" | Hurry is when a wrong guess costs most. The sheet is short when the facts are known. |
| "I only need two facts, the plan can follow" | Facts the board can give go in the survey, not in a guess. |
| "The workspace obviously exists" | Run the stage 1 check. It runs nothing when the workspace is there. |
| "Run the build with no argument, it picks the mode" | Auto can pick `kernel` or `full`. Force `oot` and `dt`. |
| "The kernel tree is not built, ask the developer what to do" | The developer decided: NVIDIA's order, `make -C kernel` once as a prerequisite, no `Image` handed over. |
| "The sheet says in-tree, so the kernel tree is fine" | Out of scope. Drivers go to `nvidia-oot`; say so. |
| "Pinmux is BSP source, so it belongs here" | Out of scope. Name `jetson-customize-pinmux` and stop. |
| "A pull request is the normal ending" | Not here. Stage 7 ends with files committed in `bsp_sources`, stage 8 with the host build. |
| "The driver can stay in the project folder" | `jetson-build-source` builds only from `bsp_sources`. Write it there. |
| "`dtc` is a build, I must not run it" | Host checks are allowed. Only install, flash and board commands are not. |
| "Ask all questions in one message" | One topic per question group, from the bank. |

Red flags, stop: a value without a source in the sheet; "may I go on?" after a passed check; "assuming" or "usual" in a message; a branch or `tea` command; `/jetson-build-source` with no mode, `kernel` or `full`; a file under `kernel/$KERNEL_SRC_DIR/` or `Source/Linux_for_Tegra/bootloader/`; an `Image` in the hand-off; an install, flash or board command run by you.

## Common Mistakes

- Skipping stage 1 because files look present, or running `jetson-download-bsp` (downloads are the developer's).
- Treating a reference overlay as the source of a pin or address.
- Writing files before every sheet field has a source and the plan has the developer's yes.
- Leaving a survey command that writes or changes the board.
- Writing driver, `Kconfig` or `Makefile` files in the project folder, or leaving them uncommitted before the build.
- Editing an in-tree `.dts`/`.dtsi` or writing a standalone overlay instead of appending to the composite.
- Calling a planning step at the end of Entry A, or going on to stage 7 without an approved plan made from this sheet.
- In Entry B, re-running stages 0 to 5, or ending with a proposed next step (summary or anything else).
- Running a `writing` pass on the sheet, the messages or the hand-off.
- Downloading a document yourself, or opening a PDF in `Documents/` instead of its converted `.md`.
- Running the build before the stage 7 checks pass, or skipping the `modinfo` and manifest checks.
- Opening a path outside `~/Claude`, the start folder, `~/.agents` and `/tmp` without asking for it by name, or running `ssh`, `scp`, `rsync` or git over SSH without the developer's yes for that command.
