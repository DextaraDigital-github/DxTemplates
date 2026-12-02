# G8: width AND height (aspect ratio) of a pinned image

Owner request (2026-12-02): "Can we also adjust the aspect ratio (the height and width) of the image?" I agree. Today (G4) an image pin only has a width in mm; the height follows the picture's own proportion.

## Behaviour wanted
- Pin panel for an image pin: **Width (mm)** and **Height (mm)** fields, and a **Keep proportions** checkbox (checked by default).
  - Keep proportions on: changing the width sets the height from the picture's natural ratio, and the other way round.
  - Keep proportions off: width and height are independent (the picture may be stretched, the user's choice).
  - A **Reset size** button: back to natural proportion at the current width (height cleared to auto).
- The natural ratio comes from the loaded picture on the canvas (`naturalWidth / naturalHeight` of the `<img>` shown in the pin panel thumbnail or on the page; read it in the `onload` handler and keep it in component state, not in the saved data).
- Saved data: the pin's layout JSON gets `heightMm` (number or null/absent = automatic height) and `keepRatio` (boolean, default true). Existing saved image pins (no `heightMm`) keep working: height automatic.
- On the canvas the pin is drawn with `width: Wmm; height: Hmm` (or `height:auto` when `heightMm` is empty). In the PDF the same: `<img src="..." style="width:Wmm; height:Hmm;">` or `height:auto`. Explicit pixel/mm size works in the PDF engine; percentages and `max-height` do not.
- The pin's outline box on the canvas follows the image size (so the user sees what is selected).
- Dragging stays as today. (Resizing by dragging a corner handle is a later idea; not in this task.)
- Limits: width and height between 5 and 400 mm (clamp; same style as the existing width field). Empty or invalid height means automatic.

## Work (canvas only: `canvas/main/default`)
1. `canvasModel.js`: pin fields `heightMm`, `keepRatio` (default true); `layoutOf`/`buildModel`/`savePlan`/`layoutSignature`/`previewPayload` carry them; helper `sizeAfterChange(pin, field, value, ratio)` that applies the keep-ratio rule and clamping, and `resetPinSize`. Jest tests first.
2. Apex, both pin HTML builders (`DxcCanvasController.pinnedHtml` for the preview and `DxcCanvasLayoutController.buildHtml` for the saved section; keep them identical, extend the existing equality test): emit `width:<W>mm; height:<H>mm;` when `heightMm` is set, else `height:auto`. Validate `heightMm` (null or 5..400 else clamp or AuraHandledException, same approach as `widthMm`); `getItems` returns `heightMm` and `keepRatio`. Apex tests first.
3. `dxcCanvas.html/js/css`: Height field, Keep proportions checkbox, Reset size button in the image pin panel (only shown when the pin has an image), the ratio capture on image load, the drawn size. Jest tests first (field changes with keep ratio on and off, reset, saved payload, existing pins without `heightMm`).
4. `docs/roadmap/feature-inventory.md`: extend row N1.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy. I (Claude) deploy, run Apex and Jest and lint, check the canvas in the browser and read the real PDF (image size per page from the content stream), then send you failures. Do not commit; leave changes in the working tree and write `docs/handover/tasks/G8-report.md`, then stop.
