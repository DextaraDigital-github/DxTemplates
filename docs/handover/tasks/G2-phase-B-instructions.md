# G2 Phase B: instructions (Claude's review of Phase A, and the go)

Phase A report accepted: precise, checked in the org, nothing to correct in the facts. Decisions below. Branch for Phase B: `gemini/g2b` off the feature branch (which now contains the report).

## Decisions
1. **Section-attached pins: no `targetSectionId` and no remapping.** A pin attached to a block is stored as its own Context section placed **immediately before** its target section in `Sequence__c`.
   Its HTML is the zero-height relative box with the absolute pin inside (`<div style="position:relative; height:0;">` + the positioned div + `</div>`), which gives the same origin as the preview
   (the top of the target). The relation is the adjacency; clone, export/import and reorder keep it. At save, copy the target's `Section_Visibility_Rule__c` to the pin so a hidden target hides its pin.
   `Layout_Details__c` JSON therefore is `{"kind":"pinned"|"text","attach":"first"|"every"|"section","xMm":..,"yMm":..,"widthMm":..,"text":"..."}` (no target id).
2. **`first` and `every` pins** are placed before the first flowing body section (after the Header), so page 1's origin is right. `every` uses the `margin-left:38px` rule from the README.
3. **Edits to existing code are approved ONLY as these small changes**, each with a test first (the existing tests of the class must still pass):
   - the field file `force-app/.../objects/Document_Template_Section__c/fields/Layout_Details__c.field-meta.xml` (LongTextArea 32768, visibleLines 3) and `fieldPermissions` in `Dx_Template_Access` (read+edit) and `Dx_Template_User_Access` (read);
   - `SaveDocumentTemplate.cloneDocumentTemplate` (select and copy the field), `SaveDocumentTemplatesection` (the two reads and the two copies you listed), `TemplateMigration` (SECTION_FIELDS and the export SOQL), `ImportExportData` (export SOQL).
   Test classes to keep green: `SaveDocumentTemplateClone_Test`, `TemplateMigration_Test`, `ImportExportData_Test`, and the tests of `SaveDocumentTemplatesection` (find them). Do not edit anything else in `force-app/`.
4. **New class** `canvas/main/default/classes/DxcCanvasLayoutController.cls` (+ meta, + `_Test`), `with sharing`, `WITH USER_MODE`:
   - `saveItem(Id templateId, String itemJson, Id beforeSectionId)` creates or updates the section (JSON has an optional `sectionId`); builds the HTML like `DxcCanvasController.pinnedHtml` does
     (same strings; do not edit that class: copy the logic and add a test that proves the HTML is identical for the same input); places the section by renumbering the body sections' `Sequence__c` 0..n
     (keep Header and Footer where they are); returns the section Id;
   - `deleteItem(Id sectionId)`; `getItems(Id templateId)` returns the canvas items (sections with a `Layout_Details__c`) as parsed data in order;
   - `saveItem` and `deleteItem` refuse a template that is active or was active (`AuraHandledException` with a clear message), as the editors do.
5. Add `DxcCanvasLayoutController` to `canvas/.../DX_Canvas_PoC.permissionset-meta.xml`.

## Tests required
Failing first, then green: each method; the lock; sequences stay unique and Header/Footer untouched; a section-attached pin lands right before its target and copies the visibility rule; text of `first`/`every`/`section` pins merges `{!Account.Name}`
through `DisplayPDFController.getTemplateSectionsForRecord`; clone (`cloneDocumentTemplate`), export and import keep `Layout_Details__c`; a body built from saved items equals the body `DxcCanvasController.createPreview` builds for the same payload.

## Deploy and verify
`sf project deploy start -o dxtemplates-canvas-30d -d force-app/main/default/objects/Document_Template_Section__c -d force-app/main/default/permissionsets -d force-app/main/default/classes -d canvas`
(only after the tests are written; deploy the changed existing classes together with their tests), then run all the test classes named above and `DxcCanvasController_Test`. Report the results.

## Hand back
Commit on `gemini/g2b`, do not merge, write `docs/handover/tasks/G2-phase-B-report.md` (files changed, test results with counts, deviations, open questions), then stop.
