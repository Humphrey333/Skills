# Lecture Format (path days)

Claude writes one lecture per path day, `<topic-dir>/Lectures/Day<N>_<title-slug>.md`, together with the day's bank (F1 step 4). `<title-slug>` is the bank's `title` in lower case, every run of other characters replaced by `-`, cut to 40 characters (`learn.py` computes the same name).

The lecture is what the developer learns from. They read it instead of the book pages, so it teaches the day in full: readable in about 40 minutes, leaving 20 for the exam. It is visible from the start, not hidden in `.learn/`.

**Correctness first.** Every point in the lecture traces to a supplied book (printed page, rule or section number) or an online page (URL). A point with no such source is not in the lecture: no `unverified, from training knowledge` claim appears in a lecture. Tell the developer which point was left out and why, and list its source in `<topic-dir>/Docs/REQUIRED_DOCS.md`.

## Sections, in order

```markdown
# Day <N> — <title>

## Purpose
The one thing this day makes clear, in one or two sentences.

## When you'd use it
1–3 lines in the learner's world (Jetson, GStreamer, MAVLink, drivers).

## Lesson
The taught content, foundations first, then best practice. Full sentences that explain, not a list of
page pointers. Every point ends with its marker: [1, p. 69], [2, rule 5.4, p. 61], [3] for a web page.
A quoted key sentence is in quotation marks with its marker. A diagram point cites its figure page:
[1, FIG p. 72], from the [FIG p.N] marker in the book's Markdown.

## In an embedded project
A worked example in the learner's world. A snippet is either taken from a source (with its marker) or
labelled "Own illustration of [1, p. 69] and [2, p. 127]"; every claim around it carries a marker.

## Traps
- <the misconception> → <what is true>. [n, p. X]

## Check yourself
2–4 questions to think about. They are not the bank's questions and give no bank answers.

## References
1. *Modeling Embedded Software*, 2nd ed. R. Halvorsen. Northfield Press, 2019. ISBN 978-0-00-000001-1.
   Used: Ch. 5, pp. 68–70.
2. *The Clean Diagram Rules*. T. Okafor. Northfield Press, 2016. ISBN 978-0-00-000002-8.
   Used: rule 5.4, p. 61.
3. "Abstract class", cppreference.com. https://en.cppreference.com/w/cpp/language/abstract_class
   (read 2026-11-28).
```

## Rules

- **Name the book by its title.** A References entry starts with the title in italics; edition, author(s), publisher, year and ISBN follow when the book's copyright page or an online catalogue page gives them. A field that neither gives is left out, never guessed. A web entry gives the page title, site, URL and the date read.
- Every marker `[n, …]` points to a References entry, and every entry is used at least once.
- Printed pages, rule or section numbers only, never `.md` line numbers. Figure pages only from the `[FIG p.N]` marker, never from memory.
- The Lesson covers every question target in the day's bank. A bank question whose point is not taught in the lecture means the lecture is incomplete: extend it from the question's `source`, or replace the question.
- One day's lecture may draw on several books; take each point from the source that explains it best.
- No `writing` pass (the skill runs none).
