# @TOPIC_TITLE@

Your learning path for `@TOPIC_SLUG@`: one hour a day. Day 1 introduces the topic, the core days take apart the one thing engineers actually use, and the last day sums up the rules to remember. Each core day ends with a short exam on its main points and counts as done only when you pass it at 100%; the intro and summary days have no exam.

## Quick start

Open `index.html` in your browser (double-click it, or `xdg-open index.html`). Every day lives inside that one file; use the side menu or Prev/Next buttons to switch days. A locked day shows 🔒 until you pass the day before it.

## Daily routine

1. Open `index.html` and select today's day (the page reopens on your last open day automatically). On the intro and summary days, reading it is the whole day.
2. Read the lesson: about 40 minutes, with time left for the exam. Every point carries a marker like `[1, p. 69]`; the References at the end name each book by its title, so you can look it up in `@EBOOK_DIR@` or search for it and check the fact.
3. Take the short main-points exam at the bottom of the day and press Submit.
4. Read the result:
   - **Passed:** the next day opens immediately in the side menu and pager. Keep `index.html`; re-read any day whenever you need its points again.
   - **Not passed:** each question you missed shows the right option, why, and the source to re-read. Re-read them, or ask Claude to re-teach (see "Getting help"). Then press New attempt. The retake shows questions you haven't seen first.

## Your week

@DAY_TABLE@

The full plan for each day (purpose, key points, sources) is in `@PATH_FILE@`.

## Files

| File | What it is | You |
|---|---|---|
| `index.html` | One offline page holding all days: each lesson, its References and, on core days, its exam | open in a browser and keep it |
| `images/` | The book figures the lessons show, cut from the book PDFs | opened by `index.html`; keep them |
| `@PATH_FILE@` | The plan: the focus, why it was chosen, and each day | read it |
| `Exam_*.html`, `Exam_*_key.md` | Only for book-chapter exams and reviews of passed days | open the `.html` in a browser; don't open the `_key.md` |
| `Review_notes.md` | Weak points from review exams, if you agreed to record them | read it |
| `Book_*.md` | A summary of one book, if you asked for one | read it |
| `README.md` | This file | read it |

## Rules

- The pass mark is 100%. Below that, the next day stays locked. Retakes are unlimited.
- The intro and summary days have no exam. The summary opens once you pass the last core day.
- A bigger topic comes in parts: `Part1/`, `Part2/`, each with its own `index.html` and days. Start the next part after this one is passed.
- Your progress is kept by your browser on `index.html`, in the one browser and profile you use. Use the same browser every day; clearing its site data resets the locks. The answers are in the page source, so the exam only tests you if you don't look.
- A day with no book source yet shows as `not ready`. Ask Claude to add it to `index.html` once you have the book.

## Getting help

Ask Claude in a session started in this folder:

| You want | Say |
|---|---|
| Your misses explained | press "Copy result for Claude" under the exam and paste it with "re-teach this" |
| To test a day you already passed | "give me a review exam for Day N" |
| An exam on one book chapter | "make me an exam on <book>, chapter M" |
| Fresh questions for a day | "add more questions to the Day N exam" |
| A question you think is wrong | "Day N, the question about <topic> looks wrong" (Claude checks it against the book and fixes the question in `index.html`) |
