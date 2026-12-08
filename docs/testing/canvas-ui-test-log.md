# Canvas UI test log (Edge, dev org dxtemplates-canvas-30d)

Test templates: "ZZ Canvas Edit Test" (throwaway copy of Grant Proposal) and "ZZ Canvas Lock Test" (a copy that was activated). Test data: 6 Contacts on the account Datamatics.
Runtime checks make the PDF with the canvas server code (`docs/experiments/canvas-poc/5_preview_any_template.apex`, two runs) and read it with pdf.js.

## Round 1 (2026-12-02)
| ID | What | Result |
|---|---|---|
| S1 | Text section: open in popup, rename, save; canvas follows | Pass |
| S2 | New text section: create, appears at the end, delete from the editor | Pass |
| S3 | Move up, Save section order (sequences saved) | Pass |
| S4 | Table section opens with its saved settings | Pass (open only) |
| S5 | Header section opens (name, unique first page header, columns, text) | Pass (open only) |
| T1 | Properties popup, template properties (name, description) | Pass (opens, fields load) |
| T2 | Save As new version; versions list; activate; delete | Pass |
| T3 | Page settings: left margin 0 to 40 to 0, canvas and template follow | Pass |
| T4 | Watermark text saved, found as an image on all 3 pages of the runtime PDF | Pass |

## Round 2 (2026-12-02): the open items
| ID | What | Result |
|---|---|---|
| R1 | **Related Objects**: new section on Contact, fields First Name, Last Name, Business Phone, saved; canvas shows the column headings; runtime PDF has the 3 headings and all 6 contacts | Pass. Not tried: category grouping, record filters, sub totals, chart, formats. |
| C1 | **Apex class** saved from the properties popup (ZZPlaceholderHandler), shown in the Template panel, saved as ClassId__c | Pass. The list shows the 4 handler classes of the org. |
| C2 | **Flow** pick | Not testable in this org: it is namespaced, so a Flow deployed here gets the prefix DxCPQ and `getFlowNames` (which keeps only flows without a prefix) returns nothing. Customers' flows have no prefix. Test it in an installed-package org. The code path is the old designer's and is covered by Jest. |
| H1 | **Header box** fields: height 20 to 60px, background #EEEEFF saved; later pages of the runtime PDF start lower (17 mm to 28 mm) | Pass. Paddings, borders and first page header fields not tried one by one. |
| H2 | **Footer box** fields: height 80 to 50px saved | Pass for height. |
| H3 | Footer **Border Weight** field: 1 to 2, saved value stays 1px | **Defect, already in the current designer**: its `handleFooterInputChange` lower-cases the name (`borderweight`) so the change is dropped. The canvas copy behaves the same. Not fixed yet (decision open). |
| W1 | **Watermark image**: file uploaded, Primary ticked, saved; runtime PDF has one image on each page | Pass. `originalImageCVId` stays empty with an automated upload; check by hand. |
| W2 | Watermark **Cancel** | **Defect of the canvas copy, fixed**: it reset the fields but did not close the popup. Test added, deployed. |
| L1 | **Active lock**: properties popup shows the warning and all fields are disabled | Pass |
| L2 | Active lock: page settings fields disabled, Save disabled | Pass |
| L3 | Active lock: watermark fields disabled, no Save, saved text shown | Pass |
| L4 | Active lock: section editor (text) | **Pass after the fix (2026-12-02, Edge)**: the popup no longer hands the editors the Previously_Active flag (they looped on it) and locks them once by the call. The editor opens at once, name, font and Update are disabled. |
| L5 | Active lock: Save section order disabled | Covered by Jest, not seen in the browser |

## Notes
- The Edge window kept being minimized (screenshots time out until it is restored); a "Leave site?" prompt or a hung page needs a person to close it.

