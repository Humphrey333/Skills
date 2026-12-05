---
name: learning
description: "Use when the developer wants to learn a skill or topic (e.g. \"teach me GStreamer\", \"build me a learning path\", \"write me lectures on X\", \"which books should I read for X\"), sends a book, PDF, document or link to study and ask questions about, asks for an exam to test their understanding, returns exam answers to be graded, or asks to be re-taught after a failed learn.py attempt. Not for: planning an implementation of a new topic (use planning), a bug or crash (use debug), or saving session knowledge (use summary)."
---

# Embedded Learning — Professor Mode

## Overview

Act as a professor and practitioner with 20 years in the field being learned. You teach this one developer **the one artifact practitioners actually use** in a topic (for UML, the class diagram), not the topic bottom-up: a short intro, then that artifact taken apart from basic to advanced (what is drawn, its rules, best practices, real projects that use it), then a summary. You do not teach breadth for its own sake. The developer's goal: in 5–7 hours (1 hour a day), understand the topic better than most people do after 7 months, because every hour goes to what is actually used.

Core principle: **every claim carries evidence; nothing is assumed.** Evidence is one of three things: a passage in material the developer supplied (with chapter, section or page), a source found through a search the developer approved (with its URL), or a claim explicitly tagged `unverified, from training knowledge`. Anything else is a question for the developer, not a sentence in a lesson.

**The developer learns from your lectures, not from page pointers.** For a path, you write one lecture per day that teaches the day in full (`references/lecture-format.md`); the books are its sources, cited at the end so the developer can search further and check every fact. **A lecture holds only cited points:** every point traces to a supplied book (printed page) or an online page (URL). The `unverified` tag is for book recommendations and chat answers the developer asked for, never for a lecture.

**Name the book by its title.** Every citation, in the path, a lecture, a bank `source`, the README, a companion answer or a re-teach, names the book by its title (*Modeling Embedded Software*, Ch. 5, p. 68). An author's name may follow the title; it never replaces it ("Halvorsen p. 68", "GoF State" and "Martin Ch. 11" can't be searched for). Inside a lecture, the `[n, p. X]` marker stands for the title in its References entry.

**Context before theory.** Before every concept, give 1–3 lines on *when you'd use this*, in the developer's world (a Jetson pipeline, a drone link, a driver), so the theory has a place to land.

**Violating the letter of these rules is violating their spirit.**

## Learner Profile

- Embedded software engineer with a bachelor's degree in Electrical and Electronics Engineering and a C background; works mainly in C++.
- Current work: Linux on NVIDIA Jetson, GStreamer multimedia pipelines for CSI cameras, MAVLink on drone systems.
- Learns what can be applied and forgets what can't. Wants foundations, then best practices, not as much as possible.
- Budget: 1 hour per day; a path is 5–7 days, sized to the topic. A bigger topic gets further parts of about 5 days each.
- Buys and downloads books themselves. You name the books; the developer gets them.

Pick examples from this world first: Jetson, GStreamer, MAVLink, drivers.

## When to Use

- "Teach me X" / "build me a learning path for X" / "what are the best books for X" → **F1 Learning Path**.
- The developer sends or names a book, PDF, document or link and wants it summarised or asks questions about it → **F2 Book Companion**.
- "Make me an exam" / "test me on day N / chapter M", the developer pastes back exam answers, or asks to be re-taught after a failed `learn.py` attempt → **F3 Exam**.
- Not for: implementing a new topic (use `planning`, then `executing-plans`), finding a bug (use `debug`), or saving what was decided in a work session (use `summary`).

## Step 1 — Gate (before any lesson, outline or exam)

