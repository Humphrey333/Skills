# Question Bank Format (path days)

Path days live together in one offline page, `<topic-dir>/index.html` (`lesson-format.md`), not in separate files and not by pasting answers to Claude. Claude writes all ready days' banks at once when the path is approved (F1 step 4) and embeds them as `@BANKS_JSON@` (a JSON array, one entry per ready day). The page's script draws, shows and grades the questions; every field it reads is defined here once.

Because every day lives inside the same `index.html`, `localStorage` stays on one `file://` origin in every browser (including Firefox/Zen and Safari). The answers are in the page too: the developer chose a self-graded page over a separate grader (2026-12-05). The rules below keep the exam honest for a reader who doesn't open the page source.

A path in parts has one topic folder per part (`<topic-dir>/Part1/`, `Part2/`), each with its own `index.html` and days from 1, and its own topic slug (`<slug>-part1`) so the browser keeps each part's progress apart.

## Read days (intro and summary)

The intro day and the summary day have no exam. Their bank entry holds only the day, its title and `"read": true`:

```json
{ "day": 1, "title": "Why class diagrams, and what you need first", "read": true }
```

`check-lesson.py` refuses any other field in a read day (`draw`, `questions`). The page shows no exam for it. A read day never blocks the next day: Day 2 is open from the start, and the summary opens once the last core day is passed. The `title` equals the day's title in `@DAYS_JSON@`, as for an exam day.

## The bank of a core day

```json
{
  "day": 2,
  "title": "Reading a class box",
  "draw": 6,
  "questions": [
    {
      "id": "d2-q01",
      "question": "Which statement best matches how the book defines the UML?",
      "options": {
        "A": "A programming language that compiles object-oriented models into code",
        "B": "A family of graphical notations backed by a single meta-model",
        "C": "A diagramming tool whose file format the OMG licenses to vendors",
        "D": "A notation defined only for class hierarchies in C++ and Java"
      },
      "answer": "B",
      "source": "UML Distilled, Ch. 1, p. 1 (What Is the UML?)",
      "why": "Right: the book calls it a family of notations with one meta-model. 'A programming language' is wrong because the UML only describes designs. 'A diagramming tool' is wrong because it is a standard, not a product. 'Only class hierarchies' is wrong because it also covers sequence and state diagrams."
    }
  ]
}
```

| Field | Rule |
|---|---|
| `day` | integer, equal to the day number in `@DAYS_JSON@` |
| `title` | the day's purpose in a few words; equal to the title in `@DAYS_JSON@` |
| `draw` | integer >= 1: how many questions one attempt shows. Default **6** (5–6 questions, matching the day's main points) |
| `questions[].id` | unique in the bank, form `d<N>-q<NN>` (`d2-q01`, `d3-q12`). Fixing a question's wording or answer keeps its id; a different question gets a new id. Never reuse a deleted id: the browser counts how often each id was shown |
| `question` | plain Vietnamese text (keeping English technical terms). Wrap code in backticks (`` `+ getName() : String` ``); the page shows it as code. No HTML |
| `code` | optional. A short multi-line snippet (C++, BitBake, shell, or PlantUML) only when a main point is directly about reading code. Plain text, no HTML. No quota |
| `options` | exactly the keys `A`, `B`, `C`, `D`, each a non-empty plain-text Vietnamese string (keeping English technical terms). One answer only. See "Writing the questions and options" |
| `answer` | one of `A`–`D` |
| `source` | the exact location in a supplied source: the book's **title** (as in the path's Books table, never the author alone), chapter or section, **printed page** (or rule or section number). Never a `.md` line number, never from memory. Its target must be taught on that day's lesson. The page shows it after a miss as "Đọc lại" |
| `why` | Vietnamese explanation of why the answer is right and why **each** wrong option is wrong, naming each option by its text. Never by letter (neither `Option A` nor `Đáp án A`, `lựa chọn A`, `A là`): the page shuffles the letters. The page shows it after a miss; Claude uses it when re-teaching |

Bank size: about 2 times `draw` (**10–12 questions**, default **12**, about 2 per main point) in one flat list — no `basic`/`medium`/`traps` split and no `section` field.

## Writing the questions and options

The exam exists only to verify that the developer understood the **main points** of the lesson — not to trick them or test minor details.

- Ask directly about the day's purpose and key points. Drop trick wording, edge-case trivia, and "gotcha" trap questions.
- Use `code` only when a main point is directly about reading a snippet; never force code snippets just to hit a quota.
- Wrong options should be clearly wrong to someone who understood the main point — not lawyerly near-misses designed to trip them up — while still written as full statements of similar length (within about 25%) and the same grammatical form.
- The right option is the strictly longest of its four in at most 40% of the bank's questions. `check-lesson.py` refuses a bank above that so the answer is not given away by length alone.
- Do not balance `answer` letters by hand. The page shuffles every question, so the bank may keep any letter.

`check-lesson.py` refuses a bank that breaks a rule above (missing field, `section` field present, bad or duplicate `id`, non-integer `draw`, `answer` not in `options`, empty `source`, a `why` that cites an option by letter, a `code` that is not a string, the right option longest in over 40% of questions, fewer questions than `draw` asks for) and says which question is wrong.

## Draw rule (done by the page)

1. Count how often each question in the day's bank has been shown in this browser (`shown` in `localStorage`).
2. Take the `draw` questions with the lowest count; break ties at random.
3. Shuffle their order.

Questions are numbered `Q1`…`Qn`. The options of each question are shuffled for every attempt, so the page's letters differ from the bank's. The bank may therefore keep its answers at any letter; `why` names options by text.

## Grading and the day gate (done by the page)

- A question is right only when the picked option is the bank's `answer`. Unanswered is wrong.
- **Passed means every drawn question right.** Anything below 100% is not passed.
- After Submit the page shows the score `x / n` and, for each wrong question, the option picked, the right option, `why` and `source` ("Re-read"). "New attempt" draws again, least-shown first.
- A day is open only when every earlier core day is passed. A locked day shows "Pass the Day <k> exam at 100% first" instead of its lesson.

## Progress in the browser

The page keeps progress in `localStorage` under `learn:<topic-slug>`: `{"passed": {"2": true}, "shown": {"d2-q03": 2}, "attempts": {"2": 3}, "lastDay": 2}`. There is no `Progress.md` and no attempt log on disk. Claude never writes, edits or asks the developer to edit this record.

"Copy result for Claude" exports the last attempt:

```
LESSON <topic-slug> day <N> attempt <k> score <x>/<n> passed|not passed
shown: d2-q03 d2-q07 …
wrong d2-q07: picked "<text of the option picked>"
passed days: 2 3
```

Claude reads this block to re-teach (`exam-flow.md`) and, at the start of a session, to see where the developer stands. Progress stays in the one browser and profile it was made in; clearing site data resets it.
