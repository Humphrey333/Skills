# @TOPIC_TITLE@

Your learning path for `@TOPIC_SLUG@`: one hour a day. Day 1 introduces the topic, the core days take apart the one thing engineers actually use, and the last day sums up the rules to remember. Each core day has an exam and counts as done only when you pass it at 100%; the intro and summary days have no exam.

## Quick start

```bash
cd <this folder>
python3 learn.py
```

Your browser opens today's exam. Pick one option for every question and press Submit. Your result appears in the terminal.

## Daily routine

1. Open today's lecture from the table under "Your week" (in `Lectures/`). On the intro and summary days, reading the lecture is the whole day: `learn.py` shows them as `read`.
2. Read it: about 40 minutes, with time left for the exam. Every point carries a marker like `[1, p. 69]`; the References at the end name each book by its title, so you can look it up in `@EBOOK_DIR@` or search for it and check the fact.
3. Run `python3 learn.py` and take the exam.
4. Read the result in the terminal:
   - **Passed:** the next day is open. Keep the lecture; re-read it whenever you need the day's points again.
   - **Not passed:** the terminal lists each question you missed, with the source to re-read and your lecture. Re-read them, or ask Claude to re-teach (see "Getting help"). Then run `python3 learn.py` again. The retake shows questions you haven't seen first.

## Your week

@DAY_TABLE@

The full plan for each day (purpose, key points, sources) is in `@PATH_FILE@`.

## Files

| File | What it is | You |
|---|---|---|
| `learn.py` | Runs your exams and records the results | run it |
| `@PATH_FILE@` | The plan: the focus, why it was chosen, and each day | read it |
| `Progress.md` | Your score for each day | read it; never edit the table |
| `Lectures/` | One lecture per day, with its References | read one a day and keep them |
| `Lectures/images/` | The book figures the lectures show, cut from the book PDFs | opened by the lectures; keep them |
| `.learn/` | Question banks, the attempt log and the exam page | leave it alone; opening a bank shows you the answers |
| `Exam_*.html`, `Exam_*_key.md` | Only for book-chapter exams and reviews of passed days | open the `.html` in a browser; don't open the `_key.md` |
| `Book_*.md` | A summary of one book, if you asked for one | read it |
| `README.md` | This file | read it |

## Rules

- The pass mark is 100%. Below that, the next day stays locked. Retakes are unlimited.
- The intro and summary days have no exam. The summary opens once you pass the last core day.
- A bigger topic comes in parts: `Part1/`, `Part2/`, each with its own `learn.py` and days. Start the next part after this one is passed.
- Only `learn.py` writes `Progress.md` and the attempt log. A hand edit is overwritten on the next run.
- A day with no book source yet shows as `not ready`. Ask Claude to write its lecture and exam once you have the book.

| Command | What it does |
|---|---|
| `python3 learn.py` | Open the next exam: the first day you haven't passed |
| `python3 learn.py status` | Print your progress and the next day |
| `python3 learn.py <day>` | Open that day's exam, if it isn't locked or already passed |

## Getting help

Ask Claude in a session started in this folder:

| You want | Say |
|---|---|
| Your misses explained | "re-teach my last learn.py attempt for Day N" |
| To test a day you already passed | "give me a review exam for Day N" |
| An exam on one book chapter | "make me an exam on <book>, chapter M" |
| Fresh questions for a day | "add more questions to the Day N bank" |
| A question you think is wrong | "Day N, the question about <topic> looks wrong" (Claude checks it against the book and fixes the bank; your recorded attempt stands) |
