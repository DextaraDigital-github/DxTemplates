# G11 Report: Watermark on Canvas & Top Bar Wrapping Fix

## Summary of Changes

### 1. Apex (`DxcCanvasController`)
- [DxcCanvasController.cls](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g11/canvas/main/default/classes/DxcCanvasController.cls):
  - Added `@AuraEnabled public String watermarkVersionId;` and `@AuraEnabled public String watermarkPages;` to `TemplateInfo` while keeping `hasWatermark`.
  - Added `readWatermark` and `watermarkPagesOf` to parse `Document_Template__c.Watermark_Data__c` (JSON array), pick the entry with `isPrimary == true` and non-blank `contentVersionID`, map `pageOption` (text before `' - '`) to `'all'`, `'exceptFirst'`, or `'onlyFirst'`, and ignore malformed JSON or missing/blank primary entries.
- [DxcCanvasController_Test.cls](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g11/canvas/main/default/classes/DxcCanvasController_Test.cls):
  - Added `getCanvasExtractsPrimaryWatermarkAndPageOption` covering no watermark, bad JSON, text-only primary, image-only primary, both entries with second primary, no primary / blank id, and all page option strings.

### 2. LWC Model & Component (`dxcCanvas`)
- [canvasModel.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g11/canvas/main/default/lwc/dxcCanvas/canvasModel.js):
  - Added `watermarkView(template)` returning `{ versionId, url, fallbackUrl, showOnPage1, note }` (or `null` when no primary watermark version id is set).
- [dxcCanvas.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g11/canvas/main/default/lwc/dxcCanvas/dxcCanvas.js):
  - Added `watermarkInfo`, `watermarkNote`, `showWatermarkOnPage1`, `watermarkUrl`, `watermarkFallback` state (reset on `loadTemplate` and `reload`), and `handleWatermarkError` to fall back to `/sfc/servlet.shepherd/version/download/<id>` if the `ORIGINAL_Png` rendition fails.
- [dxcCanvas.html](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g11/canvas/main/default/lwc/dxcCanvas/dxcCanvas.html):
  - Rendered `.watermark-layer` + `img.watermark-img` inside `.paper` when `showWatermarkOnPage1` is true.
  - Added `.strip-note.watermark-note` under `.header-mode-note` that opens `DxcWatermark` (`onclick={handleWatermark}`).
  - Added `poc-note` class and `title` on the top bar badge.
- [dxcCanvas.css](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g11/canvas/main/default/lwc/dxcCanvas/dxcCanvas.css):
  - Positioned `.watermark-layer` over page 1 (`width: 100%; height: 1123px; z-index: 0; pointer-events: none; user-select: none; overflow: hidden;`) centered via flex, with `.watermark-img` at natural size (`max-width: none; max-height: none; width: auto; height: auto;`) and `.band, .sheet` at `z-index: 1`.
  - Updated `.bar`, `.pick` (`min-width: 14rem`), `.poc-note` (`text-overflow: ellipsis`), and `.zoom` (`white-space: nowrap`) to stay on one row at `>= 1100px`, wrapping only below `1100px`.
- [canvasModel.test.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g11/canvas/main/default/lwc/dxcCanvas/__tests__/canvasModel.test.js) & [dxcCanvas.test.js](file:///C:/Users/Dell/OneDrive - DEXTARA DIGITAL PRIVATE LIMITED/Desktop/VS/DXTemplates-g11/canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js):
  - Added unit and component tests for `watermarkView`, page-1 watermark rendering, URL fallback on `error`, all three page options and notes, clicking the note to open `DxcWatermark`, and refreshing the canvas after save.

## Verification
- Not run (read/edit-only mode; no commands executed). Ready for deployment, Apex tests, Jest, lint, and browser verification against a real PDF.
