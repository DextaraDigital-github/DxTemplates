# Section within section: real-PDF matrix

Tested 2026-12-05 in `dxtemplates-canvas-30d`, namespace `DxCPQ`, using Account `Datamatics`. The throwaway `ZZ Nest Test` template is related to Account, version 1, and its own family; `ZZ Nest Other` was used only to check template boundaries and realistic Header/Footer markup. PDFs were created with `DxCPQ.DxcCanvasController.createPreview` / `renderPreview` (the two-transaction path in `docs/experiments/canvas-poc/5_preview_any_template.apex`) and read with pdf.js from the Attachment stream. The full matrix PDF was 7,622 bytes, two pages, with one embedded image; the isolated page-flag PDF was one page. No product source, org security setting, or existing business record was changed.

## Rules implemented in code

`MergeFieldsClass.embedTables` (`force-app/main/default/classes/MergeFieldsClass.cls:612-650`) builds a lookup from nonblank `Section_Content__c` on sections whose `Type__c` is exactly `Table`. A section can host a placeholder if it has a name and nonblank `Section_Content__c`; the host's type is not checked. `Header_Content__c` and other fields are not scanned.

Matching is a literal `##` + exact section name + `##` search: it is case-sensitive, preserves spaces and punctuation, and replaces every occurrence. The first Table with a duplicate name in the input list supplies the markup; if that name is used, every Table row with that name is removed. A self-reference with the same section name is skipped. Nested Tables are expanded over at most five passes; the loop has no cycle detection. The merger runs over the sections loaded for one template, so it cannot find another template's Table.

An embedded Table's HTML is put at the placeholder's location and its original Table section is removed from the returned list; it is not also printed at its original sequence. Merge fields and translation substitutions run around this process. In `DisplayPDFController.getTemplateSectionsForRecord`, visibility filtering follows the merge, so a hidden Table can already have been copied into a visible host. In the tested canvas PDF path, `DxcCanvasController.createPreview` applies `newPage` only to unsaved text blocks (`sectionId == null`); it does not apply the saved section flag to persisted sections. A pin is also separate from `Section_Content__c`, and a pin attached to a Table section omitted by merging is skipped with that section.

## Matrix

