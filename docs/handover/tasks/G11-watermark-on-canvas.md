# G11: draw the watermark on the canvas

Owner question (2026-12-02): "we are not previewing the watermark on the canvas, so if I add a text or image in the watermark I cannot see it. Is it expected?" Answer: not intended; the canvas only knows `hasWatermark`. Part of `docs/roadmap/canvas-round2-plan.md`.

## How the product stores and prints it (read the code, I measured the PDF)
- `Document_Template__c.Watermark_Data__c` is a JSON **array** of entries (see `canvas/main/default/lwc/dxcWatermark/dxcWatermark.js` lines ~215-245): one for the text watermark (`isPrimary`, `contentVersionID` = the id of a **generated PNG file** of the text, `pageOption`, `fontsize`, `opacity`) and one for the image watermark (`isPrimary`, `contentVersionID`, `pageOption`, `opacity`, `originalImageCVId`). Text watermarks are drawn into a canvas element by the dialog, saved as a PNG file; opacity is already part of that picture. Only the entry with `isPrimary == true` is printed.
- The PDF (`DisplayPDFController` constructor, about lines 328-346 and `renderAsPdfLWC.page`) takes the primary entry, `pageOption` = the text **before** `' - '` of the stored option (values: `All Pages`, `All Pages Except First Page`, `Only First Page`), and uses the page background image `/sfc/servlet.shepherd/version/renditionDownload?rendition=ORIGINAL_Png&versionId=<contentVersionID>` with `background-repeat: no-repeat; background-position: center`. The engine ignores `background-size`, so the picture is drawn at its **natural size** at 96 dpi: measured in the real PDF for the owner's test watermark, 600 x 600 pt (800 x 800 CSS px), centered horizontally and vertically on the A4 page, behind all content (page 1 matrix `600 0 0 600 -2.36 120.94`).

## Behaviour wanted
- `DxcCanvasController.getCanvas` returns the printed watermark: new fields on `TemplateInfo`, for example `watermarkVersionId` and `watermarkPages` (`all`, `exceptFirst`, `onlyFirst`), parsed from `Watermark_Data__c` with the rule above (primary entry; ignore invalid JSON; none when no primary or the id is blank). Keep `hasWatermark`.
- The canvas draws the picture on the paper: an `<img>` (URL: `/sfc/servlet.shepherd/version/renditionDownload?rendition=ORIGINAL_Png&versionId=<id>`; check it loads in the browser, fall back to `/sfc/servlet.shepherd/version/download/<id>` on error) absolutely placed **centered on page 1** (use the paper's width and the A4 page height 1123 px, like the PDF), at its natural size, `z-index` below the content (`pointer-events: none`), not selectable, not part of the content flow (no layout change). The canvas page is one sheet, so draw it once on page 1; for `Only First Page` and `All Pages` it is drawn, for `All Pages Except First Page` it is **not drawn** on page 1 (the page note below says so).
- A small note under the header strip row, the same style as the header mode note: `Watermark: all pages` / `first page only` / `all pages except the first` (and nothing when there is no watermark). Clicking the note opens the existing watermark dialog (`dxcWatermark`), the same as the Template tab button does.
- After the watermark dialog saves, the canvas refreshes and the picture appears (or disappears) without a reload.
- Not draggable, not editable on the page.

## Tests first
Apex (`DxcCanvasController_Test`): no watermark, text-only entry, image entry primary, both entries with the second primary, bad JSON, each page option string. Jest (`dxcCanvas.test.js`, `canvasModel.test.js`): image rendered with the right URL and style when set, none when not; the three page options and the note text; click on the note opens the dialog; refresh after save.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy. I (Claude) deploy, run Apex and Jest and lint, check in the browser and compare with the real PDF (position and size). Do not commit; leave changes in the working tree and write `docs/handover/tasks/G11-report.md`, then stop.
