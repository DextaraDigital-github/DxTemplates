# G5: Header Modes — Report

## Files Changed
- `force-app/main/default/classes/DisplayPDFController_Test.cls` — added `testHeaderModeHelper` and `testHeaderModesInConstructor` covering `all`, `first`, and `notFirst` modes, with and without Unique First Page Header, Portrait and Landscape, and null/bad/unknown JSON inputs.
- `force-app/main/default/classes/DisplayPDFController.cls` — added `public static String headerMode(String headerSectionJson)` and constructor handling (`applyHeaderMode`, `copyNormalHeaderStylesToFirstPage`, `clearHeaderRules`, `headerModeFromMap`) without modifying `renderAsPdfLWC.page`.
- `force-app/main/default/lwc/templateHeader/__tests__/templateHeader.test.js` — added Jest tests for default `'all'`, loading/saving each `displayOn` value, and disabled state when locked.
- `force-app/main/default/lwc/templateHeader/templateHeader.html` — added the "Show header on" `lightning-combobox` next to "Unique First Page Header", bound to `disabled={isDisabled}`.
- `force-app/main/default/lwc/templateHeader/templateHeader.js` — added `displayOn` state (default `'all'`), `displayOnOptions`, `handleDisplayOnChange`, load/reset handling, and saving `obj.displayOn` in `handlesectionsave`.
- `canvas/main/default/lwc/dxcCanvas/__tests__/canvasModel.test.js` — added Jest test for `pageSetup` under `all`, `first`, and `notFirst` modes and `laterPagesHaveHeader`.
- `canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js` — added Jest test for the `.header-mode-note` under the header strip and header cell visibility in `notFirst` mode.
- `canvas/main/default/lwc/dxcCanvas/canvasModel.js` — updated `pageSetup` to compute `headerMode`, `laterPagesHaveHeader`, page 1 `top` (`margin-top` for `notFirst`), and empty `header` cells for `notFirst`.
- `canvas/main/default/lwc/dxcCanvas/dxcCanvas.js`, `dxcCanvas.html`, `dxcCanvas.css` — added `headerModeNote` and `.header-mode-note` under `.header-strip`.

## Decisions
1. **No changes to `renderAsPdfLWC.page`:** The Visualforce page outputs `{!sanitizedHeaderJSON[...]}`, `{!marginHeightValue}`, `{!marginFirstHeightValue}`, `{!headerRelative}`, `{!headerAbsolute}`, `{!headerFirstRelative}`, `{!headerFirstAbsolute}`, and gates `@page :first` / `<div class="first_header_*">` on `headerfirstsectionsCount`.
   - Because `sanitizedHeaderJSON` is built before `docrec.Document_Content__c` is parsed, `clearHeaderRules` updates both `styleList` and `sanitizedHeaderJSON` directly with the minimal `div.<name> { position: running(<name>); }` rule (avoiding `ensureMinimumSidePadding` adding side padding back).
   - When `headerfirstsectionsCount == null` (Unique First Page Header is unticked), `@page :first` in `renderAsPdfLWC.page` would inherit `element(header_*)` from `@page`:
     - In `first` mode, we copy normal `header_*` styles and `normalHeight` to `first_header_*` / `headerFirst*` / `marginFirstHeightValue` and set `headerfirstsectionsCount = headersectionsCount` before clearing normal `header_*`, so page 1 renders identically to `all` mode while pages 2+ render no header.
     - In `notFirst` mode, we set `headerfirstsectionsCount = headersectionsCount` (when `headersectionsCount != null`) and clear `first_header_*`, so `@page :first` overrides `@top-*` with empty `first_header_*` instead of inheriting normal `header_*`.
2. **`DxcCanvasController.getCanvas`:** Already passes `Section_Content__c` (including `displayOn`) unchanged to `dxcCanvas`.

## Open Questions / Verification Needed
- Tests and linters could not be run in this environment (edit-only mode). Please deploy and run `DisplayPDFController_Test`, LWC Jest (`templateHeader`, `canvasModel`, `dxcCanvas`), ESLint, and verify the 6 combinations in the real PDF browser preview.
- Post-deploy/lint fixes: updated static field references (`DisplayPDFController.headerRelative`, `headerAbsolute`, `headerFirstRelative`, `headerFirstAbsolute`) in `DisplayPDFController_Test.cls`, reset those static fields (and `isNoHeader`) at the start of the `DisplayPDFController` constructor, and removed conditional `expect` in `dxcCanvas.test.js` by parameterizing `expectedHeaderCells` in `it.each`.
