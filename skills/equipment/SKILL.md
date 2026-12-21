---
name: equipment
description: "Choose hardware for a requirement in a hardware-selection project (Requirements/, Vendors/, Research/, Export/): a research plan from Requirements/, the candidate search compared with the developer's own search file, a verify pass over every link and spec, then the two Export files. A yes between steps; no summary. Manual workflow trigger only."
argument-hint: "<what to choose> | <Plans/Plan_*.md to resume>"
disable-model-invocation: true
---

# /embed:equipment

You run this workflow yourself, in this session, step by step. Facts are looked up as `../../orchestration/research.md` says. This chain has no code step, no branch and no pull request. It ends at the export, with no summary step (developer's choice).

Request: $ARGUMENTS

**Route first.** This workflow is for choosing hardware (sensor, module, lens, IMU, SoM, radio, converter) against `Requirements/`. Bring-up of a chosen part is `/embed:feature` (`feature`) or `/embed:jetson-driver` (`jetson-driver`); a bug is `/embed:fix` (`fix`). Say which and stop. A new `Requirements/Improvement_N.md` or a `Feedback/` report goes through the change loop of `equipment-searching` instead of this chain.

## Rules

- **One session.** Do every step yourself, here: start no agent and no second Claude, because each would read the plan and the code again and cost more tokens for the same result (measured 2026-12-20).
- **Gates.** After each step, one line with what it produced (path, branch, URL), then the step's gate question. Only an explicit yes goes on (AGENTS.md rule 7); silence, a question or "whatever" is not a yes. A skill's own gates inside a step still apply.
- **Writing pass.** Before showing the research plan draft, the findings' prose or the Export files, run `writing` (`embed:writing` or `../writing/SKILL.md`) on it and show its `writing changed: …` line. No pass on code, commit messages, status lines or questions.
- Each skill ends where it says; this workflow decides what comes next. Never flash, install, promote, merge, push to `dev` or `main`, or run a board command. A hook block is never worked around.

## Steps

1. **Research plan.** Run `planning` (`embed:planning` or `../planning/SKILL.md`) for a research plan. Its Stage 1 reads `Requirements/` (the brief, then each `Improvement_N.md` in order) and the PDFs in `Vendors/` (converted to `Docs/*.md` first), the way `equipment-searching` "Search method" steps 1 and 2 describe. Its todos are the search tasks: the deciding numbers and their formulas, the factors F1 to Fn, the candidate classes (Module, Raw part), the documents to collect. Writing pass on the draft before its approval question. The step ends at the saved `Plans/Plan_<slug>_<date>.md`.
   Gate: *"Research plan saved at <path>. Run the search?"* (To save tokens you can run `/clear` first, then `/embed:equipment <path>`.)
2. **Search.** Run `equipment-searching` (`embed:equipment-searching` or `../equipment-searching/SKILL.md`) and follow its Search method steps 3 to 7 against the plan. Research every candidate as `../../orchestration/research.md` says. When all are searched, show the developer one list of `- Not found:` lines per candidate and wait for the name of their search file, or "no extra search"; then compare, check the facts against their sources, and show every conflict that stays open with its values and sources. Firecrawl only when the developer asks for it. Write `Research/Findings_<date>.md`, the scripts and `Research/Documents_to_collect_<date>.md` as the skill says, after a writing pass on the findings' prose. The step ends at the candidate table.
   Gate: *"<N> candidates found. Verify every link and spec?"*
3. **Verify.** Open every link in the candidate table again and compare each spec with what the page or the converted `Docs/*.md` says now, not with what you remember. Mark every row `ok`, `mismatch` (table value, source value, URL) or `dead link`; none is skipped or sampled.
   - `mismatch`: fix it through the skill's change loop (diff, yes), or flag it in the table as unverified with the reason.
   - `dead link`: look for the model's own page under the skill's Links rules; none found → plain text and flagged.
   Report the count of rows ok, fixed and flagged.
   Gate: *"Write the two Export files?"*
4. **Export.** Write `Export/<Topic>_selection_<date>.md` and `Export/<Topic>_vendors_<date>.md` in the formats of the skill's `references/file-formats.md`. Writing pass, show them, write on yes. Then one line: the chain is done.
