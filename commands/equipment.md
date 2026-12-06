---
description: "Choose hardware for a requirement in a hardware-selection project (Requirements/, Vendors/, Research/, Export/): a research plan from Requirements/, the candidate search with one docs-researcher per candidate, a verify pass over every link and spec, then the two Export files. A yes between steps; no summary."
argument-hint: "<what to choose> | <Plans/Plan_*.md to resume>"
---

# /embed:equipment

Read `${CLAUDE_PLUGIN_ROOT}/orchestration/shared.md` first, for the gates and the writing pass. This chain has no loop, no branch and no pull request. It ends at the export, with no summary step (developer's choice).

Request: $ARGUMENTS

**Route first.** This command is for choosing hardware (sensor, module, lens, IMU, SoM, radio, converter) against `Requirements/`. Bring-up of a chosen part is `/embed:feature` or `/embed:jetson-driver`; a bug is `/embed:fix`. Say which and stop. A new `Requirements/Improvement_N.md` or a `Feedback/` report goes through the change loop of `embed:equipment-searching` instead of this chain.

## Steps

1. **Research plan.** Invoke `embed:planning` for a research plan. Its Stage 1 reads `Requirements/` (the brief, then each `Improvement_N.md` in order) and the PDFs in `Vendors/`, the way `equipment-searching` "Search method" steps 1 and 2 describe. Its todos are the search tasks: the deciding numbers and their formulas, the factors F1 to Fn, the candidate classes (Module, Raw part), the documents to collect. Writing pass on the draft before its approval question. The step ends at the saved `Plans/Plan_<slug>_<date>.md`.
   Gate: *"Research plan saved at <path>. Run the search?"*
2. **Search.** Invoke `embed:equipment-searching` and follow its Search method steps 3 to 7 against the plan. For each candidate, dispatch `embed:docs-researcher` and `embed:agy-docs-researcher` in parallel in one message (each in its own isolated context, asked for that candidate's specs and model page with URLs; never send project files to `agy-docs-researcher`). When using a run folder (`Plans/runs/<slug>/`, excluded via `.git/info/exclude`), assign `research-<candidate>-docs.md` and `research-<candidate>-agy.md` per `${CLAUDE_PLUGIN_ROOT}/orchestration/report-schema.md` and approve both reports before combining. Combine their reports per the shared rules ("Parallel document research"), surfacing any conflict with both URLs. Write `Research/Findings_<date>.md`, the scripts and `Research/Documents_to_collect_<date>.md` as the skill says, after a writing pass on the findings' prose. The step ends at the candidate table.
   Gate: *"<N> candidates found. Verify every link and spec?"*
3. **Verify.** Dispatch `embed:docs-researcher` in verify mode with the whole table: one dispatch per candidate, in parallel. Every row comes back `ok`, `mismatch` or `dead link`; none is skipped.
   - `mismatch`: fix it through the skill's change loop (diff, yes), or flag it in the table as unverified with the reason.
   - `dead link`: look for the model's own page under the skill's Links rules; none found → plain text and flagged.
   Report the count of rows ok, fixed and flagged.
   Gate: *"Write the two Export files?"*
4. **Export.** Write `Export/<Topic>_selection_<date>.md` and `Export/<Topic>_vendors_<date>.md` in the formats of the skill's `references/file-formats.md`. Writing pass, show them, write on yes. Then one line: the chain is done.
