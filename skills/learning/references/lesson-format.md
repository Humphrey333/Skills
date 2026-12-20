# Lesson Page Format (path days)

Claude writes one self-contained offline file for the whole path, `<topic-dir>/index.html`, from `templates/lesson.html` (F1 step 4). Every day of the path lives inside that single file, switched by the side menu, Prev/Next buttons and `#day-<N>` links, so `localStorage` stays on one `file://` origin in every browser (including Firefox/Zen and Safari).

The page is what the developer learns from and is examined on. They read it instead of the book pages, so each day teaches the day in full: readable in about 40 minutes, leaving time for the short main-points exam at the bottom of a core day (intro and summary days have none). Lessons are static: Vietnamese prose, inline `<svg>` diagrams, cropped book figures, small per-paragraph term boxes, code panels, tables and callouts. No interactive diagrams and no `<script>` in any lesson body.

**Correctness first.** Every point on the page — including every node in an inline `<svg>` diagram and every line in a `.term-box` — traces to a supplied book (printed page, rule or section number), a code file (line range), or an online page (URL). A point with no such source is not on the page: no `unverified, from training knowledge` claim appears in a lesson. Tell the developer which point was left out and why, and list its source in `<topic-dir>/Docs/REQUIRED_DOCS.md`.

## Language and writing contract

Every day inside `index.html` follows these five rules:

1. **Vietnamese prose, English technical terms.** Write all prose, headings (`<h2>`, `<h3>`), diagram labels, term boxes, and exam text in Vietnamese. Keep common English technical terms, identifiers, flags, and tool names as-is (e.g., `task hash`, `sstate`, `do_compile()`, `RECIPE_SYSROOT`, `DMABUF`, `NVMM`, `V4L2`, `zero-copy`, `BitBake`, `eBPF`, `Pad`, `Caps`, `class diagram`). Keep HTML section `id` attributes fixed in ASCII English (`d<N>-<sec>`) so `check-lesson.py` validates them.
2. **Basic to advanced, no metaphors.** Build each concept directly from foundation (what mechanism exists, what input it takes, what output it produces) to advanced detail (real code, edge cases, traps). Explain mechanics directly through cause-and-effect. Never use metaphors or real-world analogies (no "giống như nhà kho / chìa khóa tủ / dấu vân tay / nhà bếp").
3. **Core point first, details second.** State the core point of a section or code trace in 1–2 sentences *before* listing steps, flags, or variables (for example: explain first that BitBake hashes the expanded body of `do_compile()` and every referenced variable to decide whether `sstate` matches; only then trace what `do_compile()` copies or packs).
4. **No dense multi-step paragraphs.** Whenever a passage describes a pipeline, a sequence of 4+ steps, a file/data transformation, or dependencies among variables/components, draw it as an inline `<svg>` diagram (`<figure class="diagram">`) followed by short numbered steps or a table tied directly to the core point. Never chain 4+ shell steps or variable paths into one semicolon-packed paragraph.
5. **Small term box right after the paragraph that mentions it.** Whenever a paragraph first introduces a term, variable, or tool that may be new or hard for an embedded engineer new to this topic, place a `<div class="term-box">` directly after that `<p>` (see "Term box" below). Do not add a term box for basics the learner already knows (C/C++ pointers, `for` loops, basic shell commands).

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
| Section | `<section id="d2-rules"><h2>Các quy tắc</h2> … </section>`; the `id` is fixed `d<N>-<sec>` ASCII English, the `<h2>` is Vietnamese; the page numbers the sections and lists them in the side menu |
| Citation | `<span class="cite">[1, p. 69]</span>`, for a code file `<span class="cite">[1, l. 143-157]</span>`, `<span class="cite">[2, rule 5.4, p. 61]</span>`, `<span class="cite">[1, p. 53, FIG p. 79]</span>`; several sources: `[1, p. 68; 3]` |
| Term box | `<div class="term-box">` placed directly after the `<p>` that introduces the term (see "Term box" below) |
| Flow / concept diagram | `<figure class="diagram"><svg viewBox="0 0 W H">…</svg><figcaption>…</figcaption></figure>` (see "Inline SVG diagrams" below) |
| Book figure | `<figure><img src="images/…"><figcaption>…</figcaption></figure>` (see "Book figures" below) |
| Code panel | `<div class="code" data-file="src/sensor.hpp"><pre><code>…</code></pre></div>`; the page adds the file-name bar and a Copy button. Escape `<`, `>`, `&` in the code. Never use a code panel for ASCII art diagrams |
| Callout | `<div class="note"><p>…</p></div>`; a warning: `<div class="warn"><p>…</p></div>` |
| Table | a plain `<table>` with `<th>` header cells |
| Inline code | `<code>gst_element_link()</code>` |