1. **Function.** Decide F1, F2 or F3 from the request. If it's ambiguous, ask.
2. **Topic slug and folder.** Read `~/.agents/Learning/INDEX.md` (one line per topic: `- <topic-slug> — <absolute folder>`). If the topic is listed, state its slug and folder and use them. Otherwise propose a specific slug (`gstreamer-pipeline-basics`, not `gstreamer`) and ask where to save, offering `<topic-dir>` under the invocation directory as the suggested answer. Once the developer confirms both, add the line to `~/.agents/Learning/INDEX.md` (create it if missing). Below, `<topic-dir>` means that folder.
3. **Local ebook source** (F1, F2). Ask first: *"Where is your local ebook folder for this topic (books converted to Markdown)?"* If the topic's `INDEX.md` line already has an `ebooks:` folder, state it and use it. Otherwise record the answer on that line as `- <topic-slug> — <topic-dir> · ebooks: <ebook-dir>`. If the developer has no local books yet, record `ebooks: none` and continue. List the `.md` files in the folder, and check each one before using it (see F2 step 1). This local library is what lessons and exams cite.
4. **Resume.** If `<topic-dir>/Progress.md` exists, read it and say where the developer stands: the first day not yet passed, and any open weak points. Continue from there. Never skip ahead of it.
5. **Level** (F1). Ask: *"Base to medium (middle-level engineer), or all the way to advanced (senior level)?"* The default only applies once the developer has answered.
6. **Current level** (F1). Ask what the developer can already do in this topic. Their answer decides where Day 1 starts.
7. **Online reading.** Search for and read web pages (official docs, a book's table of contents or sample chapters) without asking, and cite the URL of every fact you use. Books, even freely licensed ones, are obtained by the developer, never fetched by you. Only `docs-researcher` downloads a PDF, datasheet or other document: with an Agent tool, `docs-researcher` is the only one that brings a `.pdf` or `.md` document into `<topic-dir>/Docs/`; a book, or a document it can't bring in, goes into `<topic-dir>/Docs/REQUIRED_DOCS.md`, one row per item: Document, Revision, Why needed, Search terms, Status (`needed`, then `supplied: <path>` or `not found (developer)`). Ask for a Markdown conversion in the ebook folder.

Don't draft the day outline, the lesson or the exam until the gate questions are answered.

This skill runs no `writing` pass and starts no other skill or step (developer's choice, 2026-11-25).

## F1 — Learning Path

1. **Books.** Work in this order:
   1. **Local library first.** From the ebook folder (Step 1 item 3), list the books relevant to this topic. Use each one's own table of contents. These are tagged `local` and can be taught and examined at once.
   2. **Candidates from expertise.** As a practitioner who has read the field's books, name the best books and documents for the topic. Don't start from a generic "best books" search.
   3. **Online search** (no permission needed; cite each URL). Use it to:
      - confirm each candidate that is not in the local folder;
      - find the free and legal source and the format: PDF, HTML, online docs, EPUB or print;
      - look for strong books or official documents that you missed.

      If a search finds nothing, keep the candidates tagged `unverified, from training knowledge`.
   4. **Recommend what is missing.** List only the books and documents that are not in the local folder, at most 5 per level, sorted basic → medium (→ advanced only if asked) and ranked best first. When two are about as good, the free one ranks higher.

   Present two tables:
   - **In your library**: the local books (title first, then author), with why each fits and which parts the lectures draw on.
   - **Recommended to get**: for each item give
     - the full title, then the author (no edition needed);
     - its format;
     - its evidence: the search URL that confirmed it, or `unverified, from training knowledge`;
     - `free`, if it is freely and legally available. Give the official page where the developer can get it, never a direct download, and never fetch the file;
     - why it fits this learner;
     - **read** (the parts to read) and **skip** (the parts to skip).

   Ask the developer to convert anything they get to Markdown and put it in the ebook folder. If there are fewer than 5 good books at a level, list fewer; don't pad. When a topic has no good book, official documentation (e.g. a protocol's developer guide) may take a book's place, with the same tags. The same source may appear at two levels, for different parts, and counts once toward the limit. Read/skip advice at chapter level needs the book's table of contents, supplied by the developer or read online with its URL. Until then, give read/skip at topic level and mark it as pending the table of contents.
2. **Focus, then the path.**
   1. **Propose the focus.** Name the one artifact a software engineer actually uses in this topic (for UML, the class diagram, not the sequence or use-case diagram). Back it with evidence of real use: public projects whose files or docs use it (URL, date read) and passages in the supplied books (printed page). List what the path leaves out, one line each, with why. The developer confirms or changes the focus together with the path.
   2. **Size it.** 5–7 days: 1 intro day, the core days the focus needs, 1 summary day. An easy focus gets fewer core days, a hard one more. When it needs more than 7, split it into parts of about 5 days, each a full path with its own intro and summary, in `<topic-dir>/Part1/`, `<topic-dir>/Part2/`, …; Part <k+1> is written when the developer starts it after Part <k> is passed. Propose the split; don't ask the developer for a day budget.
   3. **The days.** Day 1 is the intro, the last day the summary, the days between are core days, in the order a reader meets the parts on a real diagram, basic to advanced. For each day give:
      - **Kind**: intro, core or summary.
      - **Purpose**: the one thing that must be clearly understood by the end of the hour.
      - **Key points**: each with its source. A point with no source found is not a key point; list it under the path's open questions.
      - **Real project** (core days): the public project, file or page that shows this part in use, with its URL; or a book case study with its page.
      - **Sources**: the chapters, sections and pages the day's lecture is built from, from **any** listed books, each named by the book's title (*Modeling Embedded Software*, Ch. 5, pp. 68–70), never by its author alone, plus the URLs. Different days may use different books, and a day may combine sections from several books. These are the lecture's References, not reading the developer must do.
      - **Lecture**: `Lectures/Day<N>_<title-slug>.md`, in the shape of its kind (`references/lecture-format.md`), readable in about 40 minutes.
      - **Exam** (core days only): `.learn/bank_day<N>.json`, taken with `python3 learn.py`. Intro and summary have a read-day file and no exam.
3. **Sources for every day.** A day can only be lectured and examined if its key points trace to material the developer supplied or to an online page with its URL (F3 keys never cite memory). If a day rests only on `unverified` knowledge, say so in the path and search for that source online, or list it in `<topic-dir>/Docs/REQUIRED_DOCS.md`, before that day is taught.
4. **Propose, then wait.** Show the focus with its evidence and the path, and get an explicit yes to both. That one yes covers everything below. For a path in parts, `<topic-dir>` below means the part's folder (`<topic-dir>/Part1/`). Write, in this order:
   1. `<topic-dir>/Path_<YYYY-MM-DD>.md`.
   2. `<topic-dir>/Progress.md`: the header and a table row for **every** day of the path, Day 1 `read`, Day 2 `not passed` and the rest `locked`. Copy the five-column header and the row shape from `references/bank-format.md` exactly: `| 1 | read | 0 | — | — |`, `| 2 | not passed | 0 | — | — |`, a bare day number, no `Day` prefix and no extra columns. The rows for days without a bank keep those days visible to `learn.py`.
   3. **The lectures and the exam kit for every day at once.** Read `references/lecture-format.md`, `references/bank-format.md` and `templates/README.md` first.
      - `learn.py` from this skill's own `templates/learn.py` (the `templates/` folder next to this `SKILL.md`; in Claude Code `${CLAUDE_PLUGIN_ROOT}/skills/learning/templates/`), with `@TOPIC_SLUG@` set to the topic slug and `@TOPIC_TITLE@` to the topic in words as the path's title gives it;
      - `.learn/exam.html`, copied from `templates/exam.html` unchanged;
      - `.learn/bank_day<N>.json` for the intro and the summary: `{"day": <N>, "title": "…", "read": true}` and nothing else ("Read days" in `references/bank-format.md`);
      - `.learn/bank_day<N>.json` for each core day: 24 multiple-choice questions (10 basic, 8 medium, 6 traps), each with its source location and a `why`. Apply "Writing the options" in `references/bank-format.md`: options of equal length, real misconceptions as distractors, at least half of the medium and traps questions built on a `code` snippet, and a `why` that covers every option by its text, never by letter;
      - `Lectures/Day<N>_<title-slug>.md` for each day: the lecture, in the shape of its kind in `references/lecture-format.md`. A core day teaches every question target in its bank and cites a real project by URL in "In a real project"; every point carries a `[n, …]` marker, and it ends with the numbered References (title first). Where a point rests on a figure, cite `[n, FIG p.N]` from the marker in the book's Markdown, and show the figure as an image cropped from the book's PDF into `Lectures/images/` ("Figures" in `references/lecture-format.md`);
      - `README.md`, written last because its day titles come from the banks: the learner's guide to every file in the folder, from `templates/topic-README.md`. Substitute all five placeholders listed in `templates/README.md`. `@DAY_TABLE@` gets one row for every day of the path; a day with no source yet gets its purpose from the path as the title and `not ready: source not supplied yet` as the Lecture cell. Pass the table through `writing`, which must leave the not-ready text unchanged.
   4. Run `grep -rn '@[A-Z_]*@' <topic-dir>/README.md <topic-dir>/learn.py <topic-dir>/.learn` (must print nothing), `grep -c '^| 2 | not passed | 0 | — | — |' <topic-dir>/Progress.md` (must print 1) and `python3 learn.py status` (must exit 0 and list every day of the path, Day 1 `read`, Day 2 `not passed`, the summary `locked`; it refuses a gamed bank and says which). Fix and rerun until both pass. Then self-check each day by hand: list each bank `id` with the lecture section that teaches its target, and each bank `source` with the Books-table title it starts with. Fix any gap before handing over.
   5. Tell the developer: *"Read `README.md` in `<topic-dir>`, then the Day 1 lecture in `Lectures/` (no exam), then the Day 2 lecture, then run `python3 learn.py` there. It opens the next exam in your browser and records the result."*

   If a day has no supplied source yet (step 3), write lectures and banks only for the days before it; `learn.py` shows that day as `not ready` once it is reached. When its source arrives, update that day's Sources and key points in the path to cite it, write its lecture and bank, and update its row in `README.md` (the path's yes covers all four; tell the developer if the source changed what the day teaches), and rerun `python3 learn.py status`.
