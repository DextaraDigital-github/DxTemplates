# UI, stress and bulk test, round 2 (2026-12-08)

Org: `dxtemplates-canvas-30d`. Known findings F1 to F39 are in `full-test-2026-12-08.md` and are not repeated here.

## Browsers

| Browser | State |
|---|---|
| Edge | Used for all on-screen tests (window 1272 x 588). The first attempt failed because the test tabs did not draw; it worked once Edge was in front |
| Chrome | Connected but signed out (login page); not tested, no password entered |
| Firefox, Safari | Cannot be driven by the tool; not tested |

## Coverage matrix

Updated as testing goes on. "Todo" means not tested yet.

| Area | Item | State |
|---|---|---|
| Canvas | Toolbar: every button and hover text | Pass: every button has hover text |
| Canvas | Template picker, Templates window (search, filter, select) | Part: search seen |
| Canvas | New template window (all fields, bad input) | Part: empty and spaces-only name refused, template created for Opportunity. Todo: long name, Cancel with input |
| Canvas | Gear window: Properties, Page settings, Watermark, Save as, Activate, Delete | Part: Properties, Page settings, text watermark, Save as (re-checked after fixes), Activate, Deactivate (U41), Delete. Not tested: image watermark (upload needs a file shared by the user), Apex class / Flow value source |
| Canvas | Outline: pins, Aa, drag, move, delete, hide, filter | Part: Add text, Add pin (held inside the page, size clamps, pin Text button, PDF parity), Save layout, hide, filter. Todo: drag order, move up/down, delete |
| Canvas | Active (locked) template | Pass: header, text and CSS editors read-only, filter window read-only, Delete disabled, Properties and watermark disabled (wording U27) |
| Canvas | New version, import, export | Part: New Version and New Template (U25, U26, U28). Todo: import, export |
| Canvas | Translations (language list, translate window) | Part: add word, duplicate row, remove, save, reopen (U34, U37). Todo: CSV import/download, other languages, pick merge field |
| Canvas | Preview PDF window | Pass: record search, no match, real PDF with size and time, clear record, Escape closes (U38) |
| Canvas | Zoom buttons, page view / list view, full screen | Pass: zoom 30% to 150%, fit width, page and list view, full screen enter and exit (Escape does not leave full screen) |
| Sections | Text: toolbar buttons, link, image, merge field, New Page, CSS, save/reopen/delete/clone | Pass: bold, italic, underline (keys), strike, bullets, numbers, indent, align, size, colour, link, merge field, save, reopen, PDF parity, New Page, CSS. Font U12. Todo: image, delete, hover texts, editor full screen button |
| Sections | Clause | Pass: save without clause (message), search with no match, pick, name filled, save, PDF with merge field and bullets. Todo: edit, delete, New Page |
| Sections | Table: rows, columns, merge, resize, paste, designs, fonts, colours, CSS | Part: size grid, typing and Tab, merge, undo, header row, serial numbers, column widths, save, PDF, button hover names. Pass also: CSS with unsaved warning, Dark Header design in PDF, Clear table confirmation, filter window opens. Todo: row/column insert and delete, cell colours, other designs, paste, filter rules, repeating rows |
| Sections | Related list: object, columns, filters, sort, totals, charts of each type, design | Part: save with nothing chosen (good error), Opportunity grouped by Stage, two columns, serial numbers, PDF with 50 rows. Todo: filters, sort, totals, charts of each type, formats, colours |
| Sections | Header and footer: 1 to 3 columns, first page, show on, delete | Part: header 3 columns, merge field, first page and show-on choices (U33), PDF, unsaved warning, locked view; footer page numbers (U31). Todo: footer columns, delete |
| Sections | Visibility rules | Part: All and Any, special characters, currency operators, PDF; U30 re-check, U36. Todo: custom logic button |
| Sections | Space block | Pass |
| Other screens | Generate PDF screen | Part: template search (no match message good, U39, U40), Generate, Preview PDF (opens a new tab), Save as Attachment with empty name (file named by record Id). Todo: other page size and orientation, long and special document name |
| Other screens | Classic builder (template setup and designer) | Part: list search, open sections made on the canvas (header, text, table, related list), empty section name refused, Preview window, Edit Properties, New, Clone empty name, Delete (U42 to U45). Not tested: editing and saving each section type, drag order, rules, translations, import and export, activate |
| Across | Keyboard use | Part: canvas toolbar reachable with Tab and Shift+Tab, focus visible, Enter opens, Escape closes Preview and Settings. Todo: editors, outline |
| Across | Window sizes and CSS zoom 80/100/125/150% | Part: canvas at CSS body zoom 80/100/125/150% (150% scrolls sideways, expected with this method). Window resizing and real browser zoom: not possible with the tools |
| Across | Console errors on each screen | Part: canvas shows repeated "Script error. null" from the Salesforce framework with no detail; nothing naming the package |
| Across | Drawing speed with load data | Part: 150 sections about 4 s, 132 template list |
| Across | Chrome (signed out), Firefox, Safari | Not possible |

