# U4 Report: Page Size and Orientation on the Template

## Summary
Implemented template-level paper size (`A3`, `A4`, `A5`, `B4`, `B5`, `Letter`, `Legal`, `Ledger`) and orientation (`Portrait`, `Landscape`) across the PDF controller, canvas backend, canvas geometry/UI, page settings modal, and old builder JSON preservation, following tests-first.

## Changes

### 1. Storage & Resolution Rule (Product Code)
- [DisplayPDFController.cls](file:///force-app/main/default/classes/DisplayPDFController.cls):
  - Added `public static Map<String, String> resolvePageSetup(String paramSize, String paramOrientation, String templatePropertiesJson)` validating against `VALID_PAGE_SIZES` (`A3`, `A4`, `A5`, `B4`, `B5`, `Letter`, `Legal`, `Ledger`) and `'Landscape'` / `'Portrait'`. Explicit non-blank parameters win; blank parameters fall back to `pageSetup` in `PDF_Page_Properties__c`, then to `A4` / `Portrait`.
  - Updated constructor to resolve `selectedPageSize`, `selectedPageOrientation`, `selectedSize`, and `isLandscape` via `resolvePageSetup`.
- [DisplayPDFController_Test.cls](file:///force-app/main/default/classes/DisplayPDFController_Test.cls):
  - Added `testResolvePageSetup` and `testConstructorUsesTemplatePageSetupWhenParamsBlank`.

### 2. Canvas Backend & Preview
- [DxcCanvasController.cls](file:///canvas/main/default/classes/DxcCanvasController.cls):
  - Added `pageSize` and `pageOrientation` to `TemplateInfo` and populated them in `getCanvas`, plus included `pageSize` and `pageOrientation` in `pageSetup` JSON.
  - Updated `renderPreview` to query `Document__c.Document_Template__r.PDF_Page_Properties__c`, resolve size and orientation via `DisplayPDFController.resolvePageSetup`, and pass them to `PdfEngine.render`.
  - Added `sheetBoundsMm` so `createPreview` validates pin coordinates against larger/landscape sheets while keeping existing A4 limits.
- [DxcCanvasLayoutController.cls](file:///canvas/main/default/classes/DxcCanvasLayoutController.cls):
  - Updated `saveItem` and `saveBandPins` to use `DxcCanvasController.sheetBoundsMm(t.PDF_Page_Properties__c)` for pin coordinate validation.
- [DxcCanvasController_Test.cls](file:///canvas/main/default/classes/DxcCanvasController_Test.cls):
  - Added `getCanvasAndPreviewUseTemplatePageSizeAndOrientation`.

### 3. Canvas Geometry & UI
- [canvasModel.js](file:///canvas/main/default/lwc/dxcCanvas/canvasModel.js):
  - Added `SHEET_SIZES_MM` and `sheetGeometry(size, orientation)` (swapping width/height for `Landscape`).
  - Updated `pageSetup` to compute sheet dimensions, expose `pageSize`, `pageOrientation`, `widthMm`, `heightMm`, `widthPx`, `heightPx`, and pass orientation to `bandCells` so `_landscape` header styles are used when `Landscape`.
  - Updated `zoomFor`, `pageBodyBounds`, `addPinned`, `movePinOnSheet`, `resolvePinsForSave`, and `updatePinned` to derive sheet dimensions from `model.page` while keeping the `10 mm` / `7.4 mm` (`38 px` / `28 px`) text area inset unchanged.
- [canvasModel.test.js](file:///canvas/main/default/lwc/dxcCanvas/__tests__/canvasModel.test.js):
  - Added `page size and orientation geometry (U4)` suite.
- [dxcCanvas.js](file:///canvas/main/default/lwc/dxcCanvas/dxcCanvas.js), [dxcCanvas.html](file:///canvas/main/default/lwc/dxcCanvas/dxcCanvas.html), [dxcCanvas.css](file:///canvas/main/default/lwc/dxcCanvas/dxcCanvas.css):
  - Applied dynamic inline `width` and `min-height` on `.paper`, `height` on `.watermark-layer`, `width` on `.strip` / `.strip-note`, and sheet width in `zoomFor`.
  - Added read-only `.page-setup-label` (`A4 · Portrait`, etc.) next to zoom with `title="Paper size and orientation: change it in Template > Page settings"`.
  - Updated `handlePinChange` bounds to use `sheetWidthMm` / `sheetHeightMm`.
- [dxcCanvas.test.js](file:///canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js):
  - Added `c-dxc-canvas: page size and orientation (U4)` suite.

### 4. Page Settings Modal & Old Builder Preservation
- [dxcPageSettings.js](file:///canvas/main/default/lwc/dxcPageSettings/dxcPageSettings.js), [dxcPageSettings.html](file:///canvas/main/default/lwc/dxcPageSettings/dxcPageSettings.html), [pageSettingsDefaults.js](file:///canvas/main/default/lwc/dxcPageSettings/pageSettingsDefaults.js), [pageSettingsUtils.js](file:///canvas/main/default/lwc/dxcPageSettings/pageSettingsUtils.js):
  - Expanded `pageTypeOptions` to all 8 presets (`A3`, `A4`, `A5`, `B4`, `B5`, `Letter`, `Legal`, `Ledger`).
  - Added **Paper size** and **Orientation** comboboxes (disabled when active/previouslyActive), loading from and saving into `pageSetup`.
- [dxcPageSettings.test.js](file:///canvas/main/default/lwc/dxcPageSettings/__tests__/dxcPageSettings.test.js):
  - Added test for loading, editing, saving, and locking `Paper size` and `Orientation`.
- [templateDesignerCMPUtils.js](file:///force-app/main/default/lwc/templateDesignerCMP/templateDesignerCMPUtils.js), [templateDesignerCMPUtils.test.js](file:///force-app/main/default/lwc/templateDesignerCMP/__tests__/templateDesignerCMPUtils.test.js):
  - Preserved unknown top-level keys (such as `pageSetup`) from `thisObj.jsonStr` when saving from the old builder, with a unit test.

## Notes
- Commands were not executed in this environment (edit-only mode); Apex tests, Jest tests, lint, and PDF MediaBox verification are ready to run on deploy.
- **Feedback 1 fix:** Updated `testConstructorUsesTemplatePageSetupWhenParamsBlank` in `DisplayPDFController_Test.cls` to reference `DisplayPDFController.selectedPageSize`, `DisplayPDFController.selectedPageOrientation`, `DisplayPDFController.selectedSize`, and `DisplayPDFController.isLandscape` statically, and reset those static fields at the start of the `DisplayPDFController` constructor.
- **Feedback 2 fix:** Updated `DxcCanvasController.renderPreview` to query `Document__c` into a `List<Document__c>` (`LIMIT 1`) and fall back to `DisplayPDFController.resolvePageSetup(null, null, null)` (`A4` / `Portrait`) when no row is returned or `Document_Template__r` is null, and added `renderPreviewFallsBackToA4PortraitWhenDocumentOrTemplateMissing` in `DxcCanvasController_Test.cls` while keeping `renderingAPreviewReturnsTheEngineResult` unchanged.