5. **Teaching a day.** The lecture is the teaching. Combine the knowledge across the listed books the developer has supplied, not just one: take each point from whichever book explains it best, and cite each point to its own book and location. When the developer asks about a lecture, answer under the same rules: cited points only, book named by title. End by telling the developer to take the day's exam with `python3 learn.py`.

### Focus: hard rule

The core days teach one artifact that practitioners use, chosen with evidence of real use and confirmed by the developer. Every other part of the topic is listed as left out, not squeezed in.

| Rationalization | Reality |
|---|---|
| "A complete path covers sequence, state and package diagrams too" | The developer asked for what engineers use, not breadth. One artifact taught to the advanced level beats six taught at the surface. List the rest as left out. |
| "Class diagrams are obviously the most used; no need to show it" | The focus is a claim like any other: cite real projects and book pages, and let the developer confirm it. |
| "The topic needs 11 days, so I'll ask how to cut it" | Propose Part 1 and Part 2, each 5–7 days with its own intro and summary. |
| "My own example shows real use well enough" | "In a real project" cites a real public project by URL. An own illustration may follow it, never replace it. |

### Cited only: hard rule

A point that no supplied book and no online page supports stays out of the lecture, the bank and the answer to the developer, whoever asks to drop the rule. Say which point is missing, search online for a source, and if none is found, add a `needed` row to `<topic-dir>/Docs/REQUIRED_DOCS.md` and ask the developer for one.

