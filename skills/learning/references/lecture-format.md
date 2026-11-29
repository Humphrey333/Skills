# Lecture Format (path days)

Claude writes one lecture per path day, `<topic-dir>/Lectures/Day<N>_<title-slug>.md`, together with the day's bank (F1 step 4). `<title-slug>` is the bank's `title` in lower case, every run of other characters replaced by `-`, cut to 40 characters (`learn.py` computes the same name).

The lecture is what the developer learns from. They read it instead of the book pages, so it teaches the day in full: readable in about 40 minutes, leaving 20 for the exam (intro and summary days have none). It is visible from the start, not hidden in `.learn/`.

**Correctness first.** Every point in the lecture traces to a supplied book (printed page, rule or section number) or an online page (URL). A point with no such source is not in the lecture: no `unverified, from training knowledge` claim appears in a lecture. Tell the developer which point was left out and why, and list its source in `<topic-dir>/Docs/REQUIRED_DOCS.md`.

## Three kinds of day

A path is an intro day, then core days, then a summary day (5–7 days in all; a bigger topic is split into parts, each with its own intro and summary). Every day's lecture ends with the same References list.

### Intro day (Day 1, no exam)

```markdown
# Day 1 — <title>

## What you will learn
The focus artifact (e.g. the UML class diagram) and why this path teaches it rather than the rest of
the topic, with the evidence of real use [n]. One line each on what is left out.

## Where it is used
Real applications: the public projects whose files or docs use it, each with its URL [n]. 1–3 lines
in the learner's world (Jetson, GStreamer, MAVLink, drivers).

## What you need first
Only the concepts the core days rely on, each briefly, each with its marker.

## How the days build
One line per day of the path.

## References
```

### Core day (exam)

Core days take the focus artifact apart from basic to advanced, one part per day, in the order a reader meets it on a real diagram.

```markdown
# Day <N> — <title>

## Purpose
The one thing this day makes clear, in one or two sentences.

## On the diagram
The element as it is drawn: notation, what each mark means, with the figure image ("Figures" below)
[1, p. 53, FIG p. 79]. Full sentences that explain, not page pointers.

## Rules
The rules the notation must follow, each with its marker: [2, rule 5.4, p. 61].

## Best practices
How practitioners use it well, and when to leave it out, each with its marker.

## In a real project
The element in a real public project: name the project, link the file or page that shows it
(URL, read <date>), and say what it shows there [4]. A book case study counts when cited by page.
Then the same element in the learner's world: a snippet taken from a source (with its marker) or
labelled "Own illustration of [1, p. 69] and [4]".

## Traps
- <the misconception> → <what is true>. [n, p. X]

## Check yourself
2–4 questions to think about. They are not the bank's questions and give no bank answers.

## References
```

### Summary day (last day, no exam)

```markdown
# Day <N> — Summary: <topic>

## What you learned
One short paragraph per core day, each point with its marker.

## Rules to remember
A numbered list, each rule with its marker.

## Best practices
A numbered list, each with its marker.

## Where to go next
What the path left out and, if the topic has another part, what Part <k+1> covers.

## References
```

### References (every day)

```markdown
## References
1. *Modeling Embedded Software*, 2nd ed. R. Halvorsen. Northfield Press, 2019. ISBN 978-0-00-000001-1.
   Used: Ch. 5, pp. 68–70.
2. *The Clean Diagram Rules*. T. Okafor. Northfield Press, 2016. ISBN 978-0-00-000002-8.
   Used: rule 5.4, p. 61.
3. "Abstract class", cppreference.com. https://en.cppreference.com/w/cpp/language/abstract_class
   (read 2026-11-28).
4. "docs/architecture.md", the <project> repository, GitHub. https://github.com/<org>/<repo>/blob/<commit>/docs/architecture.md
   (read 2026-11-29).
```

A real-project entry links a fixed commit or release where the site allows it, so the page still shows the same thing later.

## Figures

A figure the lecture teaches from is shown as an image, cut from the book's own PDF. For each figure:

1. **Find the marker** next to its caption in the book's Markdown. The header line `> Source PDF: <path>` names the PDF. `[FIG p.N box x0,top,x1,bottom]` has a box: go on. `[FIG p.N]` has no box (a scanned page): show no image, cite `[n, FIG p.N]` only.
2. **Check the PDF.** It is on disk: go on. It is missing: show no image, cite `[n, FIG p.N]`, and add a `needed` row for that PDF to `<topic-dir>/Docs/REQUIRED_DOCS.md`.
3. **Crop it** with the skill's script (the installed skill folder, next to `templates/`), one run per box:
   `bash <skill-dir>/scripts/crop-figure.sh "<Source PDF>" <N> <x0,top,x1,bottom> <topic-dir>/Lectures/images/Day<D>_fig<figure-number>.png`
   It runs `pdftoppm` inside bwrap and writes the PNG at mode 0600; the last line is `ok <path>`. Figure 4.1 becomes `fig4-1`; a caption with several boxes on its page gets `fig4-1a`, `fig4-1b`, top to bottom.
4. **Look at the PNG** (Read) before writing about it: it shows the whole figure and nothing else. What the lecture says about the figure comes from the image and the book's text, each with its marker.
5. **Link it** where the figure is taught (a core day's "On the diagram"), the caption as alt text, then the citation on the next line:

```markdown
![Figure 4.1 A sequence diagram for centralized control](images/Day4_fig4-1.png)
*Figure 4.1 A sequence diagram for centralized control.* [1, p. 53, FIG p. 79]
```

Only book PDFs give images. A figure on a web page is cited by its URL and not saved. A figure is never redrawn (ASCII, PlantUML, Mermaid) from memory; a diagram of your own is labelled "Own illustration of [n, p. X]" like a snippet, and every element in it traces to that source.

## Rules

- **Name the book by its title.** A References entry starts with the title in italics; edition, author(s), publisher, year and ISBN follow when the book's copyright page or an online catalogue page gives them. A field that neither gives is left out, never guessed. A web entry gives the page title, site, URL and the date read.
- Every marker `[n, …]` points to a References entry, and every entry is used at least once.
- Printed pages, rule or section numbers only, never `.md` line numbers. Figure pages only from the `[FIG p.N]` marker, never from memory.
- A core day covers every question target in the day's bank. A real-project claim cites the project's own file or page by URL, never a description from memory. A bank question whose point is not taught in the lecture means the lecture is incomplete: extend it from the question's `source`, or replace the question.
- One day's lecture may draw on several books; take each point from the source that explains it best.
- No `writing` pass (the skill runs none).
