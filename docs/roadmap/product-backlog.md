# Product backlog: making DxTemplates something people love (owner brief 2026-12-03)

Owner: "I want this product to be a hit and lovable by everyone. Think as if you own it." Rules unchanged: Gemini (agy) builds, I deploy, verify in the browser and in the real PDF, record in the test logs, commit and push; one item at a time; no existing feature is lost; no org security changes; no external renderer.

## How I rank (what a customer feels)
1. **Trust**: the PDF always prints what the canvas shows, for every way of generating it, and values look professional (money, dates). A wrong number or a cut-off logo ends the love affair.
2. **Daily workflow**: creating, finding, copying, importing and translating templates is quick and obvious; tables are as easy as in Word.
3. **Delight**: see real data on the canvas, start from good templates, undo, no surprises, fast.

## The queue (in this order; I start the next as soon as the previous is verified)
| # | Item | Why it matters | Status |
|---|---|---|---|
| 1 | **U4** page size and orientation on the template (A3, A4, A5, Letter, landscape, ...) | a Salesforce customer in the US needs Letter, a legal team needs Legal; the canvas must match | built, being verified |
| 2 | **F1** size and position popover: Width and Height on one line, plus and minus steppers on every number box | owner request, everyday pin handling | queued |
| 3 | **Merge field formatting**: currency, number, percent, date and date-time shown the way the user's locale expects; empty values blank; case-insensitive object names; unknown fields flagged | today `125000000` and `2026-12-01T18:25:09.000+0000` print raw: unacceptable in a contract | queued |
| 4 | **Live data preview on the canvas**: choose a record once and see real values in the page instead of `{!Account.Name}` | the single most "wow" feature for template designers; no more guessing | queued |
| 5 | **Table editor, Word-like** (T1 to T5, `table-editor-redesign.md`) | the owner's second biggest pain; tables are in nearly every document | T1 running |
| 6 | **Template home**: list with search, status and filters, New template (blank or from a starter), duplicate, import and export, delete with confirm; the DX Templates tab opens the canvas | the first screen a customer sees | queued |
| 7 | **Translations on the canvas** (3 dialogs, CSV import, merge-field picker) and the RL-3/RL-4 language rules | global customers | queued |
| 8 | **Generation regression suite (M7)**: the same canvas-built template generated through every real path (Flow action, Apex/API, chained, bulk) and checked automatically in the PDF (size, pins, bands, watermark, page size, merge values) | guarantees nothing regresses as the canvas grows | queued |
| 9 | Footer "Border Weight" defect (handler lower-cases the field name) and the other small open defects | a setting that does nothing makes people distrust the others | queued |
| 10 | **Polish pass**: undo and redo on the canvas, keyboard shortcuts, empty states and friendly errors, accessibility (keyboard and screen reader labels), speed with heavy templates | the difference between "works" and "lovely" | queued |
| 11 | **Starter templates gallery** (Invoice, Proposal, Quote, NDA, Letter) | new users succeed in minutes | queued |
| 12 | **Package and upgrade**: new package version with the canvas as the designer, upgrade path from the old designer, installed-package checks (Flow pick, RL-2, RL-5), user and admin guides | what customers actually install | queued |

## Process per item
Task file in `docs/handover/tasks/` with measured facts, tests first, Gemini builds, I deploy (reading the deploy result), run Jest and Apex, test in the browser and in the real PDF, write the round in `docs/testing/canvas-ui-test-log.md`, commit and push, then the next.
