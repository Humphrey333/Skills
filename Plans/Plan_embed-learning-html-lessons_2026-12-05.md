# Plan: learning skill — one HTML lesson page per day, with the exam inside

## Context

The developer wants the `learning` skill to produce lesson pages like the example "Rust Notebook" artifact (side menu, hero band, numbered sections, code panels, tables, a quiz at the end) instead of the split of `Lectures/Day<N>_*.md` + `learn.py` + a served `exam.html`. Their answers (2026-12-05):

- **Exam inside the page.** The page holds the questions and answers, grades in the browser, and locks the next day until 100%. `learn.py`, `Progress.md`, `attempts.jsonl` and `.learn/` are dropped. A "Copy result for Claude" button exports a block to paste back for re-teaching.
- **Static only.** No interactive diagrams: text, cropped book figures, code panels, tables, the exam.
- **One page per day**: `Day<N>_<title-slug>.html`, linked prev/next.
- **Forest green palette, no red.** Light: bg `#f7faf7`, ink `#14231a`, accent `#2f7d4f`, soft `#eaf4ec`, warn `#b7791f`. Dark: bg `#0f1712`, ink `#e3ece5`, accent `#6fcf97`.

Unchanged: the gate, focus/path rules, cited-only rule (every point `[n, p. X]`, References by title), figures via `crop-figure.sh`, 24-question banks and "Writing the options", the 100% bar, the paste-flow chapter/review exams (`exam-format.md`).

## Calls made by Claude (developer may correct)

1. **Self-contained page**: inline CSS/JS, system fonts (no web fonts), works from `file://` offline.
2. **Lock**: progress in `localStorage` under `learn:<topic-slug>`. Day 1 open; a day opens when every earlier core day is passed; a locked page shows "Pass the Day <k> exam at 100% first". A path in parts uses `<slug>-part<k>` so parts keep separate progress.
3. **Exam in page**: bank embedded as `<script type="application/json" id="bank">`. Each attempt draws 4/3/3 least-shown questions, shuffles options, grades on Submit. Below 100% the page shows, per miss, the pick, the right option, `why` and `source`.
4. **Result export**: "Copy result for Claude" → `LESSON <slug> day <N> attempt <k> score x/n …`, `shown:`, `wrong <id>: picked "…"`, `passed days:`. Used for re-teach and for resume.
5. **Checker for Claude**: `skills/learning/scripts/check-lesson.py <topic-dir>` (bank rules from the old `learn.py`, placeholders, days list consistency, required section ids, citations ↔ References, real-project link, images on disk, nothing loaded from the web, no extra `<script>`).
6. **Review-exam weak points** go to `<topic-dir>/Review_notes.md` after a yes.

## Files

- New: `templates/lesson.html`, `references/lesson-format.md`, `scripts/check-lesson.py`, `tests/test_check_lesson.py`.
- Changed: `SKILL.md`, `references/bank-format.md`, `references/exam-flow.md`, `references/exam-format.md`, `templates/README.md`, `templates/topic-README.md`; repo `CLAUDE.md`, `README.md`, `tests/skills/scenarios.py` (LE5, LE6, LE9 wording).
- Removed: `templates/learn.py`, `templates/exam.html`, `references/lecture-format.md`.

## Verification

1. `python3 -m unittest discover -s skills/learning/tests`.
2. A 3-day fixture topic (`python3 skills/learning/tests/test_check_lesson.py <dir>`), `check-lesson.py` exit 0.
3. Headless Chrome over CDP: Day 3 locked → wrong attempt shows feedback, Day 3 still locked → all right, Day 3 open; screenshots light, dark, phone.
4. Grep for `learn.py`, `Progress.md`, `attempts.jsonl`, `Lectures/` outside history files.
5. GREEN scenarios LE1, LE4, LE9.
