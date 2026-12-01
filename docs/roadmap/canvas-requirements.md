# Canvas designer: requirements and status (alignment in progress)

Living document. Started 2026-12-01 from the owner's answers. **No canvas proof of concept starts until the owner confirms alignment.**

## Standing rule (owner)
Whatever works in the product today must not be lost. Reuse existing code where it fits. Before the old designer is replaced, every current function needs a parity entry here or in a test.

## Decisions (2026-12-01)
| Topic | Decision |
|---|---|
| Technology | LWC first, push its feasibility as far as it goes; discuss options only if something proves impossible. React/Angular parked. |
| Layout | **Both**: content that flows in sections, **and** items placed freely on the page. |
| References | S-Docs and Portwood (AppExchange). Nintex is not a reference. |
| Must-have | All seven points below. |
| Out for now (open item, low priority) | e-signature, placing fields on an uploaded PDF, AI that builds a template from a PDF, Word/Excel output. |
| Custom fonts | Important. Method found and tested, see `docs/experiments/pdf-spikes/README.md`, spike 4. |

## The seven points against today's code (checked 2026-12-01)
| # | Point | Today | What exists | What is missing |
|---|---|---|---|---|
| 1 | Preview is the real PDF | Partly | The record-page widget shows the generated PDF | The **designer** preview is a browser rendering (`c-dx-show-selected-template` in a modal), not the PDF |
| 2 | Strong tables | Partly | Related Objects: record filters, grouping by one category field, sub totals and grand total | No sort option found; no multi-level sort or grouping; no rules that hide single columns or rows of a table |
| 3 | Free nesting | Partly | A table embedded in a Context section or a table cell (`##Section name##`) | General nesting (section in section, any block in any block) |
| 4 | Rules on anything, nested AND/OR | Partly | Rules with AND/OR and brackets on whole sections (Context, Table, Related Objects) | Rules on rows, columns, single blocks, header/footer |
| 5 | Predictable pages | Partly | First-page header, new-page option, rows not split | Repeating table headings (**tested: not repeated today**; `-fs-table-paginate: paginate` fixes it, spike 5); keep-together for blocks |
| 6 | Check before publishing | **No** | none | Whole feature |
| 7 | Moves between orgs | Mostly | Export/import of templates, sections, rules, clauses, translations, watermark and text pictures | Apex class / Flow links, files over about 2.5 MB, pre-check of missing custom fields (`docs/testing/import-export-test-log.md`) |

## Open questions
1. **Pinned (freely placed) items:** a flowing document has no fixed page count, so what may a pinned item be attached to: page 1, every page, the last page, or a section it moves with? Pinning to "page 3" is **not tested** in the PDF engine.
2. **Text editing depth:** which of these are needed: paragraph and line spacing, named styles, multi-level clause numbering, merged table cells in text, text wrapping around images, columns, footnotes, table of contents, cross-references, comments/track changes, clean paste from Word?
3. Which existing functions need special care (to be turned into a parity checklist before the proof of concept).

## Today's editor formats (Context section)
font, size, bold, italic, underline, strike, list, indent, align, link, image, table, header, color, code-block, script, direction (`templateContentDetails.js`).