No inline `style=`, no `<script>`, no links that load anything (fonts, CSS, images) from the web; links the reader clicks (`<a href="https://…">`) are fine.

## Term box

Place one compact `<div class="term-box">` immediately below the `<p>` that first mentions a term, tool, or mechanism that is new or difficult for this learner (embedded C/C++/Jetson engineer). Keep each field to 1–2 direct Vietnamese sentences (no metaphors), keeping English technical terms, with a `<span class="cite">` on every fact:

```html
<div class="term-box">
  <p class="term-name">task hash (signature)</p>
  <dl>
    <dt>Là gì</dt><dd>Mã băm mà BitBake tính cho mỗi task trước khi chạy <span class="cite">[1, p. 42]</span>.</dd>
    <dt>Làm gì</dt><dd>Gộp thân lệnh đã mở rộng, giá trị các biến tham chiếu và các input được theo dõi để phát hiện thay đổi <span class="cite">[1, pp. 43–44]</span>.</dd>
    <dt>Giải quyết vấn đề gì</dt><dd>Giúp <code>sstate</code> tái sử dụng kết quả build cũ trong vài giây thay vì chạy lại recipe không đổi <span class="cite">[1, pp. 42, 45]</span>.</dd>
  </dl>
</div>
```

Every `.term-box` must contain the three exact `<dt>` labels (`Là gì`, `Làm gì`, `Giải quyết vấn đề gì`) and at least one `<span class="cite">`. Every core day needs at least one `.term-box` (`check-lesson.py` enforces both).

## Inline SVG diagrams

Use a static inline `<svg>` inside `<figure class="diagram">` whenever explaining a flow, pipeline, data/file path, state transition, or relationship between terms from cited text or code. Every core day must include at least one visual `<figure>` (an inline `<svg>` diagram or a cropped book `<img>`).

Rules for inline `<svg>`:
- Always set `viewBox="0 0 W H"` (so it scales cleanly on any screen) and `role="img"` + `aria-label="…"`.
- Use ONLY the template's semantic SVG classes — no inline `style=`, no hardcoded hex colors, no `<script>`, no external `href`:
  - Boxes: `class="svg-box"` (neutral), `class="svg-accent"` (key mechanism / tracked / hit), `class="svg-warn"` (trap / untracked / miss).
  - Text: `class="svg-title"` (box title, 13px bold), `class="svg-text"` (body line, 12px), `class="svg-sub"` (caption/note line, 11px muted).
  - Arrows: `class="svg-arrow"` + `marker-end="url(#d<N>-arr-1)"` (normal flow), `class="svg-arrow-warn"` + `marker-end="url(#d<N>-arr-warn-1)"` (untracked/trap path), using arrowhead `<path class="svg-head">` / `<path class="svg-head-warn">`.
- Because all days live in one `index.html`, prefix every `<defs>` marker `id` with the day and diagram index (e.g., `d3-arr-1`, `d3-arr-warn-1`, `d3-arr-2`) so IDs never collide across days.
- Label `<figcaption>` with `Minh họa từ <span class="cite">[n, …]</span>: …`. Every node, label, and arrow must trace to that cited source — never invent unverified steps.

```html
<figure class="diagram">
  <svg viewBox="0 0 720 210" role="img" aria-label="Luồng tính task hash trước khi chạy do_compile()">
    <defs>
      <marker id="d3-arr-1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
        <path d="M0,1 L10,5 L0,9 z" class="svg-head"/>
      </marker>
      <marker id="d3-arr-warn-1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
        <path d="M0,1 L10,5 L0,9 z" class="svg-head-warn"/>
      </marker>
    </defs>
    <rect x="16" y="20" width="230" height="74" rx="8" class="svg-accent"/>
    <text x="28" y="42" class="svg-title">Đầu vào vào task hash</text>
    <text x="28" y="61" class="svg-text">1. Thân do_compile() đã mở rộng</text>
    <text x="28" y="79" class="svg-text">2. Giá trị biến tham chiếu + DEPENDS</text>

    <rect x="16" y="118" width="230" height="66" rx="8" class="svg-warn"/>
    <text x="28" y="140" class="svg-title">Không vào task hash mặc định</text>
    <text x="28" y="159" class="svg-text">Nội dung file sau biến đường dẫn</text>
    <text x="28" y="175" class="svg-sub">(trừ khi khai báo file-checksums)</text>

    <rect x="296" y="44" width="160" height="58" rx="8" class="svg-accent"/>
    <text x="376" y="68" text-anchor="middle" class="svg-title">task hash</text>
    <text x="376" y="86" text-anchor="middle" class="svg-sub">Tra cứu sstate cache</text>

    <rect x="506" y="20" width="198" height="56" rx="8" class="svg-accent"/>
    <text x="605" y="43" text-anchor="middle" class="svg-title">Khớp sstate</text>
    <text x="605" y="61" text-anchor="middle" class="svg-text">Dùng lại output (vài giây)</text>

    <rect x="506" y="96" width="198" height="56" rx="8" class="svg-box"/>
    <text x="605" y="119" text-anchor="middle" class="svg-title">Không khớp</text>
    <text x="605" y="137" text-anchor="middle" class="svg-text">Chạy do_compile() và lưu cache</text>

    <path d="M246,57 L294,68" class="svg-arrow" marker-end="url(#d3-arr-1)"/>
    <path d="M246,148 L294,88" class="svg-arrow-warn" marker-end="url(#d3-arr-warn-1)"/>
    <path d="M456,64 L504,48" class="svg-arrow" marker-end="url(#d3-arr-1)"/>
    <path d="M456,84 L504,122" class="svg-arrow" marker-end="url(#d3-arr-1)"/>
  </svg>
  <figcaption>Minh họa từ <span class="cite">[1, pp. 42–45]</span>: các đầu vào đi vào <code>task hash</code> và quyết định dùng lại <code>sstate</code> hay chạy lại <code>do_compile()</code>.</figcaption>
</figure>
```