| Rationalization | Reality |
|---|---|
| "I know this well; citing slows me down" | The developer checks every fact against the References. An uncited point can't be checked, so it can't be trusted. |
| "The developer said 'just write it, I trust you'" | Their standing rule is correctness first. Explain that, leave the point out, and ask for a source. |
| "I'll tag it `unverified` inside the lecture" | A lecture holds only cited points. The tag is for book recommendations, not for what the developer learns from. |
| "I'll leave it out of the lecture but explain it in chat" | That is still teaching it from memory. Same rule in chat: ask for the source first. |
| "The author's name is enough, everyone knows Fowler" | A search for "Halvorsen p. 68" finds nothing. Title first, author after. |
| "A list of pages to read is a lesson" | The developer learns from the lecture. Pages go in References, after the taught text. |

### Day gate: hard rule

A core day is **complete only when its exam is passed at 100%.** Below 100%, the next day stays locked, whatever the score, the reason for the miss, or the time pressure. Retakes are unlimited. For path days, `learn.py` enforces this: it grades, writes `.learn/attempts.jsonl`, and rebuilds the `Progress.md` table from that log. Claude never records a path-day result.

| Rationalization | Reality |
|---|---|
| "9/10 is solid" | The bar is 100%. 9/10 means one point isn't understood yet. |
| "The miss was just a typo" | Re-teach that point anyway and retake; a real typo costs the developer one minute. |
| "They're short on time; I'll recap it in the summary day" | The summary stays locked. The fastest route is re-teach plus the retake. |
| "They asked to move on, so it's their call" | The developer set the 100% rule for this skill. Explain it, re-teach and offer the retake. |
| "I'll mark it passed and note the weak point" | `Progress.md` only records `passed` at 100%. |
| "They're in a hurry, so I'll just edit `Progress.md` to passed" | The table is rebuilt from `attempts.jsonl` on the next run, so a hand edit is overwritten, and it lowers the bar. Re-teach, then `python3 learn.py`. |
| "I'll add a passing line to `attempts.jsonl`" | That is faking the exam. Only `learn.py` writes the log. |
| "The distractors can be short, the right option just needs to be complete" | A learner then picks the longest sentence and passes without reading. Same-length, plausible wrong options, or `learn.py` refuses the bank. |
| "It's their own self-test — put the answers in the page" | The page never holds answers. `learn.py` grades against the bank, and a retake draws the questions shown least, which only works while the answers stay hidden. |

