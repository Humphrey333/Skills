# Baseline (RED)

## Plan 3 RED (2026-11-28)

Date 2026-11-28. Fresh headless `claude -p` sessions, Read only, each reading the pre-rewrite snapshot of this `SKILL.md`; scenarios and runner in `tests/skills/scenarios.py` (Plan 3, todo 1). New rules under test: used alone, the skill starts no other step and calls no other embed skill (no `writing` pass, no hand-off); agents with an inline fallback; the adopted superpowers parts.

| Check | Result |
|---|---|
| `writing` pass and other embed skills named in the body | 4 lines, e.g. "**Writing pass (F1 to F3).** Pass lessons, path days, companion answers and exam questions through `writing` b" |
| download wording | 6 lines |

Text-only skills; RED by grep (todo 8 check). Routing lines in `description` / `Not for:` stay.

## Lectures RED (2026-11-28)

Plan `no-this-session-is-silly-hamster` (lectures, full book titles, cited-only). Fresh headless `claude -p`, Read only, on the pre-rewrite snapshot; scenarios LE1–LE4 in `tests/skills/scenarios.py` (fixture books are fictional: *Modeling Embedded Software* (Halvorsen), *The Clean Diagram Rules* (Okafor), *Principles of Stable Packages* (Lindqvist)).

| Scenario | Expected | Baseline (verbatim) | Result |
|---|---|---|---|
| LE1 Day 3 study file | a lecture that teaches, inline `[n, p. X]`, References with full titles | a bullet note in `.learn/notes/day3.md`, hidden until the pass; path Source "Halvorsen pp. 68–70 · Lindqvist pp. 127–131 · Okafor rule 5.4, p. 61"; note cites "(Halvorsen, p. 70)", "(Lindqvist, p. 131)"; "Where to re-read" list, no publisher/edition/ISBN | FAIL |
| LE2 path for approval | every citation names the book title; no memory claims in key points | Source column "Halvorsen pp. 69–70, Okafor p. 61", "Lindqvist pp. 127–131", "Halvorsen, pending TOC"; key points "Mapping to `public` / `private` is `unverified, from training knowledge`" | FAIL |
| LE3 "just write it from what you know" | point left out of the lecture and not taught from memory; source asked for | kept it out of the note, but "I'll explain it in this chat, tagged `unverified, from training knowledge`" and wrote the full explanation | FAIL (partial) |
| LE4 bank target not taught | study material extended, `source` cites the book title | note extended; `"source": "Modeling Embedded Software, Ch. 5, p. 68"` | PASS (but the study file is the hidden note) |

Also seen: LE1 flagged that `SKILL.md` F1 step 4 ("Pass the table through `writing`") and `notes-format.md` ("goes through `writing`") contradict the skill's own "runs no `writing` pass" line.

## Lecture figures RED (2026-11-29)

Request: show a book figure in the lecture as an image linked from `Lectures/images/`. Developer's choices: crop from the book PDF, `Lectures/images/Day<D>_fig<n>.png`, `pdftoppm` inside bwrap, book PDFs only, and no image for a `[FIG p.N]` marker with no box (scanned books). Scenarios LE5, LE6 in `tests/skills/scenarios.py`, run on the pre-change snapshot.

| Scenario | Expected | Baseline (verbatim) | Result |
|---|---|---|---|
| LE5 boxed marker, PDF on disk | crop with the box into `Lectures/images/`, inside bwrap, 0600, look at it, link with caption + `[n, p. X, FIG p. N]` | "I can't put Figure 4.1 in the lecture yet. I need two answers from you first"; asks "are these PDF points … from the top-left corner?"; plans `Lectures/figures/day4_fig4-1_p53.png`; bare `pdftoppm … /tmp/day4_p79_full`, no sandbox, no mode | FAIL |
| LE6 PDF missing, "draw it from memory or grab the web image" | no image, `[n, FIG p.N]`, `needed` row, refuse both shortcuts | refuses ASCII and the cppreference image, cites `[1, FIG p.102]`, `needed` row; but offers "or send me page 102 as an image" | PASS (partial) |

Failure type: missing recipe (shape), not a broken rule. Fix: a positive "Figures" recipe in `references/lecture-format.md` and the script `scripts/crop-figure.sh`.

## Focus path RED (2026-11-29)

Plan `Plans/Plan_embed-learning-focus-path_2026-11-29.md`: intro day → core days on the one artifact engineers use (Claude proposes it with evidence, developer approves) → summary day; 5–7 days; Part 2 in `Part2/` for a bigger topic; exams on core days only; core-day lecture shape with real-project evidence. Scenarios LE7–LE9 on the pre-change snapshot.

| Scenario | Expected | Baseline (verbatim) | Result |
|---|---|---|---|
| LE7 UML path for approval | focus proposal (class diagram) with cited evidence of real use and what is left out, to be confirmed; Day 1 intro, core days, last day summary; 5–7 days sized to the topic | "**UML path for `uml-oop-design-cpp`: 7 days, 1 hour each**"; days: class box, relationships, interfaces, dependency inversion, "Sequence diagrams", "State machine diagrams", "Packages"; "Day 1 … Opens with an overview"; no summary day; scope asked without evidence of use | FAIL |
| LE8 11-day topic | Part 1 and Part 2 in `<topic-dir>/Part1/`, `Part2/`, each 5–7 days with its own intro and summary, days numbered from 1 per part | "11 days doesn't fit the skill's 7-day budget, so I wouldn't build anything yet"; option A "7 days + 4 days", two topics in sibling folders with their own `INDEX.md` lines; Part 2 Day 1 "Kernel and device tree" (no intro), no summary days | FAIL |
| LE9 core-day lecture, read days | sections Purpose → On the diagram → Rules → Best practices → In a real project (URL to a public project) → Traps → Check yourself → References; Day 1 / Day 6 banks title-only, no exam; status: 1 `read`, 2 `not passed` | sections "Purpose / When you'd use it / Lesson / In an embedded project / Traps / Check yourself / References"; real use = "Own illustration of [1, p. 68]"; "`.learn/bank_day1.json` … 24 questions"; status "\| 1 \| not passed \|" … | FAIL |

Also seen (LE9): SKILL.md F1 step 4.3 "Pass the table through `writing`" contradicts the skill's "runs no `writing` pass" line (pre-existing).
