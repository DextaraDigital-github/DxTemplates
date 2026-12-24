# Edge full test 2026-12-24

Tester: single Edge tab on org dxt-raw-30d (DxCPQ). Template ZZ Edge Test (Account). Results are in docs/testing/runbook/control-checklist.json (notes start "2026-12-24 Edge").

## A. Five recent fixes
1. Live data popover stays open on mouse click in record search: PASS.
2. Table editor: B/I pressed state PASS (cell style; inline bold on selected text is not shown as pressed), text colour swatch follows colour PASS, Clear cell clears formatting PASS, Column widths plus on Auto gives 242 not 1 PASS, Escape closes Column widths PASS, Add Merge Field spinner NOT OBSERVABLE (fields list loaded immediately).
3. Toolbar hover labels: tooltips appear below without shifting; first click on toolbar buttons landed (PASS). Side effect: after the PDF modal closed, the hovered Preview PDF label stayed expanded and created a horizontal page scrollbar (minor).
4. PDF: red text prints (1 0 0 rg) and underline and strike print as rectangles (PASS), checked by dumping the DxPreview.pdf attachment.

Note: the browser served old component code until docs/tools/refresh-cached-component-code.js was run with the canvas/editor component list; tested after that.
