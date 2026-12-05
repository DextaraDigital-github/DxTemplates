# Dynamic rows and section-nesting fix

Verified 2026-12-05 in `dxtemplates-canvas-30d`.

## Changes

- `MergeFieldsClass.embedTables` JSON-escapes embedded Table HTML when the host section content is a valid JSON object/array. Ordinary HTML replacement remains unchanged. Missing `##Section name##` references and cyclic Table references now emit `WARN` debug messages without changing their expansion behavior or the existing five-pass cap.
- `tableModel.js` round-trips the versioned `dxTableV1` extension and unknown `Section_Details__c` keys. With no extension, the static-table fixtures retain their HTML and legacy details.
- `dxcTableEditor` adds **Repeat rows from related records** with a child relationship, template row, sort field/direction and 1–200 row limit. The row can use scalar merge fields such as `{!Opportunity.Name}`. A fixed row can use `{{total:Amount}}` for a total of the returned rows.
- Apex resolves the configured child relationship from the parent describe, validates readable child/lookup/sort/merge/total fields, queries once per table and parent, and orders by the configured field plus `Id ASC` for deterministic ties. Repeated scalar values are HTML-safe; totals are computed from the sorted, limited row set. The stored section is not rewritten during generation. No CSS outside the PDF-safe existing table markup was added.

## Verification

| Check | Result |
|---|---|
| `npx jest --runInBand` | **Passed:** 42 suites, 652 tests |
| `ESLINT_USE_FLAT_CONFIG=false npx eslint "canvas/**/lwc/**"` | **Passed** |
| Deploy of `canvas` and the changed Apex classes/tests | **Succeeded** (`0Afh9000001OSNZCA4`; `Status=Succeeded`, no component failures) |
| `PlaceholderMerge_Test` Apex run | **Passed:** 21/21 (`707h9000008gfQy`), including JSON-safe header embedding, zero/multiple child rows, sorting/limit/totals, and bulk/multi-PDF entry points |
| Real canvas PDF | **Passed:** one-page, 1,576-byte PDF. Extracted text: `Name Amount ZZ Dyn Test A & Sons $12.50 Selected total $12.50`. `ZZ Dyn Test B` and `$99.00` were absent, confirming sort/limit and post-limit total behavior. |

The real-PDF fixture was the throwaway `ZZ Dyn Test` Account, its two `ZZ Dyn Test` Opportunities, template, section, preview Document and PDF Attachment. `docs/tools/dynamic-rows/04_cleanup.apex` completed successfully and removed those records. The preview also logged the previously observed, caught language-configuration query error because this org lacks `DxCPQ__Document_Language__c` on Account; PDF generation still succeeded. No org security settings were changed.
