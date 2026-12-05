# Question Bank Format (path days)

Path days are examined in the day's own page, `Day<N>_<title-slug>.html` (`lesson-format.md`), not by pasting answers to Claude. Claude writes one bank per day, together with the page, when the path is approved (F1 step 4), and puts it into the page as `@BANK_JSON@`. The page's script draws, shows and grades the questions; every field it reads is defined here once.

The bank is in the page, so the answers are in the page too: the developer chose a self-graded page over a separate grader (2026-12-05). The bank rules below still keep the exam honest for a reader who doesn't open the page source.

A path in parts has one topic folder per part (`<topic-dir>/Part1/`, `Part2/`), each with its own pages and days from 1, and its own topic slug (`<slug>-part1`) so the browser keeps each part's progress apart.

## Read days (intro and summary)

The intro day and the summary day have no exam. Their file holds only the day and its title:

```json
{ "day": 1, "title": "Why class diagrams, and what you need first", "read": true }
```

`check-lesson.py` refuses any other field in a read day (`draw`, `questions`). The page shows no exam for it. A read day never blocks the next day: Day 2 is open from the start, and the summary opens once the last core day is passed. The `title` equals the day's title in `@DAYS_JSON@`, as for an exam day.

## The bank of a core day

```json
{
  "day": 1,
  "title": "What UML is for, and reading a class box",
  "draw": { "basic": 4, "medium": 3, "traps": 3 },
  "questions": [
    {
      "id": "d1-b01",
      "section": "basic",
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
| `day` | integer, equal to `<N>` in the file name |
| `title` | the day's purpose in a few words; equal to the title in `@DAYS_JSON@`, shown on the page and used in its file name (`Day<N>_<title-slug>.html`, see `lesson-format.md`) |
| `draw` | how many questions of each section one attempt shows. Default `4 / 3 / 3` (10 questions) |
| `questions[].id` | unique in the bank, form `d<N>-<b\|m\|t><NN>` (`d1-b01`, `d3-t06`). Fixing a question's wording or answer keeps its id; a different question gets a new id. Never reuse a deleted id: the browser counts how often each id was shown |
| `section` | `basic`, `medium` or `traps` |
| `question` | plain text. Wrap code in backticks (`` `+ getName() : String` ``); the page shows it as code. No HTML |
| `code` | optional. A short multi-line snippet (C++ or PlantUML) the question is about. The page shows it in a code block under the question. Plain text, no HTML |
| `options` | exactly the keys `A`, `B`, `C`, `D`, each a non-empty plain-text string. One answer only. See "Writing the options" |
| `answer` | one of `A`–`D` |
| `source` | the exact location in a supplied source: the book's **title** (as in the path's Books table, never the author alone), chapter or section, **printed page** (or rule or section number). Never a `.md` line number, never from memory. Its target must be taught on the day's page. The page shows it after a miss as "Re-read" |
| `why` | why the answer is right and why **each** distractor is wrong, naming each option by its text. Never by letter: the page shuffles the letters. The page shows it after a miss; Claude uses it when re-teaching |

Bank size: about 2.5 times `draw` per section. The default is **24 questions: 10 basic, 8 medium, 6 traps**. In a `traps` question, one distractor is the common misconception.

## Writing the options

The exam must not be passable by test-taking tricks.

- The four options of a question are about the same length (within about 25%) and the same grammatical form. Wrong options are full statements, not three-word throwaways.
- Each distractor is a real misconception or a near-miss from the source, something a learner who skimmed would believe.
- The right option is the strictly longest of its four in at most 40% of the bank's questions. `check-lesson.py` refuses a bank above that.
- At least half of the `medium` and `traps` questions carry a `code` snippet: read a C++ declaration and pick the matching UML or PlantUML, or read a PlantUML block and pick the C++ ownership, dependency or defect it implies. "What does <author> say" questions are for `basic` only.
- Do not balance `answer` letters by hand. The page shuffles every question, so the bank may keep any letter.

`check-lesson.py` refuses a bank that breaks a rule above (missing field, duplicate `id`, `answer` not in `options`, empty `source`, a `why` that cites an option by letter, a `code` that is not a string, the right option longest in over 40% of questions, fewer questions in a section than `draw` asks for) and says which question is wrong.

## Draw rule (done by the page)

For each section, in the order `basic`, `medium`, `traps`:

1. Count how often each question of the section has been shown in this browser (`shown` in `localStorage`).
2. Take the `draw[section]` questions with the lowest count; break ties at random.
3. Shuffle them within the section.

Questions are numbered `Q1`…`Qn` across sections. The options of each question are shuffled for every attempt, so the page's letters differ from the bank's. The bank may therefore keep its answers at any letter; `why` names options by text.

## Grading and the day gate (done by the page)

- A question is right only when the picked option is the bank's `answer`. Unanswered is wrong.
- **Passed means every drawn question right.** Anything below 100% is not passed.
- After Submit the page shows the score `x / n` and, for each wrong question, the option picked, the right option, `why` and `source` ("Re-read"). "New attempt" draws again, least-shown first.
- A day is open only when every earlier core day is passed. A locked page shows "Pass the Day <k> exam at 100% first" instead of the lesson.

## Progress in the browser

The page keeps progress in `localStorage` under `learn:<topic-slug>`: `{"passed": {"2": true}, "shown": {"d2-b03": 2}, "attempts": {"2": 3}}`. There is no `Progress.md` and no attempt log on disk. Claude never writes, edits or asks the developer to edit this record.

"Copy result for Claude" exports the last attempt:

```
LESSON <topic-slug> day <N> attempt <k> score <x>/<n> passed|not passed
shown: d2-b03 d2-b07 …
wrong d2-b07: picked "<text of the option picked>"
passed days: 2 3
```

Claude reads this block to re-teach (`exam-flow.md`) and, at the start of a session, to see where the developer stands. Progress stays in the one browser and profile it was made in; clearing site data resets it.
