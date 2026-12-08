# Page settings that do not affect the PDF

For the owner's decision (2026-12-08). 16 fields in Page settings are saved but changed nothing in the PDF. Two of them started working with today's
header fix. "Tested" means a PDF was printed with a non-default value.

**Decided and built 2026-12-08:** new compact layout in the canvas dialog; fields that do nothing are no longer shown (their saved values are kept); line spacing works.

## Works since today's header fix

| Field | What it does |
|---|---|
| Header: Right margin | Insets the header line, background and right-aligned text from the right edge. Tested |
| Footer: Right margin | The same for the footer. Tested. A large value can push right-column text into the page number |

## Worth making work

| Field | What it would let a user do | Today instead | Can the PDF engine do it |
|---|---|---|---|
| Line height (header, first-page header, footer) | Tighter or looser lines, for example a two-line address block that fits a short header | No control found | Yes. Tested in header and footer |
| Line height (page) | Single, 1.15 or 1.5 spacing for the whole document body | No control found; blank lines only add space | Very likely (same style rule); not tested on the body |
| Border opacity (header, first-page header, footer) | A faint dividing line without picking a pale colour | Pick a paler Border colour: the same result | See-through colour is ignored (tested). A paler solid shade works (tested), so we would calculate the shade |

## Duplicates of something that already works

| Field | Why | What gives the same result |
|---|---|---|
| Footer height | The space for the footer is the page's Bottom margin. This field only limits the height of a footer picture | Page: Bottom margin |
| Footer: Bottom margin, Bottom padding | No visible effect in the test; the footer's place is set by the page's Bottom margin | Page: Bottom margin |
| Header: Bottom margin | Moves the header text up a little inside the header area. Tested: it has an effect | Header height and Top padding |
| Page: Top margin | With a header, the body starts at the header height. The value is only used on pages without a header | Header height |
| Border weight unit (header, footer) | The weight is always printed in px | The Border weight number |
| Footer: Separate borders (top, right, bottom, left) | Would choose which sides of the footer get a line. Only the top line is ever drawn | Nothing else draws side or bottom lines |

## Recommendation

1. **Line height:** make it work, offered as 1, 1.15, 1.5 and 2 rather than pixels. This is the one with real user value and no replacement.
2. **Border opacity:** make it work by calculating the paler shade, or remove it, since Border colour already does it. Small either way.
3. **Separate borders:** decide whether side and bottom lines are wanted. If not, hide it.
4. **The duplicates:** hide them, because the same result is available in one obvious place.

## One condition for any of these

The saved defaults of the unused fields are not sensible values (page line height 1.2 **px**, header 1 px). Applying them as stored would squash the text
of existing templates. Only values a user has actually changed should be applied, so existing PDFs stay as they are.
