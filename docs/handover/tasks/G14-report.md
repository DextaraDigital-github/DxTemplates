# G14 Report: First page margin without a unique first page header

## Changes
- **[DisplayPDFController.cls](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g14/force-app/main/default/classes/DisplayPDFController.cls)**:
  - In the `DisplayPDFController()` constructor, updated `marginFirstHeightValue` to use `firstPageHeight` only when `headerfirstsectionsCount != null`, and `height` (normal header height) otherwise:
    `marginFirstHeightValue = headerfirstsectionsCount != null ? firstPageHeight : height;`
  - Added an inline comment explaining why page 1 top margin follows the normal header band when no unique first-page header is enabled.
  - Verified surrounding paths remain unchanged:
    - `marginHeightValue` in both the landscape (`+ 35`) and portrait (`+ 30`) branches is unchanged.
    - `applyHeaderMode` (`first` mode copies `normalHeight` to `marginFirstHeightValue` when `headerfirstsectionsCount == null && headersectionsCount != null`; `notFirst` mode sets `marginFirstHeightValue = topMargin`) is unchanged.
    - `isNoHeader` handling is unchanged (`renderAsPdfLWC.page` sets `margin-top: 0px;` when `isNoHeader == true`).
  - No changes made to `renderAsPdfLWC.page`.

- **[DisplayPDFController_Test.cls](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g14/force-app/main/default/classes/DisplayPDFController_Test.cls)**:
  - Added `testFirstPageMarginWithoutUniqueFirstHeader` (written before the controller edit) covering:
    - Normal `60px` / first `20px` without unique first header -> `marginFirstHeightValue = '60px'`, `marginHeightValue = '90px'` (Portrait) and `'60px'` / `'95px'` (Landscape).
    - Normal `60px` / first `20px` with unique first header -> `marginFirstHeightValue = '20px'`, `marginHeightValue = '90px'` (Portrait) and `'20px'` / `'95px'` (Landscape).
    - `displayOn = 'first'` without unique first header -> `marginFirstHeightValue = '60px'`, `marginHeightValue = '15px'`.
    - `displayOn = 'notFirst'` without unique first header -> `marginFirstHeightValue = '15px'`, `marginHeightValue = '90px'`.
    - Equal heights (`60px` / `60px`) without unique first header -> `marginFirstHeightValue = '60px'`, `marginHeightValue = '90px'`.
    - No header section -> `DisplayPDFController.isNoHeader == true`.
  - Reviewed existing `marginFirstHeightValue` assertions in `testHeaderModesInConstructor`; none encoded the old differing-height bug for `sectionsFirstCount == null`, so no existing tests required adjustment.

## Verification
- Not run (no commands executed per task instructions). Ready for deployment and Apex test execution.