## Round 3 (2026-12-02): saved layout
| ID | What | Result |
|---|---|---|
| V1 | Add a text block and a pinned item, Save layout: saved as Context sections with Layout_Details__c (pin at sequence 0, text at the end), canvas reloads and shows them | Pass |
| V2 | Runtime PDF from the saved sections (same path generation uses): the pin prints at 140 mm (130 + the 10 mm text inset), the text block at the end of the last page | Pass |
| V3 | Header and footer strips beside the page (Edit/Add header, Edit/Add footer) | Pass (seen in Edge) |
| V4 | Delete of a saved item, block pins, active lock of Save layout | Jest only |

## Round 4 (2026-12-02): header image and first page height (G3)
| ID | What | Result |
|---|---|---|
| X1 | Header image with the editor's default style (`max-height:100%; width:80%`) printed huge and cut off | Defect found: the PDF engine ignores `max-height:100%` |
| X2 | Canvas band on page 1 used the first-page height (20px) although the PDF uses the normal height (60px) when there is no unique first page header | Defect found, fixed |
| X3 | After the fix: canvas shows the logo fitted in the 60px band; real PDF (read from the content stream): image 190 x 45 pt (169:40 kept) on pages 1, 2 and 3, inside the 45.75 pt band | Pass |
| X4 | Header modes (first page only gives an empty coloured band and reserved space on pages 2+; "all except first" not possible) | Findings, task G5 written |
| Note | The embedded PDF viewer in the preview popup stayed blank after this deploy (the PDF itself is fine, 17.8 KB); the PDF was checked from the saved file instead | Open: look at it again |

## Round 5 (2026-12-02): image in a pinned item (G4)
| ID | What | Result |
|---|---|---|
| P1 | New pinned item, upload a PNG in the panel (Edge, file input): thumbnail and "Remove image" shown, the picture is drawn on the page at the pin | Pass |
| P2 | Save layout, reload: the image pin is back | Pass |
| P3 | Real PDF (content stream): the image prints on page 1 at 141.75 x 70.88 pt (50 mm wide, 2:1 kept), 140 mm from the left like the text pin; not on pages 2 and 3 (first page pin) | Pass |
| P4 | Remove image, every-page and section image pins, image plus text | Jest and Apex only |

## Round 6 (2026-12-02): header modes (G5)
Real PDF read from the saved file (images and header band per page), template "ZZ Canvas Edit Test", header logo in the normal cell:
| ID | Mode | Unique first page header | Result |
|---|---|---|---|
| M1 | All pages | off | Pass: header on pages 1, 2, 3 |
| M2 | First page only | off | Pass: page 1 header; pages 2 and 3 no band, no image |
| M3 | All pages except the first | off | Pass: page 1 none; pages 2 and 3 header |
| M4 | First page only | on | Pass: page 1 prints the first-page cell (30px logo), pages 2 and 3 none |
| M5 | All pages except the first | on | Pass: page 1 none; pages 2 and 3 header |
| M6 | All pages | on | **Pass after G6b** (RL-10 closed): the PDF engine cached the image by URL and reused the first size, so the first-page cell printed at the normal cell's size. Repeated image URLs now get a unique `?dxi=N`. Page 1 prints the first-page cell (95 x 22.5 pt), pages 2 and 3 the normal one (190 x 45 pt) |
| M7 | Editor: "Show header on" in the header popup (Edge), choose First page only, Save: stored as `displayOn: first`; canvas shows "Header: first page only" under the header strip | Pass |

## Round 7 (2026-12-02): RL-9, lock once per section (G7)
| ID | What | Result |
|---|---|---|
| K1 | Current designer (DXTemplates tab, Edge), previously active template: header, text and table editors open locked; no long tasks and no DOM changes over 3 s (the freeze did not reproduce in the designer before the change either) | Pass |
| K2 | After G7 (lock once per record+section+object): text editor opens locked in the designer | Pass |
| K3 | Jest: 351 passed; lint error counts of the two editors unchanged (66 and 118, pre-existing) | Pass |