| Case | Expected-by-code | Found in PDF | Result | Note |
|---|---|---|---|---|
| Table into Context | Table content replaces its exact placeholder. | `NEST_TABLE_IN_CONTEXT` appears once between the host markers. | Works | The Table's own section is absent. |
| Table into a Table cell | Table is a valid host and a valid source. | `NEST_TABLE_IN_TABLE_CELL` appears inside the outer Table. | Works | Nested markup is inserted as stored. |
| Table into Related Objects heading | The actual heading is in `Header_Content__c`, which the merger does not scan. | Heading keeps `##ZZ Nest Related Heading Table##`; the named Table prints at its own position. | Does not work | The separate Related Objects data and column headings are not HTML `Section_Content__c`. |
| Table into Header/Footer, simple markup | Header/Footer `Section_Content__c` is scanned; quote-free table markup can survive inside its JSON value. | Header and footer table markers appear on both PDF pages. | Works | This only verifies markup that does not contain quotes. |
| Table into Header/Footer, saved editor markup | Raw replacement does not JSON-escape the Table HTML. | Render failed; the saved `Document_Content__c` was invalid JSON (`Unexpected character ('"'): was expecting comma to separate OBJECT entries`). | Does not work | The ordinary editor table's `class="mytable"` and other quoted attributes break the JSON string. |
| Context(text) into Context | Only Table sections are sources. | Placeholder remains; `NEST_CONTEXT_SOURCE` prints separately. | Does not work | No Context-to-Context substitution. |
| Context into Table cell | Only Table sections are sources. | Placeholder remains in the cell; Context source prints separately. | Does not work | No text-section substitution. |
| Related Objects into Context | Only Table sections are sources. | Placeholder remains; the Related Objects rows print separately. | Does not work | Related Objects content is settings JSON, not an embeddable source. |
| Related Objects into a Table cell | Only Table sections are sources. | Placeholder remains in the cell; the Related Objects rows print separately. | Does not work | Same rule as above. |
| Clause as an embedded source | Clause is not a Table source. | `##ZZ Nest Clause##` remains; the Clause's own body prints separately. | Does not work | A Clause section can still host a Table, as tested below. |
| Table into a Clause section | Host type is not checked. | `NEST_TABLE_IN_CLAUSE` appears between the Clause host markers. | Works | Clause hosting works when its `Section_Content__c` contains the token. |
| One Table referenced twice | Every literal occurrence is replaced. | `NEST_REPEAT_TABLE_MARKER` appears twice. | Works | The source section is still removed only once. |
| Embedded Table also listed at its own sequence | A used Table is removed from the output list. | `NEST_POSITION_ONLY_ONCE` appears once at the host placeholder. | Works | It moves to the host; it is not printed a second time at its old position. |
| Missing Table name | No match means no replacement. | `##ZZ Nest Does Not Exist##` remains literal. | Does not work | No warning or validation is emitted by this helper. |
| Two Tables with the same name | First Table in the input order supplies markup; all same-name Tables are removed if used. | `NEST_DUPLICATE_FIRST` appears; `NEST_DUPLICATE_SECOND` does not. | Partly | Sequence order selected the first, but duplicate names silently discard the other content. |
| Two levels (A embeds B, B embeds C) | Repeated passes should resolve the chain within the five-pass limit. | `NEST_LEVEL_B` and `NEST_LEVEL_C` both appear once. | Works | Two levels were resolved in the real PDF. |
| Circular A → B → A | Pass count is capped at five; there is no cycle check. | A and B markers each appear five times; `##ZZ Nest Cycle A##` remains. PDF still rendered. | Partly | The cap leaves unfinished markup and the expansion can grow substantially. |
| Section from another template | The current template's section list is the only lookup source. | Foreign placeholder remains; foreign Table content is absent. | Works | Correctly isolated to `ZZ Nest Test`. |
| Case difference in name | Exact, case-sensitive match is required. | Lowercase placeholder remains; its Table prints separately. | Does not work | `ZZ Nest Case Table` does not match `zz nest case table`. |
| Spaces and special characters in name | Literal matching accepts them without regex escaping. | `ZZ Nest Items (2.0)+` resolves to `NEST_SPECIAL_NAME_MATCH`. | Works | Spaces, parentheses, dot and plus all survived. |
| Embedded Table merge fields | Record merge fields run after embedding. | Account name `Datamatics`, parent `Owner.Name` = `User User`, and Annual Revenue `$125,000,000` resolve. | Works | The formatted currency is retained in the Table. |
| Translation text in embedded Table | Translation replacements run before embedding. | `&lt;&lt;ZZ_NEST_WORD&gt;&gt;` becomes `NEST_TRANSLATED_WORD`. | Works | PDF output confirms the translation value. |
| Embedded Table hidden by a visibility rule | In the current pipeline, embedding runs before visibility filtering. | Hidden Table marker appears in the visible host; the Table's original row is removed. | Does not work | A rule on the child does not prevent its content leaking into a visible host. |
| New Page flag on host or embedded Table | The tested preview only applies the flag to unsaved text blocks, not persisted sections. | Both flags were true; before/host/after and embedded content fit on one page. | Does not work | This is distinct from a page-break style already stored in the Table HTML. |
| Image in embedded Table | Image markup is copied with the Table HTML. | `NEST_IMAGE_START/END` surrounds one PDF image operator. | Works | The ContentVersion image rendered in the real PDF. |
| Pin attached to embedded Table | Pins are separate from section HTML; a removed section has no preview block to carry its pin. | `NEST_PIN_SHOULD_BE_SKIPPED` is absent; the Table content itself is embedded. | Does not work | The host does not inherit the embedded section's pin. |

The preview calls also logged a caught `LanguageTranslatorClass` query error because this org's Account lacks the configured `DxCPQ__Document_Language__c` field. The PDF still generated; the en_US translation test above resolved. This is an existing org/configuration issue, not a nesting change.

## What can be done today

- Put a Table section into a Context, Table cell, or Clause `Section_Content__c` with `##Exact Section Name##`; simple Header/Footer JSON values also work.
- Repeat the same Table placeholder, nest a couple of Table levels, use exact names with spaces/punctuation, and keep normal record merge fields or translations inside the embedded Table.
- Expect the embedded Table to appear at the host's location and disappear from its own sequence.

## What cannot be done today

- Embed Context, Related Objects, or Clause sections as sources; reference a Table from another template; match names with different casing; or refer to a section that does not exist.
- Reliably put a normal saved Table into a Header/Footer: the real editor markup breaks its enclosing JSON. Put a Table into a Related Objects heading stored in `Header_Content__c`.
- Use an embedded section's own pin or New Page flag, or rely on a child visibility rule to hide its content.

## What is risky

- Hidden Table content is included in visible hosts; duplicate names silently choose one and discard same-name Table rows; cycles can expand repeatedly until the five-pass cutoff.
- Header/Footer and Related Objects store structured JSON in `Section_Content__c`; raw HTML insertion is not JSON-safe. A rendered PDF may fail instead of showing a clear template error.
- The behavior is tied to this preview/render path. Existing page-break markup travels with the HTML, but the saved section flag is not honored by this preview controller.

## Recommended product changes (ranked by value; not implemented)

1. Apply visibility rules before nesting, and define whether hidden child content must be excluded from a visible host.
2. Expand structured Header/Footer and Related Objects content as parsed data, then serialize it safely; reject malformed or unsupported placements before PDF generation.
3. Validate unique section names and placeholder references when saving, and report missing or ambiguous names instead of silently omitting content.
4. Detect cycles and enforce a clear nesting-depth/size limit with a useful validation error.
5. Define and implement how embedded pins and New Page behavior should work, or explicitly disallow those combinations in the editor.
