# Canvas round 2: plan agreed with the owner (2026-12-02)

Owner decisions: delete icon deletes the saved section for real (confirmation, blocked on active templates); up/down save the order **immediately**; filter icon opens the conditions screen; a List view switch; the watermark is drawn on the canvas; pinned items move freely and are linked to the section they land on when the layout is saved.

| Task | What | Notes |
|---|---|---|
| G9 | On-canvas toolbar on the selected section: up, down, filter, delete | up/down save at once; delete asks first and deletes the section; filter opens the conditions screen in a dialog (reuses `conditioncmp`) |
| G10 | Content / List view switch | one row per section with its properties and the same four icons |
| G11 | Watermark drawn on the canvas | same place and page option as the PDF; a note that opens the watermark dialog |
| G12 | Pins: free movement on the page, linked on save | on **Save layout** each pin is linked to the block it lies on (stored as a pin attached to that block with the offset inside the block) |
| G13 | Pins in the header and footer | stored inside the header or footer content, because the PDF engine cannot print body pins in the page margins |

## Measured facts behind G12 and G13 (real PDF, 2026-12-02)
- A pin attached to the first page or every page, or to a block, is part of the page body. A pin 5 mm above the text area prints (inside the header zone); 10 mm above and more makes the whole PDF generation fail; a pin low on the page (260 mm and more from the top) is **not printed**. A negative left offset (-8 mm) prints.
- So pins in the header and footer zones cannot be body pins: they must be inside the header or footer running element (its box is the band, `overflow:hidden`, fixed height), stored with the header or footer section.
- Positions that fall outside the page body must be clamped on the canvas so that a saved pin can never break the PDF.
- The canvas is one continuous sheet; page breaks are only approximate beyond page 1. A pin lying over a block that spans a page break is anchored to the block start, so it belongs on the page where the block starts (known limit).
