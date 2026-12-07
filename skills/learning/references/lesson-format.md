# Lesson Page Format (path days)

Claude writes one self-contained offline file for the whole path, `<topic-dir>/index.html`, from `templates/lesson.html` (F1 step 4). Every day of the path lives inside that single file, switched by the side menu, Prev/Next buttons and `#day-<N>` links, so `localStorage` stays on one `file://` origin in every browser (including Firefox/Zen and Safari).

The page is what the developer learns from and is examined on. They read it instead of the book pages, so each day teaches the day in full: readable in about 40 minutes, leaving time for the short main-points exam at the bottom of a core day (intro and summary days have none). Lessons are static: text, cropped book figures, code panels, tables and callouts. No interactive diagrams and no `<script>` in any lesson body.

**Correctness first.** Every point on the page traces to a supplied book (printed page, rule or section number) or an online page (URL). A point with no such source is not on the page: no `unverified, from training knowledge` claim appears in a lesson. Tell the developer which point was left out and why, and list its source in `<topic-dir>/Docs/REQUIRED_DOCS.md`.

## Filling the template

Copy `templates/lesson.html` to `<topic-dir>/index.html` and replace every placeholder. Nothing else in the template changes (palette, script, layout); a change there goes into the skill's template, never into one topic.

| Placeholder | Value |
|---|---|
| `@TOPIC_SLUG@` | the topic slug from `~/.agents/Learning/INDEX.md`; also the key under which the browser keeps progress (`learn:<slug>`) |
| `@TOPIC_TITLE@` | the topic in words, as the path's title gives it |
| `@DAYS_JSON@` | the days list for the whole path: `[{"day": 1, "title": "…", "kind": "intro", "ready": true}, …]`. `kind` is `intro`, `core` or `summary`; `ready` is `false` for a day with no supplied source yet (the menu shows it as not ready) |
| `@BANKS_JSON@` | a JSON array of banks (`bank-format.md`), one entry for each `ready: true` day: a core day's flat main-points bank, or `{"day": N, "title": "…", "read": true}` for the intro and summary |
| `@LESSONS_BODY@` | one `<article class="day-lesson" data-day="<N>" hidden>…</article>` per `ready: true` day, each holding the sections of its kind below and its References |

Inside the two JSON blocks, write `</` as `<\/` so no text can end the `<script>` early. When a day's source arrives later, set its `ready` to `true` in `@DAYS_JSON@`, add its bank entry to `@BANKS_JSON@`, and add its `<article class="day-lesson" data-day="<N>" hidden>` to `@LESSONS_BODY@`.

## Building blocks

| Block | HTML |
|---|---|
| Section | `<section id="rules"><h2>Rules</h2> … </section>`; the page numbers the sections and lists them in the side menu |
| Citation | `<span class="cite">[1, p. 69]</span>`, for a code file `<span class="cite">[1, l. 143-157]</span>`, `<span class="cite">[2, rule 5.4, p. 61]</span>`, `<span class="cite">[1, p. 53, FIG p. 79]</span>`; several sources: `[1, p. 68; 3]` |
| Code panel | `<div class="code" data-file="src/sensor.hpp"><pre><code>…</code></pre></div>`; the page adds the file-name bar and a Copy button. Escape `<`, `>`, `&` in the code |
| Callout | `<div class="note"><p>…</p></div>`; a warning: `<div class="warn"><p>…</p></div>` |
| Table | a plain `<table>` with `<th>` header cells |
| Figure | see "Figures" |
| Inline code | `<code>gst_element_link()</code>` |

No inline `style=`, no `<script>`, no links that load anything (fonts, CSS, images) from the web; links the reader clicks (`<a href="https://…">`) are fine.

## Three kinds of day

A path is an intro day, then core days, then a summary day (5–7 days in all; a bigger topic is split into parts, each with its own intro and summary). The section `id` suffixes below are fixed (prefixed with `d<N>-`, e.g. `d1-what-you-will-learn`, `d2-purpose`): `check-lesson.py` looks for them. Every day ends with `<section id="d<N>-references">`.

### Intro day (Day 1, no exam)

| `id` suffix (`d<N>-…`) | Heading | What goes in |
|---|---|---|
| `what-you-will-learn` | What you will learn | The focus artifact (e.g. the UML class diagram) and why this path teaches it rather than the rest of the topic, with the evidence of real use. One line each on what is left out. |
| `where-it-is-used` | Where it is used | Real applications: the public projects whose files or docs use it, each with its URL. 1–3 lines in the learner's world (Jetson, GStreamer, MAVLink, drivers). |
| `what-you-need-first` | What you need first | Only the concepts the core days rely on, each briefly, each cited. |
| `how-the-days-build` | How the days build | One line per day of the path. |

### Core day (exam)

Core days take the focus artifact apart from basic to advanced, one part per day, in the order a reader meets it on a real diagram.

