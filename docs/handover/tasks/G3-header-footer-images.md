# G3: header and footer on the canvas and in the PDF (images, first page height)

Owner request (2026-12-02): an image in the header of "ZZ Canvas Edit Test" does not show properly. I tested it in the browser and in the real PDF. Facts measured:

1. **Image style.** `templateHeader.js` (about line 343) gives every header image `style="max-height:100%; max-width:100%; width:80%; margin:0 50px 0 0;"` when the image has no style of its own. The PDF engine (Blob.toPdf) **ignores `max-height:100%`**, so the image is drawn 80% of the cell wide (a 169x40 logo becomes about 600 px wide, pixelated) and the header box (`overflow:hidden`, fixed height) cuts it. The same image with `style="height:50px; width:auto;"` prints correctly in the PDF and on the canvas. Relative file URLs (`/sfc/servlet.shepherd/version/download/<ContentVersionId>`) print correctly in the PDF.
2. **First page height.** `DisplayPDFController` (constructor, about lines 413-450) uses `firstPageHeaders.height` for the first page margin (`marginFirstHeightValue`) and `normalHeaders.height` for the header box. When the template does **not** tick "Unique First Page Header" (`sectionsFirstCount` is null) the first page prints the normal header cells in the **normal** box (60px in my template), but the canvas draws the first page band with `firstHeaderHeight` (20px in my template) and the first page header style. So the canvas shows an 18px band where the PDF has 60px.

## Work (canvas first; the product class only where named)

### A. Canvas first page band (canvas only, no change to `force-app`)
- `DxcCanvasController` (`canvas/main/default/classes`): the page setup JSON must also carry the normal header height (`headerHeight` from `normalHeaders.height`) next to `firstHeaderHeight`.
- `canvasModel.js` `pageSetup`: the band height on page 1 is `firstHeaderHeight` only when the header has its own first page (`sectionsFirstCount` greater than 0); otherwise `headerHeight`. The cell styles already follow the same rule (`first_` styles only for a unique first header). Keep the old fallback `'100px'` when neither is given.
- Tests first: `canvasModel.test.js` (both cases, and the fallback) and `DxcCanvasController_Test` (the new key).

### B. Header and footer images that fit the band (product code, small and tested)
Goal: an image in a header or footer cell is never larger than the band it is in, in the PDF and on the canvas, without distorting it.
- New helper in a **new class** `canvas/main/default/classes/DxcBandImages.cls` is NOT enough for the PDF (the PDF is built by `DisplayPDFController`). So: add a public static method `DisplayPDFController.fitBandImages(String html, String bandHeight)` and call it in the constructor for the six header texts and the three footer texts, before they are stored in `leftheadertext` and so on. Rules:
  - only `<img>` tags whose style contains `max-height:100%` (the editor's default); an image with any other style the user wrote is left alone;
  - for those, replace the style declarations `max-height:100%`, `max-width:100%` and `width:80%` by `height:<H>px; width:auto;` and keep the other declarations (the right margin); `<H>` is the band height in px minus the band's top and bottom padding (`paddingtop`, `paddingbottom` of that band, 0 if missing), never less than 10;
  - first page texts use the first page height only when there is a unique first header, otherwise the normal height; footers use `footerProperties.height`;
  - null or text without `<img` is returned unchanged.
- Apply the same method to the header and footer HTML that `DxcCanvasController.getCanvas` returns (it parses the section JSON; fit each cell's `value`). Keep the stored section content unchanged (the fit is applied when printing and drawing only).
- Also change the editor so new images get a style that works in the PDF: in `templateHeader.js` and the footer editor (find with grep `max-height:100%`), use `style="height:50px; width:auto; margin:0 50px 0 0;"` as the default. Existing saved images keep working through the render-time fit above. Jest test for the editor change.
- Tests first (Apex): fit with default style, with a custom style (unchanged), no image, null, paddings, tiny height (floor 10), first page height choice. Jest: the editor default.

## Not in scope
Do not touch other features. Do not change how header columns, unique first page or the page number work.

## How we work
You cannot run commands: write the code and the tests (tests first in your files), do not deploy. I (Claude) deploy, run the Apex and Jest tests and the lint, and the browser and PDF checks, and send you the failures. Do not commit; leave the changes in the working tree, then write `docs/handover/tasks/G3-report.md` (files changed, decisions, open questions) and stop.
