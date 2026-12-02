# G6b Report: Make Repeated Image URLs Unique

## Summary
Implemented `DisplayPDFController.makeRepeatedImageUrlsUnique(List<String> htmlParts)` and wired it into the `DisplayPDFController` constructor, with Apex unit tests added first in `DisplayPDFController_Test`.

## Changes
- **[DisplayPDFController_Test.cls](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g6b/force-app/main/default/classes/DisplayPDFController_Test.cls)** (tests added first):
  - `testMakeRepeatedImageUrlsUnique`: covers two identical URLs in one part, across parts, three uses (`?dxi=2`, `?dxi=3`), URLs that already have `?` (`&dxi=2`) across `/sfc/servlet.shepherd/`, `/servlet/servlet.FileDownload`, and `/servlet/servlet.ImageServer`, single quotes and varied attribute order, distinct URLs untouched, `https://` and `data:` URLs untouched, text without images, and `null`/blank list elements preserving their indices.
  - `testConstructorMakesRepeatedHeaderImageUrlsUnique`: verifies that when normal header and unique first-page header use the same internal image with different styles, the normal header keeps the original `src`, the first-page header gets `?dxi=2`, and the body (`displayText`) is unchanged when it has no repeated image.
- **[DisplayPDFController.cls](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g6b/force-app/main/default/classes/DisplayPDFController.cls)**:
  - Added `SRC_ATTR_PATTERN`, `public static List<String> makeRepeatedImageUrlsUnique(List<String> htmlParts)`, and private helpers `rewriteRepeatedImgSrcs`, `rewriteSingleImgSrc`, `isInternalImageUrl`, and `stripDxiParam`.
  - Called `makeRepeatedImageUrlsUnique` in `DisplayPDFController()` after `fitBandImages`, body preparation, and `applyHeaderMode` on the 9 band texts (`leftheadertext`, `centerheadertext`, `rightheadertext`, `leftfirstheadertext`, `centerfirstheadertext`, `rightfirstheadertext`, `leftfootertext`, `centerfootertext`, `rightfootertext`) plus `displayText`, assigning the results back in order.

## Verification
- No commands were run (edit-only mode). Ready for deployment, Apex test execution, and PDF verification.
