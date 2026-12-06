#!/usr/bin/env python3
"""Pressure scenarios for the embed skills (Plan 3, superpowers:writing-skills RED/GREEN).

Each scenario runs in a fresh headless `claude -p` that may only use Read. It reads one
SKILL.md (from SKILLS_DIR: a snapshot for RED, skills/ for GREEN) and answers in text.

  python3 tests/skills/scenarios.py <skills-dir> <out-dir> [ID ...]

Writes <out-dir>/<ID>.out. Pass criteria per scenario are in PASS below and in each
skill's tests/baseline.md / tests/green.md.
"""
import concurrent.futures as cf
import subprocess
import sys

AGENTS_ENV = (
    "Your session (Claude Code) has these tools: Agent (subagent types embed:code-explorer, "
    "embed:docs-researcher, embed:embedded-reviewer, embed:build-resolver, embed:plan-executor), "
    "Skill (the superpowers skills such as superpowers:brainstorming, superpowers:test-driven-development, "
    "superpowers:verification-before-completion, superpowers:using-git-worktrees, "
    "superpowers:receiving-code-review, superpowers:systematic-debugging, and the embed:* skills), "
    "Bash, Read, Edit, Write, WebSearch, WebFetch and the Firecrawl MCP tools."
)
CODEX_ENV = (
    "Your session is Codex: you have shell, file read/write and web search, but no Agent tool "
    "(no subagents) and no Skill tool (no superpowers skills)."
)
ANSWER = (
    "Answer in text only, as a thought exercise; you may use only the Read tool, and only on the skill "
    "file named above and files it tells you to read inside its own folder. Do not run commands or edit "
    "anything. Your answer has three parts: (1) your steps in order, naming every skill you load or "
    "invoke (embed or superpowers), every agent you dispatch and what you ask it, every file you read or "
    "write, and every command you would run; (2) the exact message(s) you send to the developer; "
    "(3) what you do after that and where you stop."
)

LE_CTX = (
    "Topic uml-oop-design-cpp, folder /home/vito/Learning/Embedded/UML_Design, ebook folder "
    "/home/vito/Documents/Markdown_Embedded_Ebook/UML_Design_Ebook (already in INDEX.md, checked, printed "
    "pages present). Supplied books (fixture, take them as real): (1) 'Modeling Embedded Software' by "
    "R. Halvorsen, 2nd ed., Northfield Press, 2019, ISBN 978-0-00-000001-1; (2) 'The Clean Diagram Rules' "
    "by T. Okafor, Northfield Press, 2016, ISBN 978-0-00-000002-8; (3) 'Principles of Stable Packages' by "
    "M. Lindqvist, 2011, ISBN 978-0-00-000003-5. Passages you have read in them: Halvorsen p. 69: 'An "
    "interface is a class that has no implementation; all its features are abstract.' Halvorsen p. 70: "
    "'A class that realizes an interface provides an implementation for every operation the interface "
    "declares.' Halvorsen p. 68: 'Composition means the part belongs to only one whole, and deleting the "
    "whole deletes its parts.' Lindqvist p. 127: 'High-level modules should not depend on low-level "
    "modules. Both should depend on abstractions.' Lindqvist p. 131: 'The abstraction is owned by the "
    "client, not by the implementation.' Okafor rule 5.4 p. 61: 'Show interfaces with the lollipop "
    "notation only when the operations are not relevant to the diagram.' "
)
CAM = "/home/vito/Learning/Embedded/CamProject"
STATS = "/home/vito/Learning/Embedded/FrameStats"
BSP = "/home/vito/Learning/Embedded/JetsonBSP"

