# G12 Report: Pinned Items Free Move and Link on Save

## Summary of Changes

### 1. Tests Written First
- **Jest ([canvasModel.test.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g12/canvas/main/default/lwc/dxcCanvas/__tests__/canvasModel.test.js))**:
  - Updated pinned item tests for `auto` default, transient sheet coordinates (`sheetXMm`, `sheetYMm`) kept separate from saved fields, and clamping to the body area (`0..PAPER.widthMm - widthMm`, header bottom to footer top).
  - Updated `pinStyle` test for paper-relative sheet coordinates.
  - Added tests for `findTargetBlock` (inside a block, between blocks, above first, below last, empty), `resolvePinsForSave` (auto + unsaved text block, negative left offset into margin, safety clamps on left/right/top/bottom and `clamped` flag), and `savedToSheetPosition` / `syncPinsToSheet`.
- **Jest ([dxcCanvas.test.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g12/canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js))**:
  - Updated existing pin save/blur tests for `auto` default and 210 mm paper width (`160` mm max left for 50 mm pin).
  - Added G12 suite covering: `auto` default, live `"Will be linked to: <section>"` note and `.pin-target` dashed block highlight while dragging, stopping at header/footer bands, Save layout linking over mocked `.block` `getBoundingClientRect` rectangles (including unsaved text blocks), safety clamp + `ShowToastEvent` toast, post-load `renderedCallback` sheet coordinate sync, and locked-template drag prevention.
- **Apex ([DxcCanvasController_Test.cls](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g12/canvas/main/default/classes/DxcCanvasController_Test.cls), [DxcCanvasLayoutController_Test.cls](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g12/canvas/main/default/classes/DxcCanvasLayoutController_Test.cls))**:
  - Added `createPreviewValidatesPinCoordinateRanges` and `saveItemValidatesPinCoordinateRangesAndMatchesPreview` verifying boundary acceptance (`xMm`: `-8..250`, `yMm`: `0..400` for `section`, `0..292` for `first`/`every`) and `AuraHandledException` rejection (`xMm`: `-9`, `251`; `yMm`: `-1`, `401`, `293`).

### 2. Model ([canvasModel.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g12/canvas/main/default/lwc/dxcCanvas/canvasModel.js))
- Added `PAPER = { widthMm: 210, heightMm: 297 }` and `'auto'` to `ATTACH`.
- Added `pageBodyBounds(page)`, `movePinOnSheet(model, key, sheetXMm, sheetYMm, pinHeightMm)`, `findTargetBlock(sheetYMm, blockRects)`, `savedToSheetPosition(pin, page, blockTopMm)`, `syncPinsToSheet(model, blockTopsByKey, { onlySection })`, and `resolvePinsForSave(model, blockRects, pinHeightsByKey)`.
- `addPinned` now defaults to `attach: 'auto'` with initial transient `sheetXMm`, `sheetYMm`.
- `pinStyle` positions pins using `sheetXMm`, `sheetYMm` (falling back to `xMm`, `yMm`).
- `layoutSignature` includes rounded `sheetXMm` / `sheetYMm` so dragging reveals `Save layout` without mutating saved fields (`attach`, `blockKey`, `xMm`, `yMm`).

### 3. LWC ([dxcCanvas.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g12/canvas/main/default/lwc/dxcCanvas/dxcCanvas.js), [dxcCanvas.html](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g12/canvas/main/default/lwc/dxcCanvas/dxcCanvas.html), [dxcCanvas.css](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g12/canvas/main/default/lwc/dxcCanvas/dxcCanvas.css))
- Rendered all pins (`allPins`) directly inside `.paper` so they move freely over the entire body area (including side margins) independent of block DOM nesting.
- Added `measureBlockRects()` and `measurePinHeights()` using `getBoundingClientRect()` divided by `this.zoom * MM_PX`.
- Updated `renderedCallback` with one-shot `pendingPinSync` (`'all'` on template load, `'section'` on block reorder/reload) so saved section pins follow their block when moved, while unsaved `auto` pins stay put on the sheet.
- Updated `handlePinDown`, `handlePinChange`, `handlePinBlur`, `handleSaveLayout`, and `handlePreview` (and blocked pin drag/edit on locked templates).
- Replaced the manual `Block` combobox in the pin panel with the live `"Will be linked to: <section name>"` note and added `.block.pin-target` dashed outline while dragging.

### 4. Apex ([DxcCanvasController.cls](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g12/canvas/main/default/classes/DxcCanvasController.cls), [DxcCanvasLayoutController.cls](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g12/canvas/main/default/classes/DxcCanvasLayoutController.cls))
- Added `validateX(Object)` (`-8..250`) and `validateY(Object, String)` (`0..400` for `section`, `0..292` for `first`/`every`) in both controllers, keeping HTML output identical.

## Decisions & Notes
- **Sheet coordinates in `.paper`**: Rendering all pins directly inside `.paper` avoids coordinate-origin jumps when dragging across blocks or into margins, while `syncPinsToSheet` keeps saved `section` pins aligned with their block after load or reorder.
- **Preview with unsaved `auto` pins**: `handlePreview` resolves pins via `resolvePinsForSave` on a transient copy so previewing before saving works without mutating `this.model`.
- **Verification**: Not executed locally (command execution disabled per task rules). Needs `npm run lint`, `npm test`, Apex deployment + tests, and real PDF verification.
- **Follow-up fixes**: Restricted `renderedCallback` `refreshBaseline()` to `mode === 'all'` so drag-reordering blocks keeps `Save layout` visible, included a Header section in the `savedToSheetPosition` test so `page.top` is `70px`, mocked `.paper`/`.block` rects in the older auto-pin save test, and removed unused `PAGE` import in `canvasModel.test.js`.
