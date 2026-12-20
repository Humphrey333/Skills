# Document reading checklist (stages 2 and 3)

Read every document supplied for the device, module and carrier. Record each fact as `<fact> | <file> §<section or table>`. Read online first and cite the URL. Only the document workers (`docs-researcher`, `docs-verifier`) download a document (into `Docs/`, as Markdown); without an Agent tool, a document that cannot be read online goes to `Docs/REQUIRED_DOCS.md` (Document, Revision, Why needed, Search terms, Status) and you wait.

A PDF the developer supplied in `Documents/` is converted before it is read: copy it into `Docs/incoming/`, run `bash <plugin-root>/scripts/doc-intake.sh <project dir> Docs/incoming/<file> --why "<device or carrier>"`, then search `Docs/<name>.md` and read around the hits. Never open the PDF itself; a quarantined or failed one goes to the developer.

| Document type | Extract |
|---|---|
| Device datasheet | Pinout, address and its strap table, supply rails and sequence, reset and clock timing (with table names), absolute limits, interface type and rates |
| Software or register manual | Init sequence, mode tables, register meaning, rate formulas, limits |
| Register sheet (CSV or table) | Common list and per-mode lists, exact values; keep the file and row as the source |
| Errata / app notes | Anything that changes the above |
| Carrier schematic | Net of every device pin, connector pin map, level shifters, pull-ups, who supplies clocks |
| Pinmux sheet | Pin function per signal, GPIO name |
| Module design guide / TRM | Controller names, lane groups, limits the SoC sets |
| Reference overlay or driver (any board) | Structure only: node shapes, property names. Never a pin, address, timing or register value |

Encrypted or unreadable spreadsheets: if `file` reports `CDFV2 Encrypted`, or the tool cannot open a register sheet or pinmux sheet, list it in `Docs/REQUIRED_DOCS.md` and ask the developer for a readable CSV or `.xlsm`. Do not guess its content.

Garbled conversions: a table that looks wrong in a markdown conversion, or text with lines from two columns mixed, is a gap. Ask the developer for that page's values as CSV or text, do not repair it from memory.