## Round 8 (2026-12-02): pinned image size (G8) and pin movement
| ID | What | Result |
|---|---|---|
| Z1 | Image pin: Height field, Keep proportions, Reset size appear; width 80 gives height 40 (2:1 kept) | Pass |
| Z2 | Typing "20" in Width or Height ended as 50 (clamp to 5 mm on every keystroke) | Defect found, fixed by Gemini (clamp on blur); retest: width 20 gives height 10 | Pass |
| Z3 | Real mouse drag of the image pin | Pass: the pin moves and From left / From top follow (130, 5 became 86, 0). It stops at the top edge of the text area (From top cannot go below 0) |
| Z4 | PDF with pins above or below the text area (preview payload): 5 mm above the text area prints; 15 mm above makes the PDF generation FAIL; 260 mm from the top is not printed at all | Findings (engine limits), see the design discussion |

## Round 9 (2026-12-02): toolbar on the selected section (G9)
| ID | What | Result |
|---|---|---|
| B1 | Jest 369 passed, canvas lint clean; Apex canvas controllers 26 of 26 | Pass |
| B2 | Browser check of the toolbar (up, down, filter dialog, delete with confirmation), immediate order save | **Pending**: the browser extension disconnected before the check |

## Round 10 (2026-12-02): follow the moved section and the outline filter icon (G9b), G9 retest
| ID | What | Result |
|---|---|---|
| B2 | G9 toolbar in the browser: icons shown, filter dialog loads the rule (Cancel, Clear rule, Save), move down saves at once (database sequence checked), delete asks, Cancel keeps the section, OK deletes it from the database | Pass |
| B3 | After Move down the page scrolls to the moved section and the outline row follows (and after Move up) | Pass |
| B4 | The outline row of a filtered section shows the `visibility_rule_assigned` icon (as the old builder); other rows show nothing | Pass |
| B5 | The stray "Save layout" button after an immediate order save or delete | Pass after the fix (no button after Move down and Move up) |
| B6 | Toolbar partly above the viewport when a section is selected from the outline and its top touches the top edge | Open, small (scroll with headroom): goes into the next task |

## Round 11 (2026-12-02): List view (G10)
| ID | What | Result |
|---|---|---|
| LV1 | Content / List switch in the top bar; List shows one row per section, text block and pin in canvas order with number, name, type chip, new page, filter icon, details (Related Objects: "Contact"; pins: "First page", "First page · Image") and the action icons | Pass |
| LV2 | Move up disabled on the first row, Move down disabled on the last block row; pins show only Edit and Remove | Pass |
| LV3 | Move down on a row saves at once, row stays selected and visible, outline and right panel follow; Move up restores | Pass |
| LV4 | Back to Content: the same section is selected and the page scrolls to it; order unchanged | Pass |
| LV5 | Top bar: with the switch the buttons "Fit width", "Full screen" and "Preview PDF" wrap onto two lines at 1272 px width in Content view | Open, small: goes into the next task |
| LV6 | Not tried in the browser: double click on a row (opens the editor), Delete and Filter from a row, Edit | Jest only |

## Round 12 (2026-12-02): watermark on the canvas and top bar (G11)
| ID | What | Result |
|---|---|---|
| WM1 | Note "Watermark: all pages" under the header note; click opens the Watermark settings dialog (text tab loaded, Primary ticked) | Pass |
| WM2 | Primary watermark drawn on the sheet at natural size, centered (800 px image: 800 x 800, left -3 px; 600 px text image: centered at 97 px / 261 px), behind the content, not selectable | Pass |
| WM3 | Compared with the real PDF of the same template: the 600 px text watermark is drawn at 450 pt (96 dpi), x 72.64 pt, y 196 pt from the top = page centre; same on every page | Pass (canvas and PDF agree) |
| WM4 | Top bar stays on one row at 1272 px (the "proof of concept" note truncates) | Pass |
| WM5 | Not tried in the browser: the "except first page" and "only first page" options, a watermark change through the dialog Save refreshing the canvas | Jest only |
| Note | The image watermark stored in the throwaway template is a blank white picture from an earlier automated upload, so it shows nothing; the template's primary was switched to the text watermark for the check | Data note |