## Seen on screen (Edge)

| Check | Result |
|---|---|
| Header editor, Text editor: empty gap, full screen and normal | Pass, no gap |
| Leaving the header editor with unsaved changes | Pass, warns |
| Custom CSS window on a text section, `colr: red;` | Pass: clear error with line number, Save disabled |
| CSS window: bad value, missing colon, braces, `display: flex` | Pass: errors and a PDF warning (see U5) |
| CSS saved with the section Save | Pass, box and border show on the canvas |
| Open the 150 section template | Pass, drawn within about 4 s |
| Templates window search among 132 templates | Pass, instant |
| Page settings window, all three tabs | Pass, tidy; Header tab needs a small scroll at 588 px height |
| PDF of the 150 section template with a shaded, bordered section | Pass, 6 pages, box prints |
| Space block: add, height, save layout | Pass; a height of 99999 is held to 100 mm |
| New text section: Save with no name | Pass, error message |
| New text section with New Page, special characters in name and text | Pass, saved and shown with a "New page" marker |

## Test data

All names start with `ZZ Load`: 100 templates `ZZ Load T001` to `T100`, `ZZ Load Big` (150 sections), `ZZ Load Big Table` (180 x 8), `ZZ Load Related`, `... One`, `... NoChart`, account `ZZ Load Account` (600 opportunities, 400 contacts), accounts `ZZ Load Acc 50/100/200/300`. PDFs named `ZZREG-load-*` are attached to those accounts.

Also from the deeper pass: `ZZ Opp Template` (Opportunity), `ZZ Copy W` (activated then deactivated), one PDF named by record Id on `ZZ Load Account`; one blank-named template made in the classic builder was deleted again, and `ZZ Copy Draft` was renamed back; `ZZ Copy <b>& ...` (version 1, Active) and `ZZ Copy Draft` (version 2, has a rule, clause section, canvas text block and footer). `ZZ Load T002` and one duplicate version 2 were deleted through the screen; deleting T002 removed the watermark file the two copies use (U28). `ZZ Load Big` still holds bad footer values from the U7 test.

## Stress results (Flow action, server side)

| Case | Result |
|---|---|
| 150 text sections in one template | Pass, all 150 print, 6 pages, 45 s including queueing |
| Table 180 rows x 8 columns | PDF made, 47 s |
| Table 400 rows x 8 columns saved by script | Refused: section content is limited to 131,072 characters |
| One related list, 50 / 100 / 200 / 300 opportunities | Pass, 31 to 58 s |

## Findings

