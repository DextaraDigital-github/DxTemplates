# Task G2: store the canvas layout on the existing data model

Review of G1: accepted (11 tests pass, DxcCanvasController 100% covered, only the test class changed). Thank you; keep that discipline.

Branch: `gemini/g2` off `feature/document-engine-foundation`. The general rules in `gemini-backend-tasks.md` apply. This task has **two phases with a stop in between**.

## Decision (owner, 2026-12-02)
No new object. Canvas items live in `DxCPQ__Document_Template_Section__c`:
- a new **text block** is a normal Context section;
- a **pinned item** is a Context section whose `Section_Content__c` is the positioned HTML the preview already builds (see `DxcCanvasController.pinnedHtml` and the measured rules
  in `docs/experiments/canvas-poc/README.md`: first page = absolute inside `<div style="position:relative; height:0;">`, every page = `position:fixed` with `margin-left:38px`,
  with a block = absolute inside a relative wrapper of that block), so every existing generation path prints it without code changes;
- ONE new long text field on the section, `Layout_Details__c` (32768), holds JSON so the canvas can edit the item again:
  `{"kind":"pinned"|"text","attach":"first"|"every"|"section","xMm":0,"yMm":0,"widthMm":50,"targetSectionId":"<id or null>","text":"<the typed text>"}`.

## Phase A: investigation only (no code, no deploy). Write `docs/handover/tasks/G2-phase-A-report.md`
Answer with file and line references, and with a test or script result where possible:
1. `Type__c` on the section: is it a restricted picklist? Which values exist? Does a Context section with extra HTML and a JSON field pass validation and the existing triggers/flows?
2. The three generation paths (`DisplayPDFController.getTemplateSectionsForRecord` / `getTemplateSectionsMulRecords`, `documentAutomationController`, the browser path in
   `dxtemplateSelectorCmp` / `dxShowSelectedTemplate`): what do they do with a Context section; is anything filtered by name, sequence or content?
3. Which classes copy or move section fields and so would need `Layout_Details__c`: `SaveDocumentTemplate.cloneDocumentTemplate`, `CloneTemplateSection`, `TemplateMigration` (SECTION_FIELDS),
   `ImportExportData`, `SaveDocumentTemplatesection`. For each: does a missing field lose data (yes or no)? Do NOT edit them; list the exact one-line changes you propose.
4. Translations and merge fields: does `MergeFieldsClass` change the HTML of a pinned Context section (positions, inline styles)? Prove with an Apex test run in the dev org.
5. Packaging: a new field on a managed-package object, FLS in `Dx_Template_Access` and `Dx_Template_User_Access`: what must be added, and does anything block it?
6. Risks you see (section sequence numbers, the active lock, sections shown with `Section_Visibility_Rule__c`).

**STOP after Phase A. Claude reviews the report and answers; do not start Phase B before that.**

## Phase B (after approval): build
- `canvas/` only, plus the new field file and permission set entries: `Layout_Details__c`; Apex `DxcCanvasLayoutController` (with sharing, `WITH USER_MODE`) with
  `saveItem(templateId, itemJson)`, `deleteItem(sectionId)`, `getItems(templateId)`, honouring the locked (previously active) template like the editors do (refuse to save);
- tests (Apex) for each method, for the lock, and for clone / export-import / versions keeping the field (only as far as the existing classes already copy it; report the gaps);
- a test that builds the preview body from saved items and equals the body `DxcCanvasController.createPreview` builds from the same payload.
Done when all tests pass in `dxtemplates-canvas-30d`, no existing class is edited, and your report lists the proposed one-line changes to existing classes for Claude to decide.
