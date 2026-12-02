# G4: an image in a pinned item

Owner request (2026-12-02): "I really like the pinned item concept. Can we put an image in it?"

## Behaviour wanted
- A pinned item is either **text** (today) or an **image**. The image is a file (ContentVersion) the user uploads in the right panel; the panel shows a thumbnail, a "Remove image" button and the existing position fields (From left, From top, Width in mm; height follows the picture's proportion). Same attach choices as text pins (first page, every page, a section) and same dragging on the page.
- On the canvas the image is drawn at the pin's place with the width in mm. In the PDF it prints at the same place (verified facts below).
- Saved on the existing model: the pin section's HTML contains `<img src="/sfc/servlet.shepherd/version/download/<ContentVersionId>" style="width:<W>mm; height:auto;">` inside the positioned div, and `Layout_Details__c` gets `"imageId":"<ContentVersionId>"` (the text stays, may be empty).

## Facts already measured (do not re-test)
- A relative `/sfc/servlet.shepherd/version/download/<ContentVersionId>` URL inside the HTML prints correctly in the PDF (header images use it). It must be the id of a **ContentVersion** (068...), not the document.
- The PDF engine ignores `max-height:100%`; give images an explicit `width` in mm and `height:auto`.
- `dxcWatermark` (canvas/.../lwc/dxcWatermark) already uploads a file with `lightning-file-upload`; copy that pattern (accepted types .png .jpg .jpeg .gif; the upload event's `detail.files[0].contentVersionId` is the id). In Jest `lightning-file-upload` is a stub.
- A popup cannot `dispatchEvent`; the canvas itself (not a popup) hosts the pin panel, so a normal handler is fine.

## Work (canvas only: `canvas/main/default`; no change to `force-app`)
1. `canvasModel.js`: a pinned item may have `imageId`; `addPinned` unchanged (text pin); new `setPinImage(model, key, imageId)` / clearing; `layoutOf` and `buildModel` read and write `imageId`; `savePlan` JSON includes `imageId`; `previewPayload` sends it; an image pin with no text is valid; `pinStyle` unchanged. Jest first.
2. Apex, both builders of the pin HTML must stay identical (`DxcCanvasController.pinnedHtml` for the preview and `DxcCanvasLayoutController` for the saved section; there is already a test that proves they are equal: extend it): if `imageId` is a valid Salesforce Id of a ContentVersion the user can read (check with a `WITH USER_MODE` query, otherwise `AuraHandledException`), the positioned div contains the `<img>` above instead of the merged text (when both are given, image first then the text below it). Escape nothing in the URL (it is an Id). Apex tests first: image only, image plus text, bad id, id of another object, equality of the two builders, `getItems` returns `imageId`.
3. `dxcCanvas.html/js/css`: in the pin panel an "Image" area (upload button, thumbnail from the same download URL at 60px high, "Remove image"); on the page an image pin shows the `<img>` with `width: <W>mm` (CSS) and the dashed outline as for text. Jest: upload sets `imageId`, remove clears it, a pin with image saves the expected payload, Save layout enabled after the change.
4. Docs: add a line to `docs/roadmap/feature-inventory.md` (pinned items: image) and the README of the canvas folder if it lists pin features.

## How we work
You cannot run commands: write the code and the tests (tests first in your files), do not deploy. I (Claude) deploy, run the Apex and Jest tests and the lint, and do the browser and PDF checks, then send you the failures. Do not commit; leave the changes in the working tree and write `docs/handover/tasks/G4-report.md` (files changed, decisions, open questions), then stop.
