# Canvas designer proof of concept (LWC)

Code: `canvas/` (its own package directory in `sfdx-project.json`, **never packaged**). Deploy to a dev org with
`sf project deploy start -o <org> -d canvas` after `force-app` is there; give yourself the permission set `DX_Canvas_PoC`;
open `/lightning/n/DxCPQ__DX_Canvas`. Existing components are not changed: the canvas only reads templates and calls existing product code
(merge fields, rules, related lists, `PdfEngine`). Requirements and decisions: `docs/roadmap/canvas-requirements.md`; what the current designer
does and what the canvas still has to cover: `docs/roadmap/feature-inventory.md`.

## What it shows
- Page 1 drawn as the PDF prints it: header, flowing sections that can be reordered, new text blocks, pinned items placed freely (first page,
  every page, or with a block), the template's properties and versions (read only), and a popup with the **real PDF** for a chosen record.
- Nothing is saved to the template yet (see RL-6 in `review-later.md` and the feature inventory).

## Measured rules (so that the canvas matches the PDF)
- The PDF page is A4 at 96 px per inch = 794 x 1123 px. The canvas draws it at that size and zooms it to fit (`zoomFor` in `canvasModel.js`),
  so lines break at the same words. Verified for Grant Proposal and Employment Contract.
- The PDF engine's own styles apply to the template HTML, not Lightning's: Times New Roman 16px, `p` margin 0, default headings and lists, and
  the `.dxqt` table rules of `rte_tbl1.css` (9px, `#ddd` borders). They are repeated in `dxcCanvas.css` under `.html` and `.flow`.
- `renderAsPdfLWC` insets the text by the body margin (8px) plus the content padding (20px top, 30px sides). The text area therefore starts at
  38px / 28px, and `position:absolute` / `position:fixed` boxes ignore that inset: a fixed box is measured from the page area, an absolute one
  from the nearest positioned parent. Consequences used by `DxcCanvasController.createPreview`:
  - first page pins sit in a `position:relative; height:0` box at the start of the body (so their origin is the text area, like block pins);
  - every page pins are `position:fixed` and get `margin-left:38px`; their top is measured from the page body, which on page 1 is 28px above the
    text. `pinStyle` draws them the same way.
  - Spike: `3_pin_origin.apex` (Blob.toPdf, odd margins). Check: `1_preview_with_pins.apex`, `2_render.apex`, then measure the PDF text positions.
- A first page header has its own cells (`sectionsFirstCount`, cells from `indexvar` 3), styles `first_header_*`, and the top margin is the first
  page header height; without a header section the top margin is 0.
- A related list prints with the table class `newPagetableMainClass` when its New Page box is ticked (as generation does); other sections carry
  their page break inside their saved content.

## Browser findings (Lightning Web Security, Edge)
- Works: the record picker, dragging pinned items with the mouse, a PDF shown from a blob URL in an iframe (inside the popup too).
- A popup (`lightning/modal`) **cannot send an event** to the component that opened it: `dispatchEvent` throws "parameter 1 is not of type Event".
  Pass it a function property instead (`whenRecordChosen`); names starting with `on` are reserved for `@api` properties.
- After deploying a component, hard reload (Ctrl+Shift+R): the browser keeps serving the old bundle for a while.
- HTML5 drag and drop of blocks: the test tool only sends `dragstart` and `dragend`, so reordering was checked with dispatched drag events plus
  a manual try by the owner.
- Testing without disturbing another conversation: use the second browser (Edge with its own extension). Keep its window restored: a minimized
  window makes screenshots time out and the PDF viewer stay grey.

## Not done yet (next steps)
Editing and saving (template properties, cloning, versions, watermark, class or flow), a text editor library under LWS, nesting, repeating table
headings, rules on rows, columns and blocks, pre-publish check, page break guides, watermark and landscape on the canvas.