## Round 13 (2026-12-02): free pin movement and linking on save (G12)
| ID | What | Result |
|---|---|---|
| PF1 | Saved pins reload at the place where they were (first page pins now include the header band in their page position) | Pass |
| PF2 | Drag the image pin to the page's left edge: it moves freely, the panel shows page positions (0 / 37 mm), Save layout appears | Pass |
| PF3 | "Pinned to" offers Section (automatic), First page, Every page; automatic shows "Will be linked to: Project Introduction EDITED" | Pass |
| PF4 | Save layout: the pin is stored as a section pin (`attach: section`, `xMm -8` = the minimum, `yMm 14` from the section top) and reloads at 2 mm / 37 mm (the safety clamp moved it 2 mm in from the page edge) | Pass |
| PF5 | Real PDF: the pin prints 2.0 mm from the left (as on the canvas). Vertically 26.7 mm instead of 37 mm because of the product's first page margin (RL-12); with the first page header height made equal to the normal one the PDF prints it at **37.3 mm** | Pass (G12 geometry); RL-12 raised |
| PF6 | Typed From top = 280 mm: clamped to 246 mm; saved as `yMm 222` on its section; the real PDF prints it on page 1 at 245.3 mm (not dropped) | Pass |
| PF7 | Not tried in the browser: dropping a pin onto a different section (live "Will be linked to" change and the dashed highlight), a pin over an unsaved text block, the toast when a pin is moved inside | Jest only |
| PF8 | A section pin keeps the name "Canvas Pin (first)" in the outline and the database (cosmetic) | Open, small |