| `id` suffix (`d<N>-…`) | Heading | What goes in |
|---|---|---|
| `purpose` | Purpose | The one thing this day makes clear, in one or two sentences. |
| `on-the-diagram` | On the diagram | The element as it is drawn: notation, what each mark means, with the figure ("Figures" below). Full sentences that explain, not page pointers. |
| `rules` | Rules | The rules the notation must follow, each cited. |
| `best-practices` | Best practices | How practitioners use it well, and when to leave it out, each cited. |
| `in-a-real-project` | In a real project | The element in a real public project: name the project, link the file or page that shows it (`<a href="https://…">`, read <date>), and say what it shows there. A book case study counts when cited by page. Then the same element in the learner's world: a code panel taken from a source (cited) or labelled "Own illustration of [1, p. 69] and [4]". When the topic is the developer's own code, that code is the real project: write `<section id="in-a-real-project" data-source="our-code">`, cite the files by line, and add a public link where a public example of the same API was found and read (developer's choice, 2026-12-05). |
| `traps` | Traps | A list: the misconception → what is true, each cited. |
| `check-yourself` | Check yourself | 2–4 questions to think about. They are not the bank's questions and give no bank answers. |

The exam is not part of the `<article>`: the template shows it below the active day from `@BANKS_JSON@`.

### Summary day (last day, no exam)

| `id` suffix (`d<N>-…`) | Heading | What goes in |
|---|---|---|
| `what-you-learned` | What you learned | One short paragraph per core day, each point cited. |
| `rules-to-remember` | Rules to remember | A numbered list, each rule cited. |
| `best-practices` | Best practices | A numbered list, each cited. |
| `where-to-go-next` | Where to go next | What the path left out and, if the topic has another part, what Part <k+1> covers. |

### References (every day)

```html
<section id="d2-references">
<h2>References</h2>
<ol class="refs">
<li><i>Modeling Embedded Software</i>, 2nd ed. R. Halvorsen. Northfield Press, 2019. ISBN 978-0-00-000001-1. Used: Ch. 5, pp. 68–70.</li>
<li><i>The Clean Diagram Rules</i>. T. Okafor. Northfield Press, 2016. Used: rule 5.4, p. 61.</li>
<li>"Abstract class", cppreference.com. <a href="https://en.cppreference.com/w/cpp/language/abstract_class">https://en.cppreference.com/w/cpp/language/abstract_class</a> (read 2026-11-28).</li>
<li>"docs/architecture.md", the &lt;project&gt; repository, GitHub. <a href="https://github.com/&lt;org&gt;/&lt;repo&gt;/blob/&lt;commit&gt;/docs/architecture.md">…</a> (read 2026-11-29).</li>
</ol>
</section>
```

Entry `n` is the `n`-th `<li>` inside that day's References. A real-project entry links a fixed commit or release where the site allows it, so the page still shows the same thing later.

## Figures

A figure the lesson teaches from is shown as an image, cut from the book's own PDF. For each figure:

1. **Find the marker** next to its caption in the book's Markdown. The header line `> Source PDF: <path>` names the PDF. `[FIG p.N box x0,top,x1,bottom]` has a box: go on. `[FIG p.N]` has no box (a scanned page): show no image, cite `[n, FIG p.N]` only.
2. **Check the PDF.** It is on disk: go on. It is missing: show no image, cite `[n, FIG p.N]`, and add a `needed` row for that PDF to `<topic-dir>/Docs/REQUIRED_DOCS.md`.
3. **Crop it** with the skill's script (the installed skill folder, next to `templates/`), one run per box:
   `bash <skill-dir>/scripts/crop-figure.sh "<Source PDF>" <N> <x0,top,x1,bottom> <topic-dir>/images/Day<D>_fig<figure-number>.png`
   It runs `pdftoppm` inside bwrap and writes the PNG at mode 0600; the last line is `ok <path>`. Figure 4.1 becomes `fig4-1`; a caption with several boxes on its page gets `fig4-1a`, `fig4-1b`, top to bottom.
4. **Look at the PNG** (Read) before writing about it: it shows the whole figure and nothing else. What the lesson says about the figure comes from the image and the book's text, each cited.
5. **Show it** where the figure is taught (a core day's "On the diagram"), with the caption and the citation:

```html
<figure>
  <img src="images/Day4_fig4-1.png" alt="Figure 4.1 A sequence diagram for centralized control">
  <figcaption>Figure 4.1 A sequence diagram for centralized control. <span class="cite">[1, p. 53, FIG p. 79]</span></figcaption>
</figure>
```

Only book PDFs give images. A figure on a web page is cited by its URL and not saved. A figure is never redrawn (ASCII, SVG, PlantUML, Mermaid) from memory; a diagram of your own is labelled "Own illustration of [n, p. X]" like a snippet, and every element in it traces to that source.

## Rules

- **Name the book by its title.** A References entry starts with the title in `<i>`; edition, author(s), publisher, year and ISBN follow when the book's copyright page or an online catalogue page gives them. A field that neither gives is left out, never guessed. A web entry gives the page title, site, URL and the date read.
- Every citation `[n, …]` points to a References entry in that same day, and every entry in that day is cited at least once.
- Printed pages, rule or section numbers only, never `.md` line numbers. Figure pages only from the `[FIG p.N]` marker, never from memory.
- A core day teaches every question target in its bank. A real-project claim cites the project's own file or page by URL, never a description from memory. A bank question whose point is not taught in that day's lesson means the lesson is incomplete: extend it from the question's `source`, or replace the question.
- One day's lesson may draw on several books; take each point from the source that explains it best.
- After writing or changing `index.html`, run `python3 <skill-dir>/scripts/check-lesson.py <topic-dir>` and fix every `error:` line.
- No `writing` pass (the skill runs none).