## Three kinds of day

A path is an intro day, then core days, then a summary day (5–7 days in all; a bigger topic is split into parts, each with its own intro and summary). The section `id` suffixes below are fixed ASCII English (prefixed with `d<N>-`, e.g. `d1-what-you-will-learn`, `d2-purpose`): `check-lesson.py` looks for them; write the visible `<h2>` headings in Vietnamese (suggested headings shown below). Every day ends with `<section id="d<N>-references">`.

### Intro day (Day 1, no exam)

| `id` suffix (`d<N>-…`) | Heading (`<h2>`) | What goes in |
|---|---|---|
| `what-you-will-learn` | Bạn sẽ học gì | The focus artifact (e.g. the UML class diagram or BitBake recipe/task hash) and why this path teaches it rather than the rest of the topic, with the evidence of real use. One line each on what is left out. |
| `where-it-is-used` | Dùng ở đâu trong thực tế | Real applications: the public projects whose files or docs use it, each with its URL. 1–3 lines in the learner's world (Jetson, GStreamer, MAVLink, drivers). |
| `what-you-need-first` | Kiến thức nền cần có | Only the concepts the core days rely on, from basic up, each briefly cited, with a `.term-box` for any unfamiliar term. |
| `how-the-days-build` | Lộ trình các ngày | One line per day of the path (basic to advanced). |

### Core day (exam)

Core days take the focus artifact apart from basic to advanced, one part per day, in the order a reader meets the parts in practice.