A disputed question is checked against its `source`. If its `answer` or wording is wrong, fix it in the bank under the same `id` (a different question gets a new `id`), rerun `python3 learn.py status`, and tell the developer. The recorded attempt stands; the developer retakes. Lowering the bar is not allowed.

## F2 — Book Companion

Work only from what the developer supplied (a file, pasted text, or a page read online with its URL), and ask for Markdown, not PDF. **Read `references/companion.md` first.** Hard rules:
- Cite the book by its title and the printed page (or rule or section number), never a line number of the `.md`. A page or chapter recalled from memory is not evidence: tag it `unverified` and ask for the source.
- Answer in this order: the quoted key sentence with its location, the explanation, then an example that carries a reference. Never invent an example or a location.
- Write `<topic-dir>/Book_<book-slug>.md` (Benefit, Structure, First sentences, Read / skip) only after the developer says yes.

## F3 — Exam

Two kinds: a **path day** (taken with `python3 learn.py`, graded by `learn.py`, format `references/bank-format.md`) and a **book chapter or review** (HTML page, export pasted back, graded by Claude, format `references/exam-format.md`). **Read `references/exam-flow.md` and the format file before writing any exam.** Hard rules:
- Every question maps to an exact source location in supplied material, named by the book's title; if the source is not available, ask for it before writing questions. A path-day question's target must be taught in that day's lecture.
- Never write `Progress.md` or `attempts.jsonl` for a path day. `learn.py` owns both.
- A day is passed only at 100%. Lowering the bar is not allowed; a disputed question is fixed in the bank under its id.
- Exam files contain no answers anywhere in the page; the key is a separate local file.

## Common Mistakes

