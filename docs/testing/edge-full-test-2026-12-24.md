# Edge full test 2026-12-24

Tester: single Edge tab on org dxt-raw-30d (DxCPQ). Template ZZ Edge Test (Account). Results are in docs/testing/runbook/control-checklist.json (notes start "2026-12-24 Edge").

## A. Five recent fixes
1. Live data popover stays open on mouse click in record search: PASS.
2. Table editor: B/I pressed state PASS (cell style; inline bold on selected text is not shown as pressed), text colour swatch follows colour PASS, Clear cell clears formatting PASS, Column widths plus on Auto gives 242 not 1 PASS, Escape closes Column widths PASS, Add Merge Field spinner NOT OBSERVABLE (fields list loaded immediately).
3. Toolbar hover labels: tooltips appear below without shifting; first click on toolbar buttons landed (PASS). Side effect: after the PDF modal closed, the hovered Preview PDF label stayed expanded and created a horizontal page scrollbar (minor).
4. PDF: red text prints (1 0 0 rg) and underline and strike print as rectangles (PASS), checked by dumping the DxPreview.pdf attachment.

Note: the browser served old component code until docs/tools/refresh-cached-component-code.js was run with the canvas/editor component list; tested after that.


## Progress (end of session)

Tally from control-checklist.json: 1030 rows; Pass 338, Fail 6, Blocked 3, Not run 683.

Tested this session: Template Delete (NB-CAN-031, create throwaway then confirm/cancel/OK), New template dialog, Start screen, Fonts list and Upload font modal (file chooser not driven), table editor, text/clause/related/header/footer/watermark editors, copy section modal, drawer, home list, template properties, admin settings, translations, page settings.

Blocked: Import (native file chooser), Export download (needs permission), Help icons (no tab visible to tool).

Not run (honest remainder): see Not run counts per component in the JSON; largest are table editor remainder, chart modal, page settings, related objects, condition components, copy section modal, picture sharing, image resize, canvas preview, number stepper and font preview.

Observations: first click after a dialog closes is often swallowed; expanded hover labels of Preview/Translations buttons cause a horizontal scrollbar; Header menu entry disappears from Add menu when a header exists; Back in Add Existing Section modal resets the Put-them choice.

## Re-check of coordinator fixes (after hard reload, 2026-12-24)
- NB-DET-017: Escape on the currency field combobox closes only the dropdown; radios (Apex class then None), currency style Code, Save: reopened properties show Code and None persisted. PASS.
- NB-CTD-013: Ctrl+A over text with merge fields, Add Link opens, URL applied, tokens intact in the Text section editor. PASS. Header/footer editors not re-checked.
- NB-CAN-138: list row Copy to another template opens the Copy modal. PASS. NB-CAN-101 (block toolbar) passed earlier and still opens.
- First click after dialog close: Add pin and Properties still needed a second click once after the Copy modal was cancelled (Properties showed only its label); after Save-closing a dialog the next click landed. Partial. Preview PDF label opens leftwards, no horizontal scrollbar seen. Tab-through labels, table editor toolbar and drawer widening not re-checked.

## Session 2 (Edge tester, single tab)
Tested this session: table editor remainder (paste, keyboard, shift-range, resize, menus, context menu, section embed), section visibility filter modal, table filters dialog, chart modal, copy-section modal, Save as dialog, page settings, watermark Save, number stepper, currency picker, PDF preview modal, fonts library and upload dialog, admin settings, and re-check of seven coordinator fixes after a hard reload (see findings-queue.md). Zoom menu still only 50/75/100/150.
Blocked: image resize and picture sharing (org has no pictures; upload needs native file chooser), font file uploads, drag-select (automation cannot emit intermediate mouse moves).
Not tested: conditioncmp/conditionRowcmp component rows, template header/footer/related/content-details component rows, translations, drawer import/export, Template Home import, icon button hover/size rows, active-template read-only rows (needs an active template).
