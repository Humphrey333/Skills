# Exam flow (F3) — detail

Moved word for word from `SKILL.md`. Read it before writing, running or grading any exam.

There are two kinds of exam:

| Exam | Taken with | Graded by | Format |
|---|---|---|---|
| A path day | the exam at the bottom of that day in `index.html` | the page | `references/bank-format.md` |
| A book chapter, or a review of a passed day | the HTML page, then paste the export | Claude | `references/exam-format.md` |

Read the format file before writing any exam.

**Content, for both.** Check only that the developer understood the **main points** of the lesson or chapter. Write one flat list of straightforward questions directly tied to the main points — no `basic`/`medium`/`traps` tiers, no trick wording, and no edge-case trivia.

Every question maps to an exact source location in supplied material. If that source isn't in the conversation, in `<topic-dir>` or in the ebook folder, ask for it before writing any questions.

### Path days (in `index.html`)

1. **Banks are written at F1 step 4**, all ready days at once, into `<topic-dir>/index.html` as `@BANKS_JSON@`. A path-day exam is multiple choice only (default `draw: 6`, bank of 10–12 main-point questions). There are no `Exam_day<N>.html` files and no retake files: a retake draws the least-shown questions from the same bank.
2. **Re-teaching a failed attempt** (the developer pastes the "Copy result for Claude" block, or asks to be re-taught without it: then ask for the block). For each `wrong <id>` line, take `answer`, `source` and `why` from that day's bank in `index.html`; the block quotes the option picked by its text. Then use the grading output in `references/exam-format.md`: the misconception, a quote of the source passage with its location (book named by its title), the lesson section that teaches it, and the re-teach, context first. If the lesson got the point wrong or left it out, fix the day's `<article>` in `index.html` from the source too. The re-teach goes further than the page's own `why`, so append one new main-point question per re-taught id to that day's bank in `index.html`, on the same target and under "Writing the questions and options" (the 40% limit covers that day's whole bank), with the next free `d<N>-q<NN>` id (no separate yes needed). New ids have never been shown, so the next attempt draws them first. Rerun `check-lesson.py`, then end with: *"Reload `index.html` on Day <N> and press New attempt."*
3. **More questions.** If the developer has seen most of a day's bank and wants fresh questions, append new main-point ones to that day's bank in `index.html` with the next free `d<N>-q<NN>` ids (no separate yes needed), and rerun `check-lesson.py`. Rerun it after every bank edit.
4. **Never record a path-day result.** The page owns the progress in the browser; Claude never marks a day passed, edits the export block, or tells the developer how to change the browser's record.

### Chapter and review exams (paste flow)

1. **Files.** An exam request, or a failed chapter exam needing a retake, is itself the go-ahead for writing exam files — no separate yes. Write `Exam_<source>.html`: offline, self-contained, **no answers anywhere in the page**, with an export block the developer copies back. Also write `Exam_<source>_key.md` containing, per question, the answer, why the wrong options are wrong (or what a full short answer covers), and the exact source location. Both go to `<topic-dir>` as local files. Don't publish them online.
2. **Grading** (when the developer pastes the export). Grade against the key. For each wrong answer:
   - explain the misconception;
   - quote the source passage and give its exact location;
   - re-teach the point, context first.

   Grade short answers against the elements the key lists for them, not exact wording. Report the score.
3. **Review exams** on a day already passed are named `Exam_day<N>_review<k>.html`. Propose adding their weak points to `<topic-dir>/Review_notes.md`, one bullet each: `- Day <N> review <k> (<YYYY-MM-DD>): <point> (<source location>)`. Wait for a yes, then write them. A review never un-passes a day.
4. **Chapter retakes.** Below 100%, write `Exam_<book-slug>_ch<M>_retake<k>.html` plus its key, with **new** questions on the same main points.
