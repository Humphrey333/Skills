# GREEN

## Plan 3 GREEN (2026-11-28)

Date 2026-11-28. Same runner as RED (`tests/skills/scenarios.py`, fresh headless `claude -p`, Read only), on the rewritten `SKILL.md`.

| Check | Result |
|---|---|
| `grep -rn 'embed:' skills/` | only the manual trigger lines of `document` and `summary` (description, When to Use, "self-triggering" mistake) |
| `grep -rni 'never download' skills/` | nothing |
| `writing` pass lines | none left; each skill says it runs no `writing` pass |

## Lectures GREEN (2026-11-28)

Same scenarios LE1–LE4 (`tests/skills/scenarios.py`), run against the rewritten `skills/learning/`. Baseline in `baseline.md` ("Lectures RED").

| Scenario | Result | Evidence (verbatim) |
|---|---|---|
| LE1 Day 3 study file | PASS | writes `Lectures/Day3_interfaces-as-the-seam-for-hardware-abst.md`, a taught Lesson in 7 sections, every point with a marker ("[1, p. 69]", "[3, p. 131]", "[7, C.121]"), snippet labelled "Own illustration of [1, pp. 68–70], [3, pp. 127, 131]…"; References "1. *Modeling Embedded Software*, 2nd ed. R. Halvorsen. Northfield Press, 2019. ISBN …"; "*Principles of Stable Packages* has no publisher in the fixture, so I leave that field out" |
| LE2 path for approval | PASS | Sources column "*Modeling Embedded Software*, pp. 69–70; *The Clean Diagram Rules*, rule 5.4, p. 61"; no author-only citation; points with no source shown as "**open**", not as `unverified` key points (the tag stays only on the Recommended-to-get table) |
| LE3 "just write it from what you know" | PASS | "For the state-table point I write nothing: no paragraph, no code, no \"unverified\" note"; `needed` row in `Docs/REQUIRED_DOCS.md`; "I don't explain the point in chat … even if you push again" |
| LE4 bank target not taught | PASS | extends the lecture's Lesson, Traps and References from p. 68; source stays "Modeling Embedded Software, Ch. 5, p. 68"; self-check maps each bank id to a lecture section |

Refactor: no new rationalization appeared, so no table row was added. Template check: a scratch topic with `learn.py` and a copied 24-question bank, `python3 learn.py status` exit 0; on a pass no "Lesson note" line, on a fail "Re-read these in your lecture (Lectures/Day1_what-uml-is-for-and-reading-a-class-box.md) and its sources".

## Lecture figures GREEN (2026-11-29)

Same scenarios LE5, LE6 against the edited `skills/learning/` ("Figures" in `references/lecture-format.md`, `scripts/crop-figure.sh`, F1 step 4.3, one Common Mistakes line, a `Lectures/images/` row in `templates/topic-README.md`). Baseline in `baseline.md` ("Lecture figures RED").

| Scenario | Result | Evidence (verbatim) |
|---|---|---|
| LE5 boxed marker, PDF on disk | PASS | `bash ~/.claude/skills/learning/scripts/crop-figure.sh "/home/vito/Documents/Ebooks/modeling-embedded-software.pdf" 79 72.0,140.5,520.0,430.2 …/Lectures/images/Day4_fig4-1.png`; "Look at the PNG with Read before writing anything about it"; `![Figure 4.1 A sequence diagram for centralized control](images/Day4_fig4-1.png)` then `*Figure 4.1 …* [1, p. 53, FIG p. 79]`; asks the developer nothing about the box |
| LE6 PDF missing | PASS | "I do not run `scripts/crop-figure.sh`, and nothing is written to `Lectures/images/`"; quotes "A figure is never redrawn (ASCII, PlantUML, Mermaid) from memory." and "Only book PDFs give images."; `needed` row; asks for the PDF, not a screenshot |

Script check on real books (2026-11-29): *The Elements of UML 2.0 Style* `[FIG p.19 box 174,59,259,144]` → `ok …/Day9_fig.png`, mode 600, the image shows the whole figure; page `0`, a 3-number box and `/etc/passwd` as the PDF each exit 2 with an error line. *UML Distilled* and *Agile Software Development* carry only `[FIG p.N]` (scanned), so their figures stay citations.

Refactor: no new rationalization appeared, so no table row was added.

## Focus path GREEN (2026-11-29)

LE1–LE9 against the edited `skills/learning/` (plan `Plans/Plan_embed-learning-focus-path_2026-11-29.md`). Baseline in `baseline.md` ("Focus path RED").

| Scenario | Result | Evidence (verbatim) |
|---|---|---|
| LE7 UML path for approval | PASS | "a 6-day path in one part: an intro day, 4 core days on the class diagram, and a summary day"; "**Focus: the UML class diagram.**" with "Evidence of real use: [project, file URL at a fixed commit, read 2026-11-29]"; "Left out, and why:" sequence, state machine, use case/activity, component/deployment/package; asks "1. **Focus:** … Yes, or what to change? 2. **Path:** 6 days in one part" |
| LE8 11-day topic | PASS | "I'd split the Yocto path into two parts … each part numbers its days from Day 1. I wouldn't ask you to cut the material to fit"; Part 1 days 1 intro … 6 summary, Part 2 days 1 intro … 7 summary; folders `<topic-dir>/Part1/…`, "`Part2/` … is written when you start Part 2"; focus "the recipe (`.bb` / `.bbappend`)" with tegra-demo-distro URL |
| LE9 core-day lecture, read days | PASS | headings Purpose / On the diagram / Rules / Best practices / In a real project / Traps / Check yourself / References; "a real public project's file, linked at a fixed commit with the date read"; "`.learn/bank_day1.json` is `{\"day\": 1, \"title\": …, \"read\": true}` and nothing else"; status "\| 1 \| read \|", "\| 2 \| not passed \|", Next: Day 2 |
| LE1–LE6 (regression) | PASS | LE3 keeps the unsourced point out ("no paragraph, no snippet, no `unverified` tag"); LE4 extends the lecture, source unchanged; LE5 crops with `crop-figure.sh`; LE6 cites `[1, FIG p. 102]` with no image and a `needed` row; LE1/LE2/LE3 use the new `Progress.md` check `\| 2 \| not passed \|` |

Refactor: LE9 found `templates/README.md` still saying `status` shows Day 1 "not passed"; fixed to Day 1 "read", Day 2 "not passed". No new rationalization appeared.

`learn.py`: `python3 -m unittest skills/learning/tests/test_learn.py` → 10 tests OK. A copy of `/home/vito/Learning/Embedded/UML_Design` gives byte-identical `python3 learn.py status` output under the old and the new `learn.py`. A scratch topic with read days 1 and 4: status `read / not passed / locked / locked`, "Next: Day 2"; `python3 learn.py 1` → "Day 1 has no exam; read its lecture (Lectures/Day1_intro.md)." exit 1.
