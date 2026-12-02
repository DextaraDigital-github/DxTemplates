# U5 Report: Remove duplicate controls inside section editors; one always-visible Save; fix stray Save layout button

## Summary of changes

### 1. Section editors (`force-app/main/default/lwc`)
- **`templateContentDetails`**, **`templateTableDetails`**, **`templateRelatedObjects`**:
  - Added `@api hideVisibilityFilter = false` to hide the section visibility filter icon (`utility:filter_criteria_rule`, `handleFiltering`) when hosted by the canvas.
  - Kept the child-record filter button (`utility:filter_criteria`, `label="Apply Filter(s)"`) in `templateRelatedObjects`.
  - Added `@api hideActionButtons = false` to hide the top `Update` button and the bottom `Delete` and `Save` buttons (leaving modal dialog buttons untouched).
  - Added `@api save()` delegating to `handlesectionsave()` and returning the Apex save promise when validation passes.
  - Added `@api get dirty()` backed by `_dirty`, tracking `datasaved` state across edits, loads, resets, and saves.
- **`templateHeader`**, **`templateFooter`**:
  - Added `@api hideActionButtons = false` to hide only their `Save` button while keeping their `Delete` button.
  - Added `@api save()` delegating to `handlesectionsave()` and returning the Apex save promise.
- Updated Jest tests for all five editor components (defaults unchanged, flags hide the expected controls, `save()` triggers save once, `dirty` tracks edits and clears on save).

### 2. In-page section editor view (`canvas/main/default/lwc/dxcSectionEditorView`)
- Passed `hide-visibility-filter` and `hide-action-buttons` to `c-template-content-details`, `c-template-table-details`, and `c-template-related-objects`.
- Passed `hide-action-buttons` to `c-template-header` and `c-template-footer` (keeping their `Delete` button).
- Added a primary `Save` `lightning-button` (`variant="brand"`, class `save-btn`) on the right side of `.editor-bar` that calls `save()` on the rendered `[data-editor]` child, disabled when `templateInfo.active` / `templateInfo.previouslyActive` is true or while saving.
- Updated `jest-mocks/designer/*Stub.js` and `dxcSectionEditorView.test.js`.

### 3. Stray "Save layout" button after reload (`canvas/main/default/lwc/dxcCanvas`)
- Updated `reload()` in `dxcCanvas.js` to call `this.refreshBaseline()` after a successful server reload so any reload (page settings, template properties, watermark, activation, section filter, section save/delete) refreshes the baseline when `hasUnsavedItems()` is false.
- Removed the redundant `if (!this.error) { this.refreshBaseline(); }` blocks after `await this.reload(...)` in `handleDeleteBlock`, `handleEditorSaved`, and `handleEditorDeleted`.
- Added Jest tests in `dxcCanvas.test.js` verifying `.save-layout` is not rendered after page settings save, template properties save, watermark save, clone, section save, and order change, and remains rendered when an unsaved text block exists.

## Files touched
- `force-app/main/default/lwc/templateContentDetails/templateContentDetails.html`
- `force-app/main/default/lwc/templateContentDetails/templateContentDetails.js`
- `force-app/main/default/lwc/templateContentDetails/__tests__/templateContentDetails.test.js`
- `force-app/main/default/lwc/templateTableDetails/templateTableDetails.html`
- `force-app/main/default/lwc/templateTableDetails/templateTableDetails.js`
- `force-app/main/default/lwc/templateTableDetails/__tests__/templateTableDetails.test.js`
- `force-app/main/default/lwc/templateRelatedObjects/templateRelatedObjects.html`
- `force-app/main/default/lwc/templateRelatedObjects/templateRelatedObjects.js`
- `force-app/main/default/lwc/templateRelatedObjects/__tests__/templateRelatedObjects.test.js`
- `force-app/main/default/lwc/templateHeader/templateHeader.html`
- `force-app/main/default/lwc/templateHeader/templateHeader.js`
- `force-app/main/default/lwc/templateHeader/__tests__/templateHeader.test.js`
- `force-app/main/default/lwc/templateFooter/templateFooter.html`
- `force-app/main/default/lwc/templateFooter/templateFooter.js`
- `force-app/main/default/lwc/templateFooter/__tests__/templateFooter.test.js`
- `canvas/main/default/lwc/dxcSectionEditorView/dxcSectionEditorView.html`
- `canvas/main/default/lwc/dxcSectionEditorView/dxcSectionEditorView.js`
- `canvas/main/default/lwc/dxcSectionEditorView/dxcSectionEditorView.css`
- `canvas/main/default/lwc/dxcSectionEditorView/__tests__/dxcSectionEditorView.test.js`
- `canvas/main/default/lwc/dxcCanvas/dxcCanvas.js`
- `canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js`
- `jest-mocks/designer/templateContentDetailsStub.js`
- `jest-mocks/designer/templateTableDetailsStub.js`
- `jest-mocks/designer/templateRelatedObjectsStub.js`
- `jest-mocks/designer/templateHeaderStub.js`
- `jest-mocks/designer/templateFooterStub.js`
- `docs/handover/tasks/U5-report.md`

## Verification status
- Commands were not executed (editing only per task instructions); Jest, lint, deploy, and browser/PDF checks remain to be run.
- Follow-up fix: moved `templateRelatedObjects` `save()`/`dirty` test inside `describe('opening a saved section')`, aligned `dirty` tracking across all five editors (`false` on load/init, `true` only on user edits, `false` only after successful save) with after-load `dirty` tests, updated `dxcCanvas.test.js` block selectors to `findAll(element, '.block')[0]`/`[1]`, and removed conditional `expect` in `dxcSectionEditorView.test.js`.
- Follow-up fix 2: in `dxcCanvas.js`, `reload()` now sets `pendingPinSync` to `'all'` when `!hasUnsavedItems()` and `renderedCallback()` refreshes the baseline after `syncPinsToSheet` (guarded by `mode === 'all' && !this.draggingPinKey && !this.hasUnsavedItems()`), with Jest tests in `dxcCanvas.test.js` reproducing the post-render pin sync on reload and verifying real pin drags still show `.save-layout`.
