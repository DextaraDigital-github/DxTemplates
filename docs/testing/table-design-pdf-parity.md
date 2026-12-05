# Table design PDF parity

Run date: 2026-12-05. Real-PDF check in `dxtemplates-canvas-30d`, using Account `Datamatics`, template `ZZ Parity Test`, `DxcCanvasController.createPreview`, and the saved Attachment PDF. The 18 cases were serialized from `tableModel.js`, stored as Table sections, and isolated one per page. The PDF has 18 pages and 18 decoded content streams (17,323 bytes). Cell fills and border rectangles were checked from the stream coordinates; body text tokens, font resources, and merge-field output were read from text operators.

Across all cases, every expected text marker printed, no raw merge token remained, and no black box/background fill was found.

| Case | Expected | Found in PDF | Result |
|---|---|---|---|
| Plain preset | White header/body, black text, no borders | White fills and text printed; no border paths; no missing tokens or black boxes | Pass |
| Grid preset | White header/body, black text, 1px black all-borders | Fills/text match; black border rectangles at 0.75pt | Pass |
| Header Band preset | `#1b365d` header, white header text, white body, `#d0d7de` all-borders | Header/body fills and text match; border rectangles at 0.75pt | Pass |
| Banded Rows preset | `#2b579a` header; white and `#f4f6f9` alternating body rows; `#d0d7de` grid | Header/body fills, row alternation, text, and 0.75pt borders match | Pass |
| Minimal Lines preset | `#f8f9fa` header, white body, `#222222` text, `#cccccc` grid | Fills/text and 0.75pt borders match | Pass |
| Dark Header preset | `#222222` header, white header text, white body, `#444444` grid | Fills/text and 0.75pt borders match | Pass |
| Soft Colours preset | `#e8f0fe` header, `#f8fafd` body, `#1a3b5d` text, `#c5d4e8` grid | Fills/text and 0.75pt borders match | Pass |
| Bordered Outside preset | `#efefef` header and 1px black outside border | Header/body/text printed; no outside-border path in the PDF stream | Defect |
| First column on | First body column filled `#f2c94c` and bold | Fill printed; first-column font resource differs from the regular body column | Pass |
| Banded rows on | White body rows alternate with `#f4f6f9` | Alternation and cell fills match | Pass |
| NoBorders + custom `#7040a0` | No border paths | No border paths; no missing text | Pass |
| AllBorders + custom `#7040a0` | 1px all-borders in custom colour | 32 matching border rectangles at 0.75pt | Pass |
| OutsideBorders + custom `#7040a0` | 1px outside border in custom colour | No matching border path | Defect |
| ThickOutsideBorders + custom `#7040a0` | 2.5px outside border (about 1.875pt) | No matching border path; expected outline is absent | Defect |
| ThickOutsideAllBorders + custom `#7040a0` | 1px inner borders and 2.5px outside border | 32 matching border rectangles; inner 0.75pt and outside about 1.87–1.88pt | Pass |
| Custom fills/text | Header `#123456` / white text; body `#e8f4d0` / `#345678` text | Both fills and text colours match | Pass |
| Merged header | Two-column header filled `#ddf0ff`, spanning table width | `colspan="2"` stored; fill path is 538.28pt, equal to full table width | Pass |
| Bold + merge field | Bold text and `{!Account.Name}` prints as `Datamatics` | `ZZPARITY_BOLD Datamatics` printed with a distinct font resource; token absent | Pass |

## Defect evidence

The following are exact stored HTML opening-tag snippets from the affected sections. Each PDF page printed its cells and text but contained **zero** matching border fill rectangles for the expected outside edge.

**Bordered Outside preset**

```html
<table class="mytable" data-id="mytab" style="font-family: Verdana, sans-serif; font-size: large; table-layout: auto; width: 100%; border: 1px solid #000000;">
<th scope="col" data-headercell="Header 1" style="font-size: 12px; color: #000000; background-color: #efefef; border: none;">
```

**OutsideBorders**

```html
<table class="mytable" data-id="mytab" style="font-family: Verdana, sans-serif; font-size: large; table-layout: auto; width: 100%; border: 1px solid #7040a0;">
<th scope="col" data-headercell="Header 1" style="font-size: 12px; color: #000000; background-color: #ffffff; border: none;">
```

**ThickOutsideBorders**

```html
<table class="mytable" data-id="mytab" style="font-family: Verdana, sans-serif; font-size: large; table-layout: auto; width: 100%; border: 2.5px solid #7040a0;">
<th scope="col" data-headercell="Header 1" style="font-size: 12px; color: #000000; background-color: #ffffff; border: none;">
```

No product source was changed. Reproduction and stream-inspection scripts are in `docs/tools/table-parity/`.