| # | Severity | Finding |
|---|---|---|
| U1 | **Fixed** (re-tested: 600 rows print) | A related list with a chosen table font and many rows makes **no PDF** from Flow or automation: `System.LimitException: Regex too complicated`. Works at 300 rows, fails at 600 (one list or two, chart on or off). The same template with the font cleared prints 600 rows (105 s). Cause: `withDataFont` in `ROsectionAutomationController` (the F26 fix) runs a regex over the whole table. Steps: template `ZZ Load Related NoChart`, record `ZZ Load Account`. The canvas live preview with that record (`getLivePreview`) fails with the same error |
| U2 | Fixed in code by the error handling work; message not seen on screen | Header, footer, Text and Clause editors say nothing when a save fails: the server returns null and there is no message (the table editors do show one). One way to get there: content over 131,072 characters |
| U3 | Low (read in code) | The canvas template list stops at 500 records, all versions counted, with no message (`DxcCanvasController.getTemplates`) |
| U4 | **Fixed** (text section re-tested: warns on back, and Keep editing then Save stores the CSS) | Custom CSS is lost without any warning. Steps: open a text section, press the </> button, add CSS, press Save in that window, press the back arrow. The editor closes with no "Changes are not saved" bar and the CSS is gone (checked in the record). Cause: `handleSectionCss` in `templateContentDetails.js` keeps the CSS but never reports the editor as changed. The window's own "Save" button makes users think it is already stored |
| U5 | **Fixed** (one message) | The CSS window repeats one message: a line such as `} body { display:none; }` shows "Line 5: only styles go here" twice. The CSS box is also only about 3 lines tall, so a longer style scrolls |
| U6 | Low | Templates window at 1272 x 588 has two scrollbars one inside the other (window and list); only about 4 templates are visible |
| U7 | Medium | Page settings saves bad values. On the Footer tab, type line colour `notacolour` (it turns red, "Invalid Format"), line thickness `999999` and picture height `-50`, press Save: "Page Configurations are saved successfully", and the record holds `border-top: 999999px solid notacol` and `height: -50px`. The colour text is also cut to 7 characters  **Fixed** (re-checked: invalid colour shows "Invalid Format" and the old one is kept, thickness is held at 20, picture height at 0; page margins are held at 2000 px, which is still taller than an A4 page). |
| U8 | **High** | Unsaved layout changes are thrown away without warning when another template is picked. Steps: open `ZZ Load T001`, add a space block ("Save layout" appears), pick `ZZ Load T002` in the list, then come back: the block is gone and nothing asked  **Fixed** (re-checked: asks before switching; but see U35). |
| U9 | Low | The canvas keeps its scroll position when another template is picked. After scrolling down on one template, the next one shows a blank page until you scroll up |
| U10 | Low | Wording and icon: text sections are called "Context" ("New Context section", outline badge) while the menu says "Text section"; the gear window says "Inactive" where the template list says "Draft"; "Add space" has the up and down arrows icon, which reads as re-order; the section toolbar covers the "New page" marker |
| U11 | Medium | The rupee sign ₹ typed in a text section is shown on the canvas but is **missing from the PDF** ("₹ 500" prints as "500"), with no warning. € and £ type signs print. Steps: `ZZ Load T001`, second section. Hindi text prints with the joining mark not combined (engine limit) |
| U12 | Medium | Text editor Font list with only a cursor (nothing selected): the cursor jumps away and the next typing lands somewhere else (end of the section, or where a font was chosen before), in the chosen font. Steps: open a saved text section, click at the end of an early line, pick Courier, type. With text selected it works; Size and Colour work |
| U13 | Low | Text editor: the link button with nothing selected asks for an address and then does nothing, with no message. Insert in the merge field window with no field picked just closes. The merge field list has no search |
| U14 | Medium | Table editor: unticking "Header row" deletes the header row with its text, and ticking it again gives an empty row. No warning (Undo brings it back) |
| U15 | Low | Table editor, Column widths: column names show as `H1 &amp; &lt;b&gt;`. Selecting a merged cell adds a button and shifts the rest of the toolbar, so "Header row" moves under the pointer |
| U16 | **High** | A table wider than the page is **cut off in the PDF with no warning**: whole columns are lost. Steps: 3 column table, set one column width (held to at most 1200 px, wider than an A4 page) or type one very long word, save, make the PDF. The canvas only shows a side scrollbar |
| U17 | Medium | One character outside the basic fonts anywhere in a template (a ₹ in one table cell) switches the **whole PDF** to Arial Unicode MS: all bold and italic disappear and the typeface changes. The canvas shows no difference |
| U18 | Low | Table, Column widths: emptying a width box sets the column to 1 px instead of Auto, so the column collapses and its text is hidden (Undo needed) |
| U19 | Low | A long word without spaces in a table cell prints over the next column (canvas and PDF). The "Shaded box" CSS example has no visible effect on a table |
| U20 | Low | Related list editor: the colour boxes H. Font, H. BG, Cat. Font, Cat. BG all show the same blue although the list prints black on grey; "Select the Category" lists "Forecast Category" twice; the object list shows API names with no search; "Configure Chart" with no chart field saves as a success and simply prints no chart |
| U21 | Low | Related list in the PDF: the column headings are not repeated on the second page |
| U22 | Medium | Header text taller than the header height is silently cut off (8 lines in a 100 px header print 4 and a half), with no hint in the editor. "Unique First Page Header" ticked without choosing its column count saves as a success and does nothing |
| U23 | Medium | A long watermark text is **cut off at both ends** in the preview and the PDF ("CONFIDENTIAL ... outside the company" prints from "L" to "outsi"), with no wrapping, shrinking or length warning. The watermark window also has three scrollbars one inside another at 1272 x 541 |
| U24 | Low | The watermark sits under the page content, so filled table and related list cells (the default look) hide it completely where they are |
| U25 | High | Template name can be saved empty. Gear > Save as > New Template with the name cleared > Save: a new template is created and named by its record Id (`a02h9000002IoLZ`). Gear > Properties on a draft, clear the name, Save: the template is renamed to its record Id. No message either time. Expected: the same "Enter a template name." check that the New template window has (that one passes, also for spaces only).  **Fixed** (re-checked: both windows say "Enter a template name."). |
| U26 | Medium | Gear > Save as > New Version, double-click Save: two records are created, both "Version 2", and the versions list shows "Version 2, Version 2, Version 1 (active)". The button stays enabled while saving.  **Fixed** (re-checked: double-click made one record). |
| U27 | Low | Properties of an active template say "This template was active, so it cannot be changed. Make a new version with Clone." There is no Clone button (it is "Save as"), and "was active" reads as no longer active. Page settings and Watermark are disabled with no explanation at all. The template picker cuts a long name before the "(vN)", so versions of a long-named template look the same. |
| U28 | High | Deleting a template destroys the watermark of its copies. Save as (New Version or New Template) copies only the watermark settings, which point at the same file, owned by the source template. Delete the source: the file goes with it. Reproduced: ZZ Load T002 (text watermark) > Save as New Template > delete ZZ Load T002. The copies (one of them Active) still say "Watermark: Yes"; their PDFs have no watermark (the 600x600 image is replaced by a 48x48 picture) and no message. `SaveDocumentTemplate.cloneDocumentTemplate` and the delete by `FirstPublishLocationId`.  **Fixed** (re-checked: source deleted, the copy keeps the file and prints the watermark). |
| U29 | Low | Page settings accept a negative page margin: bottom -50 px printed a 50-row related list with rows 20 and 21 missing (pushed off the page). No warning. |
| U30 | High | Visibility rule: choose only the Object, leave Field and Value empty, Save: it saves without a message (the outline shows the eye mark; the stored condition has no field). Opening the filter again shows only a red "Cannot read properties of undefined (reading 'dataType')", Save disabled; the only way on is Clear rule. With two conditions where the second is empty, Save does nothing at all and says nothing.  **Fixed** for the empty field (re-checked: "Choose a field in every condition, or remove the empty condition."). |
| U31 | Low | Footer: tick "Display Page Number Sequence" without choosing a column count and Save: "Section \"Footer\" was Saved", but the PDF prints only an empty footer line, no page numbers (same pattern as U22). |
| U32 | Low | Scrolling down past the end of the canvas scrolls the Salesforce page too, into a large blank area with no part of the canvas on screen. |
| U33 | Low | Header: "Show header on: All pages except the first" can be combined with "Unique First Page Header". The first page header can be filled and saved, but never prints (page 1 has no header). No hint. |
| U35 | Medium | After the U8 warning, press Cancel: the canvas stays on the old template (with its unsaved block) but the picker now shows the OTHER template name (picker said ZZ Load T004, Settings said ZZ Load T003). Also: Save as with an unsaved layout switches to the copy and drops the unsaved block from both, without asking. |
| U36 | Low | A visibility condition on a number field (Annual Revenue) accepts the value "abc" without a message; the section then never prints. |
| U34 | Medium | Translations: type `Namaste & <b> "q"` as the translated value, save, reopen: the box shows `Namaste &amp; <b> &quot;q&quot; ...</b>` (HTML codes and a closing tag nobody typed). Save stays disabled until Source value is filled, and nothing says it is required; duplicate words give no message either. |
| U37 | Medium | Translations: add Word / token `ZZHELLO`, Source value `Hello`, and write `<<ZZHELLO>>` in a text section, as the window's own hint ("No <<WORD>> tokens") suggests. The PDF prints `<<ZZHELLO>>` unchanged. The key used is the Source value (`MultiRecordSections.translationMap`), so only `<<Hello>>` would be replaced. |
| U38 | Low | Canvas, Preview PDF window on a short screen (viewport 1272x541, laptop at 150% display scaling). Steps: Preview PDF, pick a record, Show the real PDF. Expected: the PDF uses most of the window. Actual: only a strip about 130 px high of page 1 is visible; title, record row and footer take the rest. A search with no matching record also shows nothing (no 'no results' text), and the window shows the language as 'en_US' while the toolbar says 'English'. |
| U39 | Low | Generate PDF screen: the template search list is only about 1.5 rows high, so even two results need scrolling. |
| U40 | Medium | Generate PDF screen, template search. Steps: type 'ZZ Copy W' quickly. Expected: only ZZ Copy W. Actual: the list still shows the results of an earlier, shorter text (first row is another template) and stays so; deleting and retyping the last letter gives the right result. The wrong template is easy to pick (it happened during this test). Cause (code): multiLookupComponent.handleKeyChange calls Apex on every key and takes whichever answer arrives last; no delay and no check that the answer belongs to the current text. |
| U41 | Medium | Canvas, a template that was activated and then deactivated. Steps: Activate, Deactivate, look at the canvas. Actual: status reads 'v1 - Inactive' but the canvas stays read-only (add buttons greyed, no section toolbar) with no message anywhere saying why or what to do. |
| U42 | High | Classic builder. Steps: Edit Properties, empty the name, Save; or New, type only spaces, choose Account, Save. Expected: refused. Actual: both save, and the template is named by its record Id (e.g. 'a02h9000002Imme'), or shows as '- v1' in the list. A name over 80 characters is cut with no message. The U25 fix covers the canvas and Clone; these two windows are not covered. |
| U43 | Low | Classic builder, after saving Edit Properties or deleting a template: the list highlights the first template while the editor still shows the one just saved, and two or three sections stay highlighted at once. |
| U44 | Medium | Classic builder, Clone then New Template, viewport 1272x541. The window grows taller than the screen: the title and close button go above the top, scrolling does not bring them back and Escape does nothing. The only ways out are Save (makes a copy) or reloading the page. |
| U45 | Low | Classic builder: templates without a version number are listed as 'vundefined'; Preview with no record chosen does nothing and says nothing; 'permanantly' in the delete question; the 'New Template' button label is cut off in the Clone window. |

## Canvas server calls under load (anonymous Apex)

| Call | Result |
|---|---|
| Template list, 132 templates | 26 ms |
| Open `ZZ Load Big` (150 sections) | 36 ms, 67 KB |
| Live preview, 150 sections | 147 ms |
| Live preview, 180 x 8 table | 50 ms |

These time the server only, not the drawing in the browser.

## Fixed after the round (2026-12-09)

- U35: Cancel puts the picker back on the open template. Save as and version switching now ask before dropping unsaved layout changes.
- U42: the classic New and Edit Properties windows refuse an empty or spaces-only name.

Both are deployed and pass the automated tests (338 Apex, 207 jest in the affected components). Neither has been re-checked on screen. The silent cut of names over 80 characters, also noted in U42, is unchanged.
