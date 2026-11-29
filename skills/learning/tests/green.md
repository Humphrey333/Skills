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