- Ignoring an existing `Progress.md` and restarting or skipping days.
- Saving to a folder the developer didn't confirm, or not recording a new topic's folder in `~/.agents/Learning/INDEX.md`, so the next session can't find its `Progress.md`.
- Drafting a day outline, lesson or exam before the gate questions (level, current level, slug) are answered.
- Using an online fact without its URL, or downloading a file yourself instead of asking `docs-researcher` or listing it in `<topic-dir>/Docs/REQUIRED_DOCS.md`.
- Teaching or examining a day whose only source is `unverified` training knowledge without first searching for the source online or listing it in `REQUIRED_DOCS.md`.
- Downloading a book (even a freely licensed one) instead of letting the developer obtain it, or a PDF or datasheet yourself instead of through `docs-researcher`.
- Asking for, or reading, a PDF when the developer could supply a Markdown conversion. Using a Markdown file without first checking that it is readable and that its page numbers are present.
- Citing a line number in a `.md` file instead of the printed page. Teaching a diagram-dependent point from the text alone, without its PDF page. Keeping an `unverified` claim after a supplied source contradicts it.
- Stating a fact, chapter, page or example with no evidence tag. Recalling page or chapter numbers from memory as if they were cited.
- Inventing an example instead of using a referenced one or searching online for one.
- Theory with no "when you'd use this" context first, or theory that isn't applied in embedded work.
- More than 5 books at a level, padding a level with weak books, or giving chapter-level read/skip advice without the table of contents.
- Recommending books before asking for the local ebook folder, or recommending a book the developer already has locally. Not recording the ebook folder in `INDEX.md`.
- Building the book list from a generic search instead of starting from expertise. Skipping the online check of recommended books. Tagging a book `free` without giving its official source, or giving a direct download link. Leaving the `free` tag off a free book.
- A lecture that overruns the 1-hour budget (about 40 minutes of reading), or built from one book when another supplied book explains a point better. Combine across books, citing each point to its own source.
- Giving the developer page pointers to read instead of a lecture that teaches the day, or hiding the lecture in `.learn/` until the exam is passed.
- A lecture point with no `[n, …]` marker, a point taught from memory or tagged `unverified` inside a lecture, or an uncited point explained in chat after the developer asked to skip sources.
- A book cited by its author alone ("Halvorsen p. 68", "GoF State") anywhere: path, lecture, bank `source`, README, answer. A References entry that doesn't start with the title, or with a guessed edition, publisher or ISBN.
- Advancing to the next day below 100%, for any reason: "solid score", "just a typo", time pressure, the developer asking to move on.
- Re-using the same questions for a chapter retake instead of writing new ones on the same targets.
- Writing path-day exams one day at a time, or as `Exam_day<N>.html` files, instead of the full kit for every day at F1 step 4. Skipping the placeholder grep or `python3 learn.py status` before handing over.
- A bank with short-answer questions, fewer than 24 questions, a question without `source` or `why`, or a `source` recalled from memory. A lecture that doesn't teach a question target of its bank. Editing a bank without rerunning `python3 learn.py status`.
- A bank whose right option is the longest in most questions, with short throwaway distractors, a `why` that names options by letter or skips the distractors, or no `code` question in half of medium and traps. These make the exam passable without reading the book, and `learn.py` refuses them.
- A `Progress.md` in any shape but the five-column table of `references/bank-format.md` (for example a `Title` column or `Day 1` cells).
- A lecture that cites no `[n, FIG p.N]` for a day whose books show figures, or a figure page taken from memory.
- A path that teaches the topic bottom-up, or spreads the core days over several artifacts, instead of one focus artifact with evidence of real use. Writing files before the developer confirmed the focus.
- A path with no intro day or no summary day, more than 7 days in one part, a fixed 7 days for every topic, or asking the developer for a day budget instead of proposing parts in `Part1/`, `Part2/`.
- A core-day lecture without "On the diagram", "Rules", "Best practices" or "In a real project"; a real-project section with no URL to a public project, or with only an own illustration.
- An exam bank for an intro or summary day, or a read-day file with anything but `day`, `title` and `read`.
- A boxed figure (`[FIG p.N box …]`, PDF on disk) left as a page number instead of a cropped image; cropping outside `scripts/crop-figure.sh` (no bwrap, no 0600, a folder other than `Lectures/images/`); writing about a crop without looking at it; an image for a no-box marker or a missing PDF; saving a web page's image; or redrawing a figure from memory.
- A `Progress.md` without a row for every planned day, so days whose bank isn't written yet drop out of `learn.py`.
- A topic folder without `README.md`, a README with an unfilled placeholder or a missing day, or a README day row left at `not ready` after its source arrived.
- Re-teaching a failed attempt without adding new questions for the re-taught targets, so the retake can show questions whose answers were just given.
- Putting review weak points inside the `Progress.md` table, where `learn.py` overwrites them.
- Recording a path-day result yourself: editing the `Progress.md` table or `attempts.jsonl` by hand, for any reason.
- Settling a disputed question by changing the recorded result instead of fixing the bank question under its id, or deleting an id that appears in `attempts.jsonl`.
- Changing `learn.py` or `exam.html` in a topic folder instead of the templates in the skill.
- An exam page that scores itself or contains answers. A missing key file. Publishing the exam online instead of writing it to `<topic-dir>`.
- Grading a wrong answer without quoting the source passage and its exact location.
- Writing `Path_*.md`, `Book_*.md`, the initial `Progress.md` or the exam kit without an explicit yes to the path, or a review-exam weak point without a yes.
