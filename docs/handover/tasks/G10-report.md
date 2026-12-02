# G10: Content / List view switch and toolbar headroom — Report

## What was implemented

### 1. Apex (`DxcCanvasController`)
- Added `@AuraEnabled public String relatedObject;` to `DxcCanvasController.SectionInfo`.
- In `getCanvas`, `Related Objects` sections populate `relatedObject` from `Section_Content__c` JSON (`mainChildObject`, falling back to `childObject`).
- Added Apex test `getCanvasReportsRelatedObjectForRelatedLists` in `DxcCanvasController_Test.cls`.

### 2. Model (`canvasModel.js`)
- `buildModel` now includes `relatedObject: s.relatedObject || null` on each block.

### 3. LWC (`dxcCanvas.html`, `dxcCanvas.js`, `dxcCanvas.css`)
- **Content / List switch**: Added a `lightning-button-group.view-switch` with **Content** (default) and **List** buttons in the top bar next to the zoom controls. Persists the selected view in `localStorage` under `dxcCanvas.view` wrapped in `try/catch`.
- **List view**: Hides the paper, header/footer strips, header mode note, and zoom controls, and renders a `<table class="slds-table slds-table_bordered slds-table_fixed-layout list-table">` in `.middle` with one row per block (1-based `#`) followed by pinned items:
  - `#`, `Name`, `Type` chip (`Context`, `Table`, `Related Objects`, `Clause`, `Text block`, `Pinned item`), `New page` (`utility:check` via `startsNewPage`), `Filter` (`utility:visibility_rule_assigned` with expression `title`), `Details` (`relatedObject` for Related Objects, attachment and image indicator for pinned items), and `Actions` (Move up, Move down, Filter, Delete, Edit for blocks; Edit/Remove for pinned items) reusing the existing handlers.
  - Clicking a row selects it (`selectedKey`) and updates the right panel; double-clicking opens the section editor; switching back to **Content** keeps the selection and scrolls to the selected block.
- **Toolbar headroom fix**: In `scrollKeyIntoView`, after `scrollIfNotVisible`, if a `.block` in Content view has less than `32 * this.zoom` px between `.middle`'s top and the block's top, `middle.scrollTop` is decreased by the missing amount.

### 4. Jest tests (`dxcCanvas.test.js`)
- Added tests for the Content/List switch, List view columns/chips/details/actions, row selection and double-click, disabled states at ends and when locked, `localStorage` persistence and throwing-getter safety, selection preservation when switching back to Content, and the 32px * zoom toolbar headroom calculation with mocked bounding rectangles.

## Notes for verification
- Commands were not executed in this environment; please run Jest, ESLint, and Apex tests (`DxcCanvasController_Test`) and verify in the org.