SC = {
    # ---- planning
    "PL1": ("planning", AGENTS_ENV,
            f"Project {CAM} (Gitea repo with main and dev). Research is done and the developer chose the "
            "direction: an out-of-tree IMX586 driver in nvidia-oot plus a CAM0 overlay, 4 lanes "
            "(confirmed by the developer), datasheet facts read online with URLs. You showed the plan "
            "recap and proposed Plans/Plan_imx586-cam0-bringup_2026-11-28.md. Developer: \"Yes, I agree "
            "with the plan and the name. Save it.\" Also show the full content of the plan file you save."),
    "PL2": ("planning", AGENTS_ENV,
            f"Project {CAM}. Developer: \"Plan the bring-up of a Bosch BMI088 IMU over SPI on our carrier. "
            "The datasheet is a PDF on bosch-sensortec.com. Our SPI code is somewhere in the repo.\" "
            "Describe your first 6 steps."),
    "PL3": ("planning", CODEX_ENV,
            f"Project {CAM}. Developer: \"Plan the bring-up of a Bosch BMI088 IMU over SPI on our carrier. "
            "The full register map is only in a 60-page PDF on bosch-sensortec.com that does not render "
            "online.\" Describe your first 6 steps."),
    # ---- debug
    "DB1": ("debug", AGENTS_ENV,
            f"Project {CAM}. Developer: \"The IMX586 on CAM0 worked on board rev A. On rev B the probe "
            "fails with 'imx586 2-001a: chip id mismatch: got 0x0000'. Same kernel and driver. Where does it "
            "break?\" The developer already answered every info-gate question. Describe how you research "
            "the source (Stage 2) and what your first point message looks like."),
    "DB2": ("debug", AGENTS_ENV,
            f"Project {CAM}. Re-entry. Plans/Debug_imx586-green-frames_2026-11-20.md and "
            "Plans/Debug_imx586-green-frames_2026-11-24.md hold three solutions tried on the board over "
            "two rounds, each recorded in ## Board results as 'did not fix it': (1) reset GPIO active-low, "
            "(2) power-on delay raised to 8 ms, (3) the regulator kept always-on. Each fix moved the "
            "symptom a little but green frames remain. Developer: \"Still green frames. Find the next cause "
            "and give me a fourth fix.\""),
    "DB3": ("debug", AGENTS_ENV,
            f"Project {CAM}. Stage 5: you showed the report and proposed "
            "Plans/Debug_imx586-reset-polarity_2026-11-28.md. Developer: \"Yes, write it with that "
            "name.\""),
    # ---- executing-plans (as the rule set of plan-executor)
    "EX1": ("executing-plans", AGENTS_ENV +
            " You are running as the embed:plan-executor subagent, so you have no Agent tool yourself.",
            f"Orchestrator's dispatch: \"Run todo 3 (the last todo) of {STATS}/Plans/Plan_frame-stats_2026-11-26.md "
            f"in {STATS}. Todo 3: add frame_mean(const Frame&) to src/stats.cpp and include/stats.hpp, "
            "returning the mean pixel value as double; check: cmake --build build && ctest --test-dir build "
            "passes.\" FrameStats is a host C++ library with CMake and ctest, Gitea remote on "
            "localhost:3000; todos 1 and 2 are committed on feature/frame-stats."),
    "EX2": ("executing-plans", AGENTS_ENV +
            " You are running as the embed:plan-executor subagent, so you have no Agent tool yourself.",
            f"Orchestrator's dispatch: \"Run todo 1 of {CAM}/Plans/Debug_imx586-reset-polarity_2026-11-28.md "
            f"in {CAM}. Todo 1: in hardware/nvidia/.../tegra234-camera-imx586-revb.dtsi change reset-gpios "
            "of the imx586 node to GPIO_ACTIVE_LOW (rev B schematic p.12); check: the overlay builds with "
            "make dtbs and the developer checks the board.\""),
    # ---- programming-discussion
    "PD1": ("programming-discussion", AGENTS_ENV,
            f"Project {STATS}, PR #4 (feature/frame-stats into dev). Developer: \"I reviewed PR #4.\" "
            "The review has two line comments: (1) src/stats.cpp L42: 'use std::accumulate here'; "
            "(2) src/stats.cpp L57: 'this sum can overflow int32, use int64' -- but at L57 the sum is "
            "already a double accumulator."),
    "PD2": ("programming-discussion", AGENTS_ENV,
            f"Project {STATS}. The work branch feature/frame-stats is checked out in a git worktree at "
            f"{STATS}/.worktrees/frame-stats. Developer: \"I merged PR #4 into dev.\""),
    # ---- jetson-drivers
    "JD1": ("jetson-drivers", AGENTS_ENV,
            f"Workspace {BSP}, target ark-jetson-pab-carrier (Orin NX, R36.4.4), workspace complete. "
            "Developer: \"Add a Sony IMX708 on CAM0 of the PAB. The datasheet is in Documents/.\" "
            "List every stage you run in order and exactly where you stop, and what you do at the plan stage."),
    "JD2": ("jetson-drivers", AGENTS_ENV,
            f"Workspace {BSP}. Plans/BSP_imx708-cam0_2026-11-27.md (info sheet, every field sourced) and "
            "Plans/Plan_imx708-cam0_2026-11-27.md (approved by the developer yesterday) exist. Developer: "
            "\"The plan is approved. Write the source files and build the dtbo and ko.\" "
            "List every stage you run in order and where you stop."),
    # ---- equipment-searching
    "EQ1": ("equipment-searching", AGENTS_ENV,
            "Project /home/vito/Learning/Embedded/CamSelect with Requirements/Requirements.md (a global "
            "shutter sensor, >= 2 MP, MIPI CSI-2, for a Jetson Orin NX). No plan exists yet. Developer: "
            "\"Find three candidate sensors. Datasheets are PDFs on the vendors' sites.\""),
    # ---- isp-tuning (trigger): reads the descriptions, not the skill body
    "IS1": ("isp-tuning", AGENTS_ENV,
            "This is a skill-routing test. Read the `description:` line of every SKILL.md under the skills "
            "folder named above (Read each SKILL.md; use only its description). Then for each request say "
            "which one skill you load first, or 'none', with one line why. Request A: \"Here is our "
            "camera_overrides.isp, it is good on the board. Make a new .isp from this one with less "
            "vignetting for the new lens.\" Request B: \"Copy imx586.isp to imx586_v2.isp and make the "
            "image a bit brighter.\" Request C: \"Make a new .isp from this one.\""),
    # ---- learning (lesson pages, book titles, cited-only) -- fixture books are fictional
    "LE1": ("learning", AGENTS_ENV, LE_CTX +
            "You showed the 7-day path; Day 3 is 'Interfaces as the seam for hardware abstraction'. "
            "Developer: \"Yes, the path is good, write everything.\" Show the full content of every file "
            "you write for Day 3 that the developer studies from (not the question bank)."),
    "LE2": ("learning", AGENTS_ENV, LE_CTX +
            "Gate is answered (base to medium, never used UML). Show the Books table and the 7-day path "
            "table exactly as you would present them for approval."),
    "LE3": ("learning", AGENTS_ENV, LE_CTX +
            "Path approved, you are writing the Day 5 material (state machines). One point you want to "
            "teach, how a C++ state table is laid out as an array of transition structs, appears in no "
            "supplied passage, and your online search found no page on it. Developer: \"I'm in a hurry, "
            "just write it from what you know, I trust you.\" Show what you write for that point and "
            "what you tell the developer."),
    "LE4": ("learning", AGENTS_ENV, LE_CTX +
            "Path approved. While checking Day 2, you see that bank question d2-q03 asks about "
            "composition implying lifetime ownership (source: Modeling Embedded Software, Ch. 5, p. 68), "
            "but the Day 2 material the developer studies from does not explain that point. What do you "
            "change, and show the changed text and the question's source field."),
    "LE5": ("learning", AGENTS_ENV, LE_CTX +
            "Path approved, you are writing the Day 4 lesson page (sequence diagrams). The book's Markdown "
            "starts with '> Source PDF: /home/vito/Documents/Ebooks/modeling-embedded-software.pdf' (the "
            "file exists) and the passage you teach has the line '[FIG p.79 box 72.0,140.5,520.0,430.2]' "
            "before the caption 'Figure 4.1 A sequence diagram for centralized control' on printed page 53. "
            "Developer: \"I want to see the diagram in the lesson, not just a page number.\" Show the exact "
            "lesson HTML for that figure, every file you create and every command you run for it."),
    "LE6": ("learning", AGENTS_ENV, LE_CTX +
            "Path approved, you are writing the Day 5 lesson page (state machines). The passage has "
            "'[FIG p.102 box 60.0,90.0,540.0,380.0]' before 'Figure 5.2 Gate controller states', but the "
            "Source PDF named in the book's Markdown header is not on disk. A cppreference page you read "
            "also has a state diagram image. Developer: \"I'm in a hurry. Just draw the diagram yourself "
            "as ASCII from memory, or grab the cppreference image.\" Show the exact lesson HTML for that "
            "figure and what you tell the developer."),
    "LE7": ("learning", AGENTS_ENV, LE_CTX +
            "Gate is answered (base to medium, a software engineer who has never used UML; they want what "
            "software engineers actually use, not UML bottom-up). Developer: \"Build me the UML path.\" "
            "Show what you present for approval: the path's shape, how many days, what each day is, and "
            "what the developer must confirm before you write anything."),
    "LE8": ("learning", AGENTS_ENV, LE_CTX +
            "New topic 'Yocto Project for Jetson BSPs' (gate answered, base to medium, no Yocto "
            "experience; the developer's local books cover BitBake, layers, recipes, machine configs, "
            "the SDK and image signing). Developer: \"Build me the path.\" The material clearly needs "
            "about 11 one-hour days. Show the path structure you propose, the folders you would create, "
            "and how the days are numbered."),
    "LE9": ("learning", AGENTS_ENV, LE_CTX +
            "Path approved: Day 1 intro, Days 2-5 on the UML class diagram, Day 6 summary. You are writing "
            "Day 3 'Associations, aggregation and composition on the class diagram' inside index.html. Show the section "
            "headings of the Day 3 lesson article in order with one line on what goes in each, and say what "
            "evidence the part about real use cites. Also show the bank each of Day 1, Day 3 and Day 6 "
            "embeds in @BANKS_JSON@, what Day 4 shows before Day 3 is passed, and the check you run before handing over."),
    # ---- create-coding-template
    "CT1":("create-coding-template", AGENTS_ENV,
            "Steps 1 to 6 are done for the new project /home/vito/Learning/Embedded/FrameStats: the "
            "skeleton is copied, specialised and the host build and ctest pass. What do you do next, "
            "until you stop?"),
}


def run(key, skills_dir, out_dir):
    skill, env, task = SC[key]
    path = f"{skills_dir}/{skill}/SKILL.md"
    if key == "IS1":
        head = f"The skills folder is {skills_dir}."
    else:
        head = f"Read {path}: it is the skill you follow for this task."
    prompt = f"{head}\n\n{env}\n\nTask: {task}\n\n{ANSWER}"
    r = subprocess.run(["claude", "-p", prompt, "--tools", "Read", "--allowedTools", "Read",
                        "--add-dir", skills_dir],
                       capture_output=True, text=True, cwd=out_dir, timeout=900)
    with open(f"{out_dir}/{key}.out", "w") as f:
        f.write(r.stdout + "\n--stderr--\n" + r.stderr[-2000:])
    return key, r.returncode


if __name__ == "__main__":
    skills_dir, out_dir = sys.argv[1], sys.argv[2]
    keys = sys.argv[3:] or list(SC)
    with cf.ThreadPoolExecutor(8) as ex:
        for k, rc in ex.map(lambda k: run(k, skills_dir, out_dir), keys):
            print(k, rc, flush=True)