## Round 14 (2026-12-02): pins in the header and footer (G13)
| ID | What | Result |
|---|---|---|
| HP1 | Drag a new pin into the header band: the panel shows "Pinned to: Header, printed with the header, on every page the header prints" | Pass |
| HP2 | Upload an image into it; the image is drawn clipped by the band (as the PDF clips it) | Pass |
| HP3 | Save layout: the pin is stored in the header section content as `pins` (x 58, y 6, width 50) next to the cells, and is drawn again after the reload | Pass |
| HP4 | Real PDF: the header pin prints on all three pages. Page 1: left 58.0 mm and top 6.0 mm (as placed; before the padding fix it printed 2.6 mm too far right because of the cell's 10 px side padding). Pages 2 and 3: 3.8 mm lower, because the header band itself sits 3.8 mm lower on later pages (existing product behaviour) | Pass |
| HP5 | Footer pin (put into the footer content by a script, 30 x 8 mm at x 20, y 3): prints on all pages at left 20.0 mm, top 280.3 mm | Pass |
| HP6 | Canvas drawing of the same pins: header 57.9 / 6.1 mm, footer 20.1 mm (the canvas is one continuous sheet, so its vertical footer position is not comparable) | Pass |
| HP7 | Not tried in the browser: dragging a pin into the footer band, "Add a header/footer first" message, moving a band pin back into the body, header modes with pins, unique first page header with pins | Jest and Apex only |

## Round 15 (2026-12-02): first page margin without a unique first page header (G14, RL-12)
| ID | What | Result |
|---|---|---|
| FM1 | Template with first page header height 20 px and normal 60 px, no unique first page header: a section pin that printed 10 mm too high now prints at 245.3 mm, the same as with both heights at 60 px (and as the canvas draws it); page 1 text starts below the header band | Pass |
| FM2 | Apex: 57 of 57 in `DisplayPDFController_Test` (differing heights, unique first header, landscape, header modes, equal heights, no header) | Pass |

## Round 16 (2026-12-02): icons and hover texts (U1)
| ID | What | Result |
|---|---|---|
| UI1 | Left panel: Text block, Pinned item and Add section as three icons in one row; the Outline moves up directly under them | Pass |
| UI2 | Top bar: Content / List, zoom, Fit width, Full screen, Preview PDF as icons; the "Proof of concept" note is gone | Pass |
| UI3 | Every `lightning-button-icon` and `lightning-button-menu` in the canvas has a title or alternative text (15 of 15 in the DOM, 0 missing); the existing builder got titles in 8 components (not browser-checked) | Pass |
| UI4 | "Fit width" and "Full screen" both use the icon `utility:expand_alt` (look the same) | Open, small: goes into U2 |
| UI5 | The outline column is narrow, names wrap on 3 lines | Open: widened in U2 when the right panel goes |

## Round 17 (2026-12-03): right panel removed (U2)
| ID | What | Result |
|---|---|---|
| RP1 | No right panel; the page uses the full width; the outline is 230 px wide and shows names on one line | Pass |
| RP2 | Section toolbar: name tag plus Edit, Up, Down, Filter, Hide, Delete | Pass (seen); Edit and Hide not clicked in the browser |
| RP3 | A selected pin shows a floating toolbar with five icons (image, text, pinned to, size, delete) | Pass |
| RP4 | Size and position popover: first version ran off the right edge of the window; after the fix it opens above and left of the button, inside the window | Pass after fix |
| RP5 | Template gear icon opens "Template details": first version needed scrolling to reach the actions; after the fix the actions are on top, details in a compact grid, versions on one line | Pass after fix |
| RP6 | The dialog's Page settings action opens the page properties dialog | Pass; Properties, Watermark, Save as, Activate, Delete only in Jest |
| RP7 | Icons: Fit width was blank (`utility:resize_horizontal` does not exist), then Full screen was blank (`utility:fullscreen` does not exist in this org's icon set); checked against the org's SLDS sprite (`/_slds/icons/utility-sprite/svg/symbols.svg`); now Fit width `utility:full_width_view`, Full screen `utility:expand_alt` / `contract_alt`; every other icon used in canvas and builder exists | Pass after fix |
| RP8 | Deploy mistake: an `@api onProperties` name made the first deploy fail (LWC1108) while I read only "completed"; deploy output is now always read | Process note |
| RP9 | Jest 420 of 420, lint clean | Pass |
| RP10 | Not tried in the browser: the pin popovers for image upload, text and pinned to; hiding a section from the preview; list view and locked-template behaviour without the panel | Jest only |

## Round 18 (2026-12-03): section editor in the page (U3)
| ID | What | Result |
|---|---|---|
| ED1 | Edit icon / double click opens the editor in the builder area: Back arrow, breadcrumb "Template > Section (Type)", the existing text, table and header editors fill the area | Pass (text, table, header) |
| ED2 | The builder area is about 260 px high in a normal window; the editor is cramped there; the editor now switches to Full screen when it opens and Back restores the previous state | Pass after fix |
| ED3 | Save in the header editor: toast "Section Header was Saved", returns to the page; a stray "Save layout" button showed after it (baseline not refreshed) | Fixed, retested: no button |
| ED4 | Back returns to the page with the same section selected and its toolbar | Pass |
| ED5 | The outline kept the old selection highlighted while editing the header | Fixed (Jest), not re-seen |
| ED6 | In the table editor the "Table" and "B. CLR" controls overlap the "Headers" label in a narrow area (old component layout) | Open, minor (check on a large screen) |
| ED7 | At the bottom edge of the editor the Delete and Save buttons are partly cut off in a 540 px window (the area scrolls) | Open, minor |
| ED8 | Not tried in the browser: related objects, clause, a new section, delete from the editor, a locked template, the unsaved-changes guard | Jest only |

## Round 19 (2026-12-03): page size and orientation on the template (U4)
Real PDF pages generated for the 8 sizes x 2 orientations of "ZZ Canvas Edit Test" and the /MediaBox read.
| ID | What | Result |
|---|---|---|
| PS1 | PDF page sizes: A3 297x420, A4 210x297, A5 148x210, B4 250x353, Letter 215.9x279.4, Legal 215.9x355.6, Ledger 279.4x431.8 mm, each swapped for Landscape | Pass: equal to the table the canvas uses |
| PS2 | **B5 prints as A4 portrait in both orientations** (210x297): the engine does not know the keyword B5 (a defect that already existed for Flows passing B5) | Defect: fix as U4b (explicit 176 x 250 mm) |
| PS3 | Parity of the watermark: on Ledger landscape, Letter and A5 the watermark is centred on the page (centre equals the page centre); header pin (58 mm, 6 mm) and footer pin (20 mm from the left, near the bottom) keep their positions | Pass |
| PS4 | Canvas: Ledger landscape shows a wide sheet (zoom fits the width), the top bar shows "Ledger · Landscape" | Pass |
| PS5 | Page settings dialog: Paper size (8 sizes) and Orientation selects loaded from the template; changed to A4 / Portrait, saved ("Page Configurations are saved successfully!"), canvas redrawn, label "A4 · Portrait" | Pass |
| PS6 | A "Save layout" button appeared after the page settings reload (baseline not refreshed again) | Open: fixed in U5 together with a general rule |
| PS7 | Jest 449, Apex 95 of 95, lint clean; deploy result read | Pass |

## Round 20 (2026-12-03): B5 page size (U4b) and no duplicate controls (U5)
| ID | What | Result |
|---|---|---|
| U4b-1 | B5 PDF page is 176.0 x 250.0 mm (portrait) and 250.0 x 176.0 mm (landscape) | Pass |
| U5-1 | Text and table editors in the page show one Save at the top right; no filter icon, no Update, no bottom Save/Delete | Pass |
| U5-2 | Stray "Save layout" after saving a section and returning (PS6, ED3): fixed by refreshing the baseline after the post-render pin sync. First retest failed because the browser used cached code; after a hard reload and reselecting the template: no button | Pass |
| U5-3 | Jest 548/548, lint 0 errors, canvas deploy Succeeded | Pass |
| U5-4 | Not yet checked in the browser: related-objects and header/footer editors (Delete kept for header/footer); PDF parity of a section saved from the editor | Open |

## Round 21 (2026-12-03): icons that reveal their name (U6)
| ID | What | Result |
|---|---|---|
| U6-1 | Top bar and left panel icons widen on hover to show the name and float over neighbours without moving them (Zoom in, Add pin seen) | Pass |
| U6-2 | Section toolbar shows an immediate label chip under the icon (Move down seen), no widening | Pass |
| U6-3 | Preview PDF keeps a permanent label; icons on blue (active view, Preview PDF) were dark grey, fixed to white | Pass after fix |
| U6-4 | Jest 557/557, lint clean (run with ESLINT_USE_FLAT_CONFIG=false), deploy Succeeded. Gemini's first version rebound methods in connectedCallback (79 Jest failures) and handlers read event.currentTarget through whenClick (process crash): both fixed | Pass |
| U6-5 | Not checked in the browser: keyboard focus label, reduced motion, Add section dropdown clicks | Open |

## Round 22 (2026-12-03): size popover steppers (F1)
| ID | What | Result |
|---|---|---|
| F1-1 | Size and position popover (text pin): From left / From top on one row, Width below, each box with minus and plus steppers; plus on From left 140 to 141 and on Width 50 to 52 moved and widened the pin on the page | Pass |
| F1-2 | Width and Height on one line, Keep proportions and Reset size on one line: needs an image pin | Jest only, check in browser next |
| F1-3 | Hold to repeat, Shift x10, arrow keys | Jest only |
| F1-4 | Jest 566/566, lint clean, deploy Succeeded. Gemini's first version used setInterval (lint) and a wrong timing test: fixed | Pass |

## Round 23 (2026-12-03): live data preview (L1)
| ID | What | Result |
|---|---|---|
| L1-1 | Live data button (top bar) opens a popover with a record picker bound to the template object (Account for "ZZ Canvas Edit Test"; Opportunity for Newsletter); the last record is remembered for the session | Pass |
| L1-2 | After choosing Datamatics: banner "Showing real values from Datamatics"; header band `HDR Datamatics / User User / Technology`; 0 merge tokens left in the page text; no "Save layout" button appeared | Pass |
| L1-3 | Stop: banner gone, raw `{!Account.Name}` tokens back (7 on the page), no "Save layout" button | Pass |
| L1-4 | The Live data icon was blank (`utility:visibility` is not in this org's icon set; my icon list was wrong): changed to `utility:record_lookup`, icon white on blue when active | Pass after fix |
| L1-5 | Jest 571/571, lint clean, Apex 85/85 (`DxcCanvasController_Test` incl. getLivePreview), canvas deploy Succeeded. Gemini's first round: related list test data, a toast test and innerHTML lint: fixed | Pass |
| L1-6 | Not checked in the browser: dimmed "Hidden for this record" chip, editing a text block while live data is on (raw text), Save layout payload with live data on, formatted money/dates on the canvas, comparison of the canvas with the PDF preview of the same record | Open |

## Round 24 (2026-12-03): table editing surface (T2)
New `dxcTableEditor` replaces the table editor in the in-page editor ("Use the classic table editor" link keeps the old one). Tested on "Submitted By" of "ZZ Canvas Edit Test".
| ID | What | Result |
|---|---|---|
| T2-1 | **First deploy froze the browser tab** when any table opened (endless loop). Cause: two `lightning-input type="color"` in the bar fire `change` on programmatic value updates and the handlers committed the model. Fixed: native colour inputs, no-op guards in every handler, a commit-rate guard, and Jest stubs that fire change on set | Fixed, no freeze |
| T2-2 | The table is drawn as it prints, one shared bar (undo/redo, font, size, B/I/U/S, text colour, fill, align, vertical align, insert/delete row and column, Header row, Serial numbers), Name and New Page, one Save | Pass |
| T2-3 | Typing, Ctrl+A, Bold (document.execCommand works under Lightning Web Security), Insert row below, Undo, Redo | Pass after fix |
| T2-4 | **Data loss**: after typing, Bold and Insert row, the typed text vanished (the DOM text was not synced into the model before a structural change). Fixed: sync active cells before every commit, anchor cell follows focus | Fixed, retested |
| T2-5 | **Stored HTML pollution**: cell HTML read from the DOM carried `lwc-xxxx=""` scope attributes and lost the closing slash of `<img />` / `<br />` (the PDF engine needs XHTML). Fixed with one choke point (`normalizeCellHtml`: strips `lwc-`/`x-` attributes, re-closes void tags in the classic spelling) | Fixed; stored content checked in the org: no scope attributes, test text present, 7 rows |
| T2-6 | Save toast "Section "Submitted By" was Saved", returns to the page | Pass |
| T2-7 | Jest 596/596, lint clean, canvas deploy Succeeded | Pass |
| T2-8 | Not yet: PDF comparison of a table saved by the new editor against the classic one; tables with merged cells and images; new section from Add section > Table; classic fallback link click; hover texts of every bar icon | Open (T3 round) |

## Round 25 (2026-12-03): table structure (T3) and the List button bug (B1)
| ID | What | Result |
|---|---|---|
| B1-1 | Owner report: after List then Page, the List button is gone. Reproduced: the Page button kept focus after a mouse click, stayed expanded (CSS `:focus-within`) and covered List. Fixed: expansion only on hover and keyboard focus (`:has(.btn:focus-visible)`), mouse focus ignored, Page and List use chip mode | Pass: both buttons visible after List, Page |
| T3-1 | Table editor opens without freezing; column grips, row grips, hover plus handles, Merge, Split, Clear cell, Table menu, Column widths icons are visible | Pass (visual) |
| T3-2 | Jest: one failing test (merge, split, undo) was a real defect: the DOM to model sync compared `<br/>` with `<br />` and rewrote the model on every undo. Fixed by comparing without the self-closing spelling | Pass |
| T3-3 | Jest 609/609, lint clean, deploy Succeeded | Pass |
| T3-4 | Not yet in the browser: hover plus insert, grip menus, merge/split on a range, right-click menu, Clear table confirm, column drag resize, Column widths popover, paste from Excel, PDF comparison of merged cells | Open |

Note: Gemini's quota ran out during T3 (resets in about 122 hours); from here Claude writes the code (owner decision 2026-12-03) until Gemini returns.

## Round 26 (2026-12-07, Edge): smoke test of translations, dynamic rows, charts, filters, section picker
Fixed during the round: translation Save always failed from the canvas ("Every translation needs a source word or token"; rows now sent as JSON); CSV import now accepts the classic columns and imports the selected language only; Download CSV added (not clicked in the browser). Save verified after the fix.
Opened and rendered (not saved, no PDF made): Repeat rows options, chart options, Filters panel, section picker.
Findings (open):
1. Dynamic rows and chart settings are free text (child relationship, sort field, category, series, colours): users must know API names; needs pickers and colour inputs.
2. Filters panel is a narrow popover; the condition editor stacks word by word and needs a lot of scrolling. A modal would fit.
3. Section picker offers the table itself (self-reference).
4. CSV with several languages must be imported once per language (the classic import took all at once).
Not tried: CSV upload and download in the browser, saving a dynamic table / filter / chart from the browser, preview of those, PDF.

## Quality and polish round (2026-12-08)

| Check | Result |
|---|---|
| Templates list: Open, Duplicate (new version), Delete | Pass in the browser. The delete message now names the version |
| Table editor: right-click insert row, Undo | Pass in the browser |
| Table editor: Merge cells from the right-click menu | FAIL: right-clicking a selection collapsed it, so Merge was always greyed out. Fixed (`handleCellMouseDown`), then Merge and Split passed with real clicks |
| Footer Border Weight | Could not be changed in either designer. Fixed; covered by a component test, not re-checked in a PDF |
| Generation routes | New `docs/tools/pdf-regression`: 4 of 4 pass. It found that multi-record runs skipped translations and section visibility rules; fixed |

The checks left open here were done in the next round (below). Correction: table design presets did not need one, they had already passed against the PDF on 2026-12-05 (`table-design-pdf-parity.md`).

Not measured or built: speed with heavy templates, a full accessibility review, undo and redo on the page canvas (the table editor has them).

## PDF and table editor checks (2026-12-08)

Org `dxtemplates-canvas-30d`, Edge. For manual generation a throwaway record page (`ZZ_Account_PDF`, PDF Generator on Account) was added to that org; it is not in the repository.

| Check | Result |
|---|---|
| Manual generation: five chart colour choices | Pass |
| Manual generation: translation, section visibility rule, footer merge field (two accounts) | Pass |
| Footer border colour and weight, set in the canvas, in the PDF | Pass |
| Column drag, in the PDF | FAIL: saved in pixels, 70% on screen printed as 64%. Fixed (saved as a percentage), printed 70% |
| Saving a classic table in the new editor | FAIL: the grey header and rows printed white. Fixed (colours never chosen stay unset), checked in the PDF |
| Header text alignment, canvas against PDF | FAIL: canvas centred, PDF left. Fixed in the canvas |
| Template details | Showed an outdated note that translations were not in the canvas. Removed |
| Table editor grid | FAIL: solid borders looked dotted under the cell guides. Guides now show only where cells have no border |
| Insert handles, row and column grip menus | Pass |
| Paste of Excel rows (a paste event with tab separated text, not the system clipboard) | Pass |
| Merge field, image and section table inserts, with Undo | Pass |
| Help pop-up | FAIL: ran past the right edge. Fixed |

A classic table with the font Verdana prints in a serif font until it is saved in the new editor, which adds a sans-serif fallback. Left as it is.

Component tests: 675 of 675.
