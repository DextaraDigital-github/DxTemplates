# Candidate 1 (Applied in Working Tree): Remove `position:absolute` inside running header boxes, fix `@page :first` syntax, and unswap landscape header keys

## Rationale
- `DisplayPDFController.cls` wraps every running header cell in `position:relative` (`headerRelative`/`headerFirstRelative`) and `position:absolute` (`headerAbsolute`/`headerFirstAbsolute`). In Flying Saucer (`Blob.toPdf`), `position:absolute` inside a `position:running(...)` margin box can cause replaced elements (`<img>`) to escape or position relative to the page box on page 1 while `@page :first` still paints `first_header_left`'s white background.
- `renderAsPdfLWC.page` line 223 had `@page:first{` (missing space before `:first`) in the watermarked `'All Pages'` branch.
- `DisplayPDFController.cls` lines 399 and 401 swapped `header_left_landscape` and `header_right_landscape`.

## What to check in the PDF
- **Mode `all` + unique first (1 col & 3 col, with images)**: Page 1 must show only the `95 x 22.5 pt` first-page image on the white background (no `190 x 45 pt` normal image on page 1). Pages 2+ must show the `190 x 45 pt` normal image on the lavender background.
- **Modes `first`, `notFirst`, no unique first, and text-only**: Unchanged.

## Patch

```diff
--- a/force-app/main/default/pages/renderAsPdfLWC.page
+++ b/force-app/main/default/pages/renderAsPdfLWC.page
@@ -220,7 +220,7 @@
                         </apex:outputText>
                     }
                     
-                    @page:first{
+                    @page :first {
                     <apex:outputText rendered="{!if(isNoHeader == true,true,false)}">
                         margin-top: 0px;
                         margin-right: {!marPadList['Margin-right']};
--- a/force-app/main/default/classes/DisplayPDFController.cls
+++ b/force-app/main/default/classes/DisplayPDFController.cls
@@ -396,9 +396,9 @@
             styleList.put('first_header_left',  (String)headerMapJSON.get('first_header_left'));
             styleList.put('first_header_center',  (String)headerMapJSON.get('first_header_center'));
             styleList.put('first_header_right',  (String)headerMapJSON.get('first_header_right'));
-            styleList.put('header_right_landscape',  (String)headerMapJSON.get('header_left_landscape'));
+            styleList.put('header_right_landscape',  (String)headerMapJSON.get('header_right_landscape'));
             styleList.put('header_center_landscape',  (String)headerMapJSON.get('header_center_landscape'));
-            styleList.put('header_left_landscape',  (String)headerMapJSON.get('header_right_landscape'));
+            styleList.put('header_left_landscape',  (String)headerMapJSON.get('header_left_landscape'));
             styleList.put('first_header_left_landscape',  (String)headerMapJSON.get('first_header_left_landscape'));
             styleList.put('first_header_center_landscape',  (String)headerMapJSON.get('first_header_center_landscape'));
             styleList.put('first_header_right_landscape',  (String)headerMapJSON.get('first_header_right_landscape'));
@@ -513,14 +513,15 @@
                 //values for firstPage Header
                 if(headerfirstsectionsCount != null){
                     headerFirstRelative = 'position:relative; width:100%;overflow:hidden;height:' + firstPageHeight +';';
-                    headerFirstAbsolute = 'position:absolute; width:100%;overflow:hidden;height: '+ firstPageHeight+';';
+                    // Avoid position:absolute inside a running() margin box: Flying Saucer can leak absolute children onto page 1.
+                    headerFirstAbsolute = 'display:block; width:100%;overflow:hidden;height: '+ firstPageHeight+';';
                 }
                 //values for normal Headers
                 //headerRelative = 'position:relative; width:100%;overflow:hidden;height:' +  (Integer.valueOf(height.replace('px', '')) + 80) + 'px;';
                 //headerAbsolute = 'position:absolute; width:100%;overflow:hidden; height : '+  (Integer.valueOf(height.replace('px', '')) + 80) + 'px;';
 
                 headerRelative = 'position:relative; width:100%;overflow:hidden; height:' + height + ';';
-                headerAbsolute = 'position:absolute; width:100%;overflow:hidden; height: '+ height + ';';
+                headerAbsolute = 'display:block; width:100%;overflow:hidden; height: '+ height + ';';
 
                 //marginHeightValue = (Integer.valueOf(height.replace('px', '')) + 80) + 'px';
                 //marginFirstHeightValue = (Integer.valueOf(firstPageHeight.replace('px', '')) + 80) + 'px';
@@ -531,13 +532,13 @@
                  //values for firstPage Header
                 if(headerfirstsectionsCount != null){
                     headerFirstRelative = 'position:relative; width:100%;overflow:hidden;height:' + firstPageHeight +';';
-                    headerFirstAbsolute = 'position:absolute; width:100%;overflow:hidden;height: '+ firstPageHeight+';';
+                    headerFirstAbsolute = 'display:block; width:100%;overflow:hidden;height: '+ firstPageHeight+';';
                 }
                 //headerRelative = 'position:relative; width:100%;overflow:hidden;height: '+ (Integer.valueOf(height.replace('px', '')) + 30) + 'px;';
                 //headerAbsolute = 'position:absolute; width:100%;overflow:hidden;height: '+ (Integer.valueOf(height.replace('px', '')) + 30) + 'px;';
 
                 headerRelative = 'position:relative; width:100%;overflow:hidden;height:' + height + ';';
-                headerAbsolute = 'position:absolute; width:100%;overflow:hidden; height : '+ height + ';';
+                headerAbsolute = 'display:block; width:100%;overflow:hidden; height : '+ height + ';';
```
