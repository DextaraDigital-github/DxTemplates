# U4b Report: B5 Page Size CSS Mapping

## Summary
Implemented `DisplayPDFController.pageSizeCss(String size, String orientation)` and updated both `selectedSize` construction sites in `DisplayPDFController` so `B5` renders with explicit CSS Paged Media millimeter dimensions (`176mm 250mm` for Portrait, `250mm 176mm` for Landscape) while preserving `selectedPageSize = 'B5'` and leaving `resolvePageSetup` and all other page sizes unchanged.

## Verification of `renderAsPdfLWC.page`
Confirmed that every `@page` and `@page :first` rule in `force-app/main/default/pages/renderAsPdfLWC.page` places `{!selectedSize}` directly after `size: ` (lines 61, 73, 114, 122, 188, 237, 277, 327, 380, and 429).

## Changes Made (Tests First)
1. **`force-app/main/default/classes/DisplayPDFController_Test.cls`**
   - Added `testPageSizeCss()` covering all eight supported page sizes (`A3`, `A4`, `A5`, `B4`, `B5`, `Letter`, `Legal`, `Ledger`) in both `Portrait` and `Landscape` orientations.
   - Added `testB5PageSizeInConstructorAndAttachment()` verifying both the `DisplayPDFController` constructor and `DisplayPDFController.generatePDFAttachment(...)` keep `DisplayPDFController.selectedPageSize` as `'B5'` while setting `DisplayPDFController.selectedSize` to `'176mm 250mm'` (Portrait) and `'250mm 176mm'` (Landscape). All static fields are referenced via `DisplayPDFController.<field>`.
2. **`force-app/main/default/classes/DisplayPDFController.cls`**
   - Added `public static String pageSizeCss(String size, String orientation)` with ApexDoc comments explaining why `B5` uses explicit millimeter lengths.
   - Replaced `selectedSize = selectedPageSize + ' ' + selectedPageOrientation;` with `selectedSize = pageSizeCss(selectedPageSize, selectedPageOrientation);` in both the constructor and `generatePDFAttachment`.
   - Left `resolvePageSetup` untouched.

## Execution Status
- No commands were run (edit-only mode). Deployment, Apex test execution, and real PDF `/MediaBox` verification remain to be run.