| `id` suffix (`d<N>-…`) | Heading (`<h2>`) | What goes in |
|---|---|---|
| `purpose` | Mục tiêu bài học | The one core point this day makes clear, in 1–2 direct Vietnamese sentences (no metaphors). |
| `on-the-diagram` | Cơ chế và sơ đồ | Start with the core point and basic mechanism, then progress to advanced detail. Visualize the structure, flow, or term relationships with an inline `<svg>` diagram (`<figure class="diagram">`) and/or a cropped book figure (`<img>`). Put a `.term-box` directly after each paragraph introducing a new/hard term. Full explanations, never page pointers. |
| `rules` | Các quy tắc | The rules the artifact/mechanism must follow, each cited. |
| `best-practices` | Thực hành tốt | How practitioners apply it well, and when to leave it out, each cited. |
| `in-a-real-project` | Trong dự án thực tế | The concept in a real public project: name the project, link the file or page (`<a href="https://…">`, đọc ngày `<date>`), state the core point of what the code proves *first*, and visualize any 4+ step pipeline or variable flow with an inline `<svg>` diagram + concise step list/table (never a semicolon-packed variable wall). A book case study counts when cited by page. Then a short example in the learner's world: cited code panel or labelled `"Minh họa từ [1, p. 69] và [4]"`. When the topic is the developer's own code, that code is the real project: write `<section id="d<N>-in-a-real-project" data-source="our-code">`, cite the files by line, and add a public link where a public example of the same API was found and read (developer's choice, 2026-12-05). |
| `traps` | Bẫy hay gặp | A list: hiểu nhầm thường gặp → sự thật kỹ thuật, each cited. |
| `check-yourself` | Tự kiểm tra | 2–4 questions to think about in Vietnamese. They are not the bank's questions and give no bank answers. |

The exam is not part of the `<article>`: the template shows it below the active day from `@BANKS_JSON@`.

### Summary day (last day, no exam)

| `id` suffix (`d<N>-…`) | Heading (`<h2>`) | What goes in |
|---|---|---|
| `what-you-learned` | Tổng hợp kiến thức | One short paragraph per core day, each point cited. |
| `rules-to-remember` | Quy tắc cần nhớ | A numbered list, each rule cited. |
| `best-practices` | Thực hành tốt | A numbered list, each cited. |
| `where-to-go-next` | Bước tiếp theo | What the path left out and, if the topic has another part, what Part `<k+1>` covers. |

### References (every day)

```html
<section id="d2-references">
<h2>Tài liệu tham khảo</h2>
<ol class="refs">
<li><i>Modeling Embedded Software</i>, 2nd ed. R. Halvorsen. Northfield Press, 2019. ISBN 978-0-00-000001-1. Used: Ch. 5, pp. 68–70.</li>
<li><i>The Clean Diagram Rules</i>. T. Okafor. Northfield Press, 2016. Used: rule 5.4, p. 61.</li>
<li>"Abstract class", cppreference.com. <a href="https://en.cppreference.com/w/cpp/language/abstract_class">https://en.cppreference.com/w/cpp/language/abstract_class</a> (đọc 2026-11-28).</li>
<li>"docs/architecture.md", the &lt;project&gt; repository, GitHub. <a href="https://github.com/&lt;org&gt;/&lt;repo&gt;/blob/&lt;commit&gt;/docs/architecture.md">…</a> (đọc 2026-11-29).</li>
</ol>
</section>
```

Entry `n` is the `n`-th `<li>` inside that day's References. A real-project entry links a fixed commit or release where the site allows it, so the page still shows the same thing later.

## Book figures

A figure from a supplied book is shown as a cropped image from the book's own PDF — never redrawn from memory as SVG or ASCII. For each book figure:

1. **Find the marker** next to its caption in the book's Markdown. The header line `> Source PDF: <path>` names the PDF. `[FIG p.N box x0,top,x1,bottom]` has a box: go on. `[FIG p.N]` has no box (a scanned page): show no image, cite `[n, FIG p.N]` only.
2. **Check the PDF.** It is on disk: go on. It is missing: show no image, cite `[n, FIG p.N]`, and add a `needed` row for that PDF to `<topic-dir>/Docs/REQUIRED_DOCS.md`.
3. **Crop it** with the skill's script (the installed skill folder, next to `templates/`), one run per box:
   `bash <skill-dir>/scripts/crop-figure.sh "<Source PDF>" <N> <x0,top,x1,bottom> <topic-dir>/images/Day<D>_fig<figure-number>.png`
   It runs `pdftoppm` inside bwrap and writes the PNG at mode 0600; the last line is `ok <path>`. Figure 4.1 becomes `fig4-1`; a caption with several boxes on its page gets `fig4-1a`, `fig4-1b`, top to bottom.
4. **Look at the PNG** (Read) before writing about it: it shows the whole figure and nothing else. What the lesson says about the figure comes from the image and the book's text, each cited.
5. **Show it** where the figure is taught (a core day's `on-the-diagram`), with the caption and the citation:

```html
<figure>
  <img src="images/Day4_fig4-1.png" alt="Figure 4.1 A sequence diagram for centralized control">
  <figcaption>Figure 4.1 A sequence diagram for centralized control. <span class="cite">[1, p. 53, FIG p. 79]</span></figcaption>
</figure>
```

Boundary between book figures and inline SVG diagrams:
- **Book figure (`[FIG p.N]` / `[FIG p.N box …]`)**: crop from the book's PDF only. If the PDF is missing or has no box, cite `[n, FIG p.N]` only and never redraw that book figure (no SVG, no ASCII, no saved web image).
- **Cited text/code flow, pipeline, or term relationship**: draw as an inline `<svg>` inside `<figure class="diagram">` labelled `Minh họa từ [n, …]` where every node and edge traces directly to that cited text or code.

## Rules

- **Name the book by its title.** A References entry starts with the title in `<i>`; edition, author(s), publisher, year and ISBN follow when the book's copyright page or an online catalogue page gives them. A field that neither gives is left out, never guessed. A web entry gives the page title, site, URL and the date read.
- Every citation `[n, …]` points to a References entry in that same day, and every entry in that day is cited at least once.
- Printed pages, rule or section numbers only, never `.md` line numbers. Figure pages only from the `[FIG p.N]` marker, never from memory.
- A core day teaches every question target in its bank. A real-project claim cites the project's own file or page by URL, never a description from memory. A bank question whose point is not taught in that day's lesson means the lesson is incomplete: extend it from the question's `source`, or replace the question.
- One day's lesson may draw on several books; take each point from the source that explains it best.
- After writing or changing `index.html`, run `python3 <skill-dir>/scripts/check-lesson.py <topic-dir>` and fix every `error:` line.
- No `writing` pass (the skill runs none).
