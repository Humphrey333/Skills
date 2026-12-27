# Correctness review (F4)

You check what a written part teaches, not how it looks: `check-lesson.py` passes a page whose facts are wrong. One reviewer, one part (one folder with an `index.html`).

## Right after writing: the helper

The writing session starts one general-purpose agent (F1 step 4) and waits for it. Its prompt holds only:
- the path of this file and of the skill's `SKILL.md`;
- the part folder, the topic slug and the ebook folder;
- "Do the correctness review of this part and fix what you prove. The path's yes covers the fixes. Start no other agents."

Nothing about how the lesson was written, and no "already checked" list: the helper reads the page cold. It returns the counts of errors and outdated points, what it could not settle, and the report's path.

Without a helper (no such tool, or it failed), the lesson stays not reviewed and a fresh session does it.

## Before you start

- The reviewer must not be the context that wrote the part. If you wrote it and were not started as the helper, stop and give the developer: `/clear`, then `/embed:learning review <topic-slug>`.
- **Which part.** The one the developer names; otherwise the first one, in path order, whose folder has no `Correctness_*.md`. State it in one line.
- Read the whole part: every day's `<article>`, inline `<svg>` labels, term boxes and code panels, and every bank question.

## The four checks

1. **Source.** Open the cited page of the book's `.md`, or the cited URL, for every cited point, diagram label, quote and number. The point says what the page says, and the page number is right. A quote matches word for word.
2. **Still true.** A book is true for its year. List every claim of these kinds, then look each one up in a current primary source (cppreference or the C++ draft, the kernel or vendor documentation), even when it matches the book:
   - a rule: must, cannot, always, never, only, not guaranteed, undefined;
   - a complete list ("these operators can be overloaded");
   - what a standard library, kernel or tool interface is or does, above all where the book shows a simplified version;
   - a version, a default, a deprecated or removed feature.
3. **Exam.** Work out the answer of each question before you read its `answer`. Exactly one option is right, `answer` names it, and `why` agrees with both. A question whose key is outdated counts as an error of check 2.
4. **Code.** Compile every panel that is a complete sample with the installed compiler, in `/tmp`, and run it when it has a `main()`. A line the lesson marks as an error must fail. List a fragment that needs missing context as not compiled; it is not an error.

An error needs its proof: the source passage with its place, a URL, or the compiler's message. No proof: list it under "Not settled", never as an error. Where the lesson already corrects the book and says so, keep the correction.

## The report

Write `<part folder>/Correctness_<YYYY-MM-DD>.md` before you change anything in the lesson, with these sections, in this order. A section with nothing in it says "none".

1. **Result**: one line: how many errors, and which days are safe to study now.
2. **Errors**: one row each: day and place (section or question id), the lesson says, correct, proof.
3. **Outdated or simplified**: one row each: day and place, true until or in the book's version, true now, URL.
4. **Still-true list**: one row for **every** claim listed in check 2: the claim, day, `current` / `changed in <version>` / `simplified` / `not settled`, URL. A claim with no row was not checked.
5. **Not settled** and **Not checked**: what, and what would settle it.
6. **Fixes**: `waiting for a yes`, later one line per fix made.

In chat, give sections 1 to 3 and the path of the file.

## Fixing

- **Helper right after writing, or review reached through `continue`:** fix every proven error and outdated point at once; the path's yes covers it.
- **Review asked for with `review`:** ask one yes for all the fixes in the report, then make them.

How to fix, in `index.html`:

- An error: correct it everywhere it appears (text, diagram, rules, traps, term box, summary day, bank `question`, `options`, `answer` and `why`). Afterwards search `index.html`, `Path_*.md` and `README.md` for the old wording and correct it there too.
- An outdated point: teach both, with both citations: "Đến C++14: … [1, p. 531]. Từ C++17: … [3]." Add the new source to that day's References. Reword a bank question so that it names the version it asks about.
- A corrected question keeps its id; a different question gets a new one (`references/bank-format.md`).
- Run `check-lesson.py` until it passes, compile each changed panel again, and fill in the report's Fixes section.

Then name the days whose facts changed, so the developer re-reads them if they already passed them. Never touch the browser's progress.
