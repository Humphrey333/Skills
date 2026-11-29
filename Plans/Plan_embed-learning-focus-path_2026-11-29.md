# Plan: learning paths built around the one artifact engineers use (2026-11-29)

## Summary

`learning` F1 stops teaching a topic bottom-up over a fixed 7 days. A path becomes:
intro day → core days that take apart the one artifact a software engineer actually uses
(for UML: the class diagram), basic to advanced → summary day. 5–7 days, sized to the topic;
a topic too big for that gets a second 5-day path (Part 2). Exams only on core days.

## Recap of the developer's decisions (2026-11-29)

| Question | Decision |
|---|---|
| Who picks the focus (class diagram over sequence diagram) | Claude proposes it with cited evidence of real use and lists what is left out; the developer approves or changes it before the path is written |
| Evidence of real application | Public real projects (GitHub repos, official project docs) cited by URL and date read; book case studies count when cited by page |
| Topic too big for 5–7 days | A second path, Part 2, of about 5 days with its own intro and summary, started after Part 1 is passed |
| Exams | Core days only. Intro and summary have no exam |
| How `learn.py` treats intro/summary | Never gated: shown as `read`; Day 2 is open from the start; the summary opens when the last core day is passed |
| Where Part 2 lives | `<topic-dir>/Part1/`, `<topic-dir>/Part2/`, each a full topic folder (own `learn.py`, `Progress.md`, `Lectures/`, `.learn/`) |
| Core-day lecture shape | Purpose → On the diagram (the element, figure image) → Rules → Best practices → In a real project (cited URL) → Traps → Check yourself → References |
| Existing UML_Design | Rebuilt with the new structure after the skill change (separate step, after this plan) |

## Files

- `skills/learning/SKILL.md`: Overview and Learner Profile (no fixed 7 × 1 h), F1 step 2 (path shape: focus proposal, intro / core / summary, day count, Part 2), F1 step 4 (read days have a read-only bank, no exam; Part folders), Common Mistakes.
- `skills/learning/references/lecture-format.md`: three shapes: intro day, core day (new sections), summary day; "In a real project" evidence rule.
- `skills/learning/references/bank-format.md`: a read day's file `bank_day<N>.json` = `{"day", "title", "read": true}` with no questions; `Progress.md` status `read`.
- `skills/learning/templates/learn.py`: a `"read": true` bank is validated as title-only; `day_rows` gives it `read` (or `locked` while an earlier core day is not passed) and does not block later days; `run_day` refuses to open an exam for it ("Day N has no exam; read its lecture").
- `skills/learning/templates/topic-README.md`: "Your N-day learning path", read days explained, `Part<k>/` note.
- `skills/learning/tests/test_learn.py` (new, stdlib `unittest`): `day_rows` and `run_day` cases for read days.
- `tests/skills/scenarios.py`: LE7–LE9; results in `skills/learning/tests/baseline.md` / `green.md`.
- `CLAUDE.md` (`learning` entry) and `README.md` catalog line if its wording names 7 days.

## Global Constraints

- Cited-only, title-first citations, figures rule and day gate (100% on core days) stay as they are.
- `learn.py` stays stdlib Python; old topic folders (no `read` banks) behave exactly as before.
- No git actions in this repo; the developer does git.
- RED before GREEN for every skill wording change (`superpowers:writing-skills`).

## Review Focus

- A path with focus chosen without the developer's approval, or without cited evidence of real use.
- A core day whose "In a real project" has no URL to a real public project.
- `learn.py`: a read day that blocks the next day, or a core day that a read day lets you skip.

## Todo

1. RED: add LE7 (UML path for approval: focus proposal with evidence, intro/core/summary, day count), LE8 (a big topic: Part 1 / Part 2), LE9 (a core-day lecture: sections and real-project evidence) to `tests/skills/scenarios.py`; run on a snapshot of today's skill; record in `baseline.md`.
2. `learn.py` read days + `skills/learning/tests/test_learn.py`; check: `python3 -m unittest skills/learning/tests/test_learn.py` passes, and a scratch topic with banks for days 1 (read), 2–3 (core), 4 (read) shows `read / not passed / locked / locked` in `python3 learn.py status`; an old topic folder copy gives the same output as before.
3. `bank-format.md` and `lecture-format.md` (intro, core, summary shapes).
4. `SKILL.md` F1 steps 2 and 4, Overview, Learner Profile, Common Mistakes (+ rationalization rows if RED shows any).
5. `topic-README.md`, `CLAUDE.md`, `README.md`.
6. GREEN: rerun LE1–LE9 on the edited skill; record in `green.md`; refactor and rerun if a new rationalization appears.

## Open questions

None. Rebuilding `UML_Design` is the next request after this plan.
