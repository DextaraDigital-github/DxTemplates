# Canvas build plan (owner's order, 2026-12-02)

Owner's rules: nothing the current designer does may be lost; no road block or dead end; the runtime PDF must stay seamless (generation keeps using the
same saved data and the same Apex). The old components stay untouched (the canvas is built beside them, in `canvas/`).

## Order of work
1. **Test the existing functionality as it is, and document it.** Done in earlier sessions for each section type, page properties, watermark, translations,
   import/export and placeholders: `docs/testing/*-test-log.md`. Gaps to test and log before they are moved: template clone / versions / activate, class or
   flow selection, section visibility rule, section properties (name, New Page, custom CSS), reorder. Parity list: `feature-inventory.md`.
2. **Bring the features onto the canvas one by one, each with tests** (Jest, Apex, and the real browser in Edge).
3. **When the designer is complete:** add the data model for the canvas layout (pinned items, new text blocks, the page arrangement), save the
   configuration, and **test the runtime**: generate the actual PDF (screen, Flow, API, chained) from the saved template.

## How features reach the canvas
The existing section editors are self-contained components with a small public interface (`sectionrecordid`, `documenttemplaterecord`,
`loadsectionsectionvaluesforedit`, events `savesectiondata`, `datasaved`, `deletesectiondata`). The canvas opens them in a full-size popup
(`dxcSectionEditor`) with the same properties and saves through the same Apex, so every feature of the editors (rich text, tables, related lists with
filters, headers, footers, conditions) comes along with its tests, and generation is unaffected. Template level dialogs that live inside
`templateDesignerCMP` (properties, process type, watermark, page properties, translations, clone, versions) are cloned as new canvas components.

## Milestones
| # | Milestone | Status |
|---|---|---|
| M0 | Page view true to the PDF, pinned items, text blocks, real PDF in a popup (read only) | done, pushed c9147b7 |
| M1 | Section editing in the canvas: edit Context / Clause / Table / Related Objects (properties, filters, rules come with the editors); add and delete sections; saved order | done, verified in Edge |
| M2 | Header, footer and page settings (first page header, columns, page numbers, margins) | done, verified in Edge (header and footer editors reused; page settings cloned) |
| M3 | Template properties (name, description, class or Flow), versions, clone, activate, delete | done, verified in Edge (class or Flow save only by Jest) |
| M4 | Watermark (text and image), translations | watermark done (cloned popup; saved from the canvas and found on all pages of the runtime PDF); translations todo |
| M5 | Template list: new template, search, import / export | todo |
| M6 | Data model for canvas items (pinned items, new text blocks, page arrangement), save, load | done: server (G2) and the canvas screen (Save layout: text blocks, pins, order; verified in Edge and in the runtime PDF) |
| M7 | Runtime: generate the actual PDF from the saved template (screen, Flow, API, chained) and compare with the canvas preview | todo |
