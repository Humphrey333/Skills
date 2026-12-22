# Book companion (F2) — detail

Moved word for word from `SKILL.md`. Read it before using a supplied book.

1. **Material.** Work only from what the developer supplied: a file or pasted text, or a page read online with its URL. If they only name a book, ask for it. A chapter or page number recalled from memory is not evidence. Give the concept with an `unverified` tag and ask for the source to cite it exactly.
   - **A PDF becomes Markdown first.** A PDF the developer sends, or a free, legal one you find online, is converted with `scripts/doc-intake.sh` (scan, then pdf2md) and only the `.md` is read. The PDF is never opened. A Markdown file the developer sends is used as it is.
   - **Check the Markdown before using it.** Sample its start and middle. Check that the printed page numbers survive (in running headers or footers) and that the words are not run together. If it's too garbled to quote, say where and ask for a better conversion.
   - **Cite the printed page** (or rule or section number) shown in the text, never a line number of the `.md`.
   - **Figures are not in the text.** When a point depends on a diagram, crop that PDF page (a `[FIG p.N]` marker gives its PDF page) from the scanned copy `doc-intake.sh` keeps in `Docs/pdf/`, with `scripts/crop-figure.sh`, before teaching or examining it. No scanned copy: ask the developer for the page.
   - **The supplied source wins.** If it contradicts an `unverified` claim (a chapter number, say), correct the claim wherever it was used and tell the developer.
2. **Summary.** Write `<topic-dir>/Book_<book-slug>.md` with, in order:
   - **Benefit**: what this knowledge brings to this learner's work;
   - **Structure**: chapter and section map with page or section numbers;
   - **First sentences**: the few key sentences to understand before anything else, quoted with their location;
   - **Read / skip**: which parts to read and which to skip for this learner's goal.

   Propose it, then write it after the developer says yes.
3. **Questions.** Answer in this order: the main sentence or sentences from the book that must be understood first (quoted, with location), then the explanation, then an example. Every example is precise and carries a reference: the book's own example with its location, or an external one with its source. If you have no reference, search online for one and cite its URL. Never invent an example or a location.
