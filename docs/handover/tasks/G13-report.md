# G13 Report: Pinned items in the header and footer

## Summary
Implemented G13 (header and footer band pins) across Apex, LWC editors, the canvas designer, and unit tests (written tests-first). No commands, deployments, or test runners were executed.

## Changes made

### Apex
- `canvas/main/default/classes/DxcCanvasLayoutController.cls`
  - Added `@AuraEnabled public static void saveBandPins(Id templateId, String band, String pinsJson)` to save `pins` inside the Header or Footer `Document_Template_Section__c.Section_Content__c` JSON while preserving all other keys (`sectionsCount`, `sectionsFirstCount`, `displayOn`, `sectionsContent`, etc.) and removing `pins` when empty.
  - Enforces template lock (`ensureUnlocked`), refuses missing Header/Footer with `"Add a header first"` / `"Add a footer first"`, and validates `xMm` (`0..210`), `yMm` (`0..bandHeightMm`), `widthMm` (`5..400`), `heightMm` (`5..400` or null), `imageId` (readable `ContentVersion`), and `text` length (`<= 10000`).
  - Documented that header pins belong to the header variant shown on page 1 (first-page cells when Unique First Page Header is ticked, otherwise normal cells).
  - Updated `saveItem` so updating a `Canvas Pin (...)` section without a custom name updates its name to `Canvas Pin (<attach>)` when its attachment changes.
- `canvas/main/default/classes/DxcCanvasLayoutController_Test.cls`
  - Added tests for `saveBandPins` (header/footer persistence, `getCanvas` preservation alongside `fitBandSectionContent`, empty array removal, missing band errors, locked template checks, coordinate/dimension/image/text validation) and `Canvas Pin (<attach>)` naming.
- `force-app/main/default/classes/DisplayPDFController.cls`
  - Added `appendBandPins` and `formatMm` and wired them into the `DisplayPDFController` constructor after `fitBandImages` and before `applyHeaderMode` and `makeRepeatedImageUrlsUnique`.
  - Places each band pin in the cell under its `xMm` (`cellIndex = floor(xMm / (210 / cellCount))`, `left = xMm - cellLeftMm`), routes header pins to first-page cells when `sectionsFirstCount > 0` or normal cells otherwise, preserves `displayOn` (`first`/`notFirst`) hiding, and keeps pin images untouched by `fitBandImages` while covered by `makeRepeatedImageUrlsUnique`.
- `force-app/main/default/classes/DisplayPDFController_Test.cls`
  - Added tests for 1/2/3-cell placement, unique first-page header routing, `displayOn` (`first`/`notFirst`) modes, merge field resolution in pin text (`getTemplateSectionsForRecord`), explicit-dimension image pins, and `makeRepeatedImageUrlsUnique` across header pin and body.

### LWC Editors
- `force-app/main/default/lwc/templateHeader/templateHeader.js` & `__tests__/templateHeader.test.js`
  - Preserved `pins` from loaded `Section_Content__c` JSON across `handlesectionsave` (and cleared on creation/reload), plus Jest test.
- `force-app/main/default/lwc/templateFooter/templateFooter.js` & `__tests__/templateFooter.test.js`
  - Preserved `pins` from loaded `Section_Content__c` JSON across `handlesectionsave` (and cleared on creation/reload), plus Jest test.

### Canvas Designer
- `canvas/main/default/lwc/dxcCanvas/canvasModel.js` & `__tests__/canvasModel.test.js`
  - Extended `ATTACH` with `'header'` and `'footer'`; loaded band `pins` from header/footer JSON in `buildModel` and mapped them in `savedToSheetPosition`.
  - Allowed `movePinOnSheet` and `updatePinned` across the full sheet (`0..297` mm vertically).
  - Updated `resolvePinsForSave` to resolve pins in header/footer bands, clamp `xMm` (`0..210 - widthMm`) and `yMm` (`0..bandHeightMm`), flag `missingHeader`/`missingFooter` when the band section does not exist (keeping the pin clamped in the body), and convert pins moved back into the body to `'auto'`/`'section'`/`'first'`.
  - Updated `savePlan`, `orderedSectionIds`, and `previewPayload` to separate band pins (`headerPins`, `footerPins`) from body pin sections and delete old body pin sections when moved into a band.
- `canvas/main/default/lwc/dxcCanvas/dxcCanvas.html` & `dxcCanvas.js` & `__tests__/dxcCanvas.test.js`
  - Rendered `headerPins` inside `.band.header` and `footerPins` inside `.band.footer` (clipped by `overflow: hidden`) and `bodyPins` on `.paper`, all selectable and draggable (blocked when locked).
  - Updated the pin panel to show read-only **Header** / **Footer** with the note `"Printed with the header/footer, on every page the header/footer prints"`.
  - Wired `saveBandPins` into `handleSaveLayout` and added toast warnings `"Add a header first to pin items in it"` / `"Add a footer first to pin items in it"` when dropping into a missing band.

## Verification status
- Not executed (file-edit-only session). Please deploy and run Apex tests, Jest tests, and lint.

- Follow-up fix: clamped `movePinOnSheet` / `updatePinned` / `handlePinChange` to `PAPER.heightMm - (heightMm ?? 5)`, used `savedToSheetPosition` as the fallback in `resolvePinsForSave` so unsynced band pins stay in their band, updated the `canvasModel.test.js` sheet-clamp test and `dxcCanvas.test.js` toast assertion, and removed the unused `bounds` variable in `updatePinned`.
- Follow-up fix 2: updated `DisplayPDFController_Test.testBandPinResolvesMergeFieldsAndDisambiguatesImages` so the body image `src` assertion checks `startsWith(imgUrl)`, `contains('?dxi=')`, and differs from the header `src` instead of hard-coding `?dxi=2`.
- Follow-up fix 3: updated `DisplayPDFController.appendBandPins` (with `parseLeftPaddingPx`) to subtract each cell's effective `padding-left` in mm (`px * 25.4 / 96`, floored at `MIN_SIDE_PADDING_PX = 10`, clamped at `>= -padMm`) from `left` while keeping `top` unchanged, and added/updated Apex tests in `DisplayPDFController_Test`.
