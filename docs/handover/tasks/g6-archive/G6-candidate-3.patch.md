# Candidate 3: Give `marginFirstHeightValue` the same `+ 30px` headroom as `marginHeightValue`

## Rationale
In `DisplayPDFController.cls`, `marginHeightValue` adds `+ 30px` (Portrait, line 545) or `+ 35px` (Landscape, line 528) to `height`, whereas `marginFirstHeightValue` (line 548) is set to bare `firstPageHeight`. When `firstPageHeight` is small (e.g. `20px`) and the first-page cell has a `30px` image, `@page :first` has less top margin than the image height.

## What to check in the PDF
- **Mode `all` + unique first**: Check whether giving `@page :first` `+ 30px` top margin headroom allows `first_header_left` (`95 x 22.5 pt`) to render instead of `header_left` (`190 x 45 pt`), and check the y-position of the body start on page 1.

## Patch

```diff
--- a/force-app/main/default/classes/DisplayPDFController.cls
+++ b/force-app/main/default/classes/DisplayPDFController.cls
@@ -545,7 +545,7 @@
                 marginHeightValue =  (Integer.valueOf(height.replace('px', '')) + 30) + 'px'; //height;
             }
             //marginHeightValue =  (Integer.valueOf(height.replace('px', '')) + 10) + 'px';
-            marginFirstHeightValue = firstPageHeight ; //(Integer.valueOf(firstPageHeight.replace('px', '')) + 40) + 'px';
+            marginFirstHeightValue = (Integer.valueOf(firstPageHeight.replace('px', '')) + 30) + 'px';
             applyHeaderMode(headerDisplayMode, (String) pageProperries.get('margin-top'), height);
             if (marPadList == null) {
                 marPadList = new Map<String, String>();
```
