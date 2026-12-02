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
| L4 | Active lock: section editor (text) | **Not finished**: the Edge tab froze when the editor opened on the active template (renderer not responding, also after a reload). Needs a retry; check whether it is the editor's lock code or the browser. |
| L5 | Active lock: Save section order disabled | Covered by Jest, not seen in the browser |

## Notes
- The Edge window kept being minimized (screenshots time out until it is restored); a "Leave site?" prompt or a hung page needs a person to close it.
