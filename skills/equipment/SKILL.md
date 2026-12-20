---
name: equipment
description: "Choose hardware for a requirement in a hardware-selection project (Requirements/, Vendors/, Research/, Export/): a research plan from Requirements/, the candidate search with embed-run.py research and verify (docs-researcher + the developer's own search file → docs-verifier) per candidate, a verify pass over every link and spec, then the two Export files. A yes between steps; no summary. Manual workflow trigger only."
argument-hint: "<what to choose> | <Plans/Plan_*.md to resume>"
disable-model-invocation: true
---

# /embed:equipment

Read `../../orchestration/shared.md` first, for the script, gates and the writing pass. This chain has no loop, no branch and no pull request. It ends at the export, with no summary step (developer's choice).

Request: $ARGUMENTS

**Route first.** This workflow is for choosing hardware (sensor, module, lens, IMU, SoM, radio, converter) against `Requirements/`. Bring-up of a chosen part is `/embed:feature` (`feature`) or `/embed:jetson-driver` (`jetson-driver`); a bug is `/embed:fix` (`fix`). Say which and stop. A new `Requirements/Improvement_N.md` or a `Feedback/` report goes through the change loop of `equipment-searching` instead of this chain.

## Steps

1. **Research plan.** Run `planning` (`embed:planning` or `../planning/SKILL.md`) for a research plan. Its Stage 1 reads `Requirements/` (the brief, then each `Improvement_N.md` in order) and the PDFs in `Vendors/` (converted to `Docs/*.md` first), the way `equipment-searching` "Search method" steps 1 and 2 describe. Its todos are the search tasks: the deciding numbers and their formulas, the factors F1 to Fn, the candidate classes (Module, Raw part), the documents to collect. Writing pass on the draft before its approval question. The step ends at the saved `Plans/Plan_<slug>_<date>.md`.
   Gate: *"Research plan saved at <path>. Run the search?"*
2. **Search.** Run `equipment-searching` (`embed:equipment-searching` or `../equipment-searching/SKILL.md`) and follow its Search method steps 3 to 7 against the plan. For each candidate run `embed-run.py research --label <candidate> --question <what to find> --docs-slice <local Docs/*.md and the vendor's pages>`. It ends `waiting-manual`: show the developer its `- Not found:` lines and wait for the name of their search file, then run `embed-run.py verify --label <candidate> --manual <file>` (`--no-manual` when they need no extra search). `verified` → use its report; `conflict` → show the developer the conflicting values and sources from its `## Open` and wait. Firecrawl only when the developer asks for it (shared rules). Write `Research/Findings_<date>.md`, the scripts and `Research/Documents_to_collect_<date>.md` as the skill says, after a writing pass on the findings' prose. The step ends at the candidate table.
   Gate: *"<N> candidates found. Verify every link and spec?"*
3. **Verify.** For each candidate run `embed-run.py research --label verify-<candidate> --docs-slice <the links in its rows>` with the question "check each link and spec in these rows: ok, mismatch or dead link" and the rows, then `embed-run.py verify --label verify-<candidate> --no-manual`. Every row comes back `ok`, `mismatch` or `dead link`; none is skipped.
   - `mismatch`: fix it through the skill's change loop (diff, yes), or flag it in the table as unverified with the reason.
   - `dead link`: look for the model's own page under the skill's Links rules; none found → plain text and flagged.
   Report the count of rows ok, fixed and flagged.
   Gate: *"Write the two Export files?"*
4. **Export.** Write `Export/<Topic>_selection_<date>.md` and `Export/<Topic>_vendors_<date>.md` in the formats of the skill's `references/file-formats.md`. Writing pass, show them, write on yes. Then one line: the chain is done.
