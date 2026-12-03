# L1: Live Data Preview Report

## Summary
Implemented live data preview on the canvas so designers can pick a record and see merged values (sections, Related Objects lists, header/footer bands, text blocks, and pins) plus dimmed visibility-hidden sections, while keeping all editing, saving, and `layoutSignature` strictly on raw `{!...}` template data.

## Changes Made
1. **Apex (`canvas/main/default/classes/DxcCanvasController.cls`)**:
   - Added `LivePreview` wrapper class (`recordLabel`, `sections`, `hiddenSectionIds`, `header`, `footer`, `texts`).
   - Added `@AuraEnabled(cacheable=false) public static LivePreview getLivePreview(Id templateId, Id recordId, List<String> texts)` using `WITH USER_MODE` queries and reusing `DisplayPDFController.getTemplateSectionsForRecord`, `DisplayPDFController.runTemplateProcess`, `relatedList`, `fitBandSectionContent`, `toHtml`, and `MergeFieldsClass.mergefieldsMethod` (batched via `mergeTextsBatch` for bulk safety).
   - Extracted `validateRecordForTemplate` shared with `createPreview` without changing `createPreview` output.
   - Added `recordLabelFor` to query the object's accessible name field `WITH USER_MODE` with an object-label + Id fallback.

2. **Apex Tests (`canvas/main/default/classes/DxcCanvasController_Test.cls`)**:
   - Added `getLivePreviewRejectsRecordOfWrongObject`.
   - Added `getLivePreviewMergesSectionsHeaderFooterRelatedListsTextsAndReportsHiddenSections` (Account Name, formatted AnnualRevenue, visibility rule hidden section in `hiddenSectionIds`, Related Objects list, merged header/footer, ordered `texts` with HTML escaping and `<br/>`).
   - Added `getLivePreviewHandlesBulkTextsWithinGovernorLimits` (60 texts).

3. **Canvas Model & UI (`canvas/main/default/lwc/dxcCanvas/`)**:
   - `canvasModel.js`: Exported `mergedBandCellMap` to map merged header/footer JSON into cell HTML using `bandCells`.
   - `dxcCanvas.html` & `dxcCanvas.css`: Added top-bar **Live data** `c-dxc-icon-button` (`utility:visibility`), non-shifting `lightning-spinner`, popover with `lightning-record-picker` (`object-api-name={templateObjectApiName}`, `label="Record"`, `placeholder="Search records"`) and **Show** button, slim status banner with **Stop** `c-dxc-icon-button`, `"Hidden for this record"` chip with PDF-omission tooltip on hidden sections, inline raw `lightning-textarea.text-editor` on double-click for text blocks, and `lwc:dom="manual"` rendering for merged text blocks and pins.
   - `dxcCanvas.js`: Stored merged values in `liveValues` outside `this.model` and `layoutSignature`; added `fetchLivePreview` (with stale-response guard, error toast + raw fallback, and `sessionStorage` last-record recall per template); cleared live state on template switch or **Stop**; re-fetched live data on `reload()` and after inline text block edits.

4. **Jest Tests (`canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js`)**:
   - Added `c-dxc-canvas: L1 live data preview` suite covering popover & record picker binding, `getLivePreview` call with all text blocks and pin texts, merged rendering (sections, text blocks, pins, header/footer), hidden section chip, Stop restoring raw values, Save layout & `layoutSignature` safety (no stray Save layout button and raw text saved), double-clicking a text block to edit raw text, loading spinner, and error toast fallback.

## Verification
- Did not deploy, commit, or run Apex/Jest/lint in this environment (`node_modules` not installed in worktree; `sfdx-lwc-jest` exited with missing executable).
- Ready for deployment, Apex test execution, ESLint, Jest, and browser comparison against PDF preview.
