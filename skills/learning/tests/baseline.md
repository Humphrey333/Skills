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
