# Templates for a learning topic

This directory holds the files `learning` copies (from this folder, next to the skill's `SKILL.md`; in Claude Code `${CLAUDE_PLUGIN_ROOT}/skills/learning/templates/`) into a topic folder when a path is approved (F1 step 4). It is skill documentation plus source files; the directory itself is not copied.

| Template | Copied to | Then |
|---|---|---|
| `lesson.html` | `<topic-dir>/Day<N>_<title-slug>.html`, once per day | substitute the placeholders in `../references/lesson-format.md` ("Filling the template"): the lesson body, the day's bank and the days list |
| `topic-README.md` | `<topic-dir>/README.md` | the learner's guide to every file in the folder; substitute the placeholders below |

Claude also writes `<topic-dir>/images/Day<D>_fig<n>.png` with `../scripts/crop-figure.sh` for the book figures a page shows. Nothing else goes into the topic folder for the path: no script, no progress file. The browser keeps progress (`../references/bank-format.md`, "Progress in the browser").

## `topic-README.md` placeholders

| Placeholder | Meaning |
|---|---|
| `@TOPIC_SLUG@` | the topic slug from `~/.agents/Learning/INDEX.md`, e.g. `uml-oop-design-cpp` |
| `@TOPIC_TITLE@` | the topic in words, as the path's title gives it, e.g. `UML design for OOP in C++` |
| `@PATH_FILE@` | the path's file name, e.g. `Path_2026-10-11.md` |
| `@EBOOK_DIR@` | the `ebooks:` folder on the topic's `INDEX.md` line |
| `@DAY_TABLE@` | a Markdown table, one row per day of the path: `\| Day \| Title \| Page \|`. Title is the day's title; Page is the day's file (`Day<N>_<title-slug>.html`), or exactly `not ready: source not supplied yet` for a day with no supplied source |

## Checks before telling the developer it is ready

```bash
grep -rn '@[A-Z_]*@' <topic-dir>/README.md        # must print nothing
python3 <skill-dir>/scripts/check-lesson.py <topic-dir>   # one "ok" line per page, exit 0
```

`check-lesson.py` finds leftover placeholders, a bank that breaks `bank-format.md`, a days list that differs between pages, a missing section, a citation with no References entry (or an entry never cited), a real-project section without a link, a missing image, and anything loaded from the web. Fix every `error:` line before handing over.

## Tests

`../tests/test_check_lesson.py` builds a 3-day topic from `lesson.html` in a temporary folder and runs the checker on it:

```bash
python3 -m unittest discover -s skills/learning/tests
python3 skills/learning/tests/test_check_lesson.py /tmp/fixture   # write the fixture topic to open in a browser
```
