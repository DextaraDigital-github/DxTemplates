# Findings queue (test agents append, fixer agents pick up)


## NB-CAN-012/013/014 Zoom menu lacks Fit width, Zoom in, Zoom out (Chrome tester, 2026-12-24)
- Steps: open a template, click the zoom percent button.
- Expected: Fit width, Zoom in, Zoom out plus 50/75/100/150 (checklist). Actual: only 50/75/100/150; default label shows 125% which is not in the menu and has no check mark.
- Suspected file: force-app/main/default/lwc/dxcCanvas (zoom menu markup/handlers). Could also be a checklist-out-of-date decision; fixer to confirm with owner or update checklist.

## NB-CAN-028 Save as New Version keeps version label (v1) (Chrome tester, 2026-12-24)
- Steps: open previously-active v1 template, click banner Save as, New Version, Save.
- Expected: new version number loaded and shown in picker label. Actual: picker lists two "ZZ Popover Test v1 Draft" and label stays (v1).
- Suspected: version numbering in Save as / saveAs Apex or label refresh in dxcCanvas pickLabel.

## UX: first click on an icon button is sometimes swallowed (Chrome tester, 2026-12-24; rows NB-CAN-003/006/011)
- Steps: after a dialog closes or the toolbar changes, click Admin Settings gear or zoom button once.
- Expected: opens. Actual: only the hover text label expands (toolbar shifts), the dialog/menu opens on the second click. Related to earlier finding "toolbar shifts when a button shows its label".
- Suspected file: dxcCanvas toolbar CSS (label expands on hover/focus and moves the button under the pointer).

## NB-DET-017 Template properties Save lost edits after changing the process radios (Edge tester, 2026-12-24)
- Steps: open ZZ Edge Test, Properties, type a description, click Symbol with country, click Apex class, open its combobox, Escape, click Flow, open combobox, Escape, click None, click Save, reopen Properties.
- Expected: description and currency style saved. Actual: dialog closed with no toast; reopened dialog showed empty description and Symbol. Repeating the same edit without touching the process radios saved correctly (slow save, closed after about 2 s).
- Suspected file: force-app/main/default/lwc/dxcTemplateDetails (save payload when process type toggles Apex/Flow/None, or Escape in combobox).

## UX: first click after a dialog closes is swallowed on toolbar and left-panel icon buttons (Edge tester, 2026-12-24; NB-CAN-003, 063)
- Steps: close a modal (Properties, Filters, Image dialog), then click an icon button in the canvas toolbar (Admin Settings, Properties) or left panel (Add pin) once.
- Expected: opens. Actual: only the hover label shows; second click opens. Reproduced 5 times in Edge after the hover-label fix (71b8f4d); on the toolbar the label now overlays instead of shifting, but the click is still ignored when the pointer jumps straight to the button.
- Suspected file: dxcCanvas toolbar/left panel icon button (dxcIconButton expand mode mouse-down handling).

## NB-CTD-013 Add Link does nothing when the whole text including a merge token is selected (Edge tester, 2026-12-24)
- Steps: Text section containing "Hello world ... {!Account.Name}", Ctrl+A, click Add Link twice.
- Expected: Add link dialog. Actual: nothing opened (no dialog). With one word selected the dialog opened.
- Suspected file: force-app/main/default/lwc/templateContentDetails (link handler selection check).

## NB-CAN-101/138 "Copy to another template" does nothing (Edge tester, 2026-12-24)
- Steps: open ZZ Edge Test (draft), switch to List view, click the Copy to another template icon on rows 1 and 2 (also via script button.click()), wait 5 s.
- Expected: Copy section dialog (Choose target template). Actual: no dialog, no toast, no error on screen. Other draft templates exist (ZZ Popover Test x2) and Add Existing Section (the reverse direction) works.
- Suspected file: force-app/main/default/lwc/dxcCanvas (handler for the copy-to icon) or dxcCopySectionModal show method.

## Observations (Edge tester, 2026-12-24)
- OBS-1 Add menu loses the Header entry once a header exists (may be by design; confirm). Suspected: dxcCanvas add menu.
- OBS-2 Back in the Add Existing Section modal resets the "Put them" choice. Suspected: dxcCopySectionModal.
- OBS-3 Apply Filter(s) modal: trash icon is clipped at the modal edge. Suspected: dxcTableFilterModal / dxcSectionFilter CSS.
- OBS-4 Admin Settings Save stays enabled after a toggle is reverted to its original value. Suspected: dxcAdminSettings dirty check.
- OBS-5 Translations: typed "Hallo" in Translated value showed as "Hello" on reopen (not reproduced reliably). Suspected: dxcTranslations.
- OBS-6 Expanded hover labels of Preview/Translations toolbar buttons create a horizontal page scrollbar. Suspected: dxcIconButton expand CSS.

## NB-CAN-120 Pinned-to combobox cannot be opened by mouse (Edge tester, 2026-12-24)
- Steps: Add pin (left panel), click the anchor icon in the pin toolbar (popover Pinned to opens), click the combobox "Section (automatic)".
- Expected: option list opens. Actual: popover closes and the pin is deselected (3 of 3 tries). Keyboard Tab moved to the next toolbar button, not the combobox. Width + stepper in Size and position did not change 50 (maybe limit; unclear).
- Suspected file: force-app/main/default/lwc/dxcCanvas (outside-click/mousedown handler for pin popover treats the combobox as outside).

## NB-HOM-016 Row menu is clipped for lower rows in the Templates modal (Edge tester, 2026-12-24)
- Steps: Drawer > Full list; with 4 rows click the ... menu on rows 3 or 4.
- Expected: Open, Duplicate, Delete all visible. Actual: menu is cut off by the table scroll area; only Open (row 4) or Open and part of Duplicate (row 3) visible, Delete unreachable without scrolling.
- Suspected file: force-app/main/default/lwc/dxcTemplateHome (menu inside overflow container; use a positioned/fixed dropdown).

## NB-HOM-021 Delete confirm text shows "undefined" (Edge tester, 2026-12-24)
- Steps: Templates modal, row menu Delete on ZZ Edge Copy.
- Expected: Delete "ZZ Edge Copy" v1? This cannot be undone. Actual: text reads Delete "ZZ Edge Copy" undefined? This cannot be undone.
- Suspected file: force-app/main/default/lwc/dxcTemplateHome (confirm message uses a missing version label property).

## NB-TBL-106..110 Column menu is clipped at the bottom of the editor (Edge tester, 2026-12-24)
- Steps: Open a table section, scroll editor to bottom, click a column grip (...) above the table.
- Expected: full menu incl. Align left/center/right and Clear contents. Actual: menu cut off after Fill colour (container clips it); items below not reachable without moving the table up.
- Suspected file: force-app/main/default/lwc/dxcTableEditor (menu inside overflow container; flip upward or use fixed positioning).

## NB-TBL-006 Help popover covered by toolbar (Edge tester, 2026-12-24)
- Steps: Open a table section (editor scrolled to top), click Need Help? (?).
- Expected: all six tips readable. Actual: popover opens under the buttons but the table toolbar paints over it; tips 1 and 2 are hidden behind the toolbar.
- Suspected file: force-app/main/default/lwc/dxcTableEditor (popover z-index vs toolbar stacking context).

## NB-TBL-127 note: drag-select could not be verified (automation limitation; shift+click range works). Needs one manual check.

## Re-check of coordinator fixes after deploy 2746242 (Edge tester, 2026-12-24, hard reload)
1. NB-CAN-120 pin Pinned to combobox: PASS (opens by mouse, pin stays selected).
2. Admin Settings Save: PASS (enabled after toggle, disabled again after revert, disabled after save).
3. Table editor grip menus at the bottom: PASS (column menu flips above, row menu clamped; Align and Clear contents reachable).
4. Template Home row menu rows 3+ shows Delete; delete confirm text has no undefined: PASS.
5. Table filters dialog trash icon: fully inside the dialog edge (visual check): PASS.
6. Add Existing Section Back keeps the Put them choice (After "Edge Test"): PASS.
7. First click after cancelling the Copy modal (Properties): STILL PARTIAL. After Cancel of the Add Existing Section modal, one click on Properties only showed its hover label and did not open the dialog.
- Zoom menu: still only 50, 75, 100, 150 percent (NB-CAN-012/013/014 stay Fail).

## Edge tester round 2026-12-24 (late) findings
1. NB-DRW-004 FAIL: Esc in drawer export mode closes the whole drawer (expected: only export mode ends).
2. NB-CAN-116 FAIL (maybe automation): pin image upload finishes in Upload Files dialog but no img.pin-img appears (tried twice). Files uploaded to the template record are not listed in table Select Image dialogs ("No files found").
3. NB-PSM-005 FAIL: Preview link in Picture sharing dialog shows nothing visible.
4. NB-CAN-107 Blocked: seeded header-band pin is clipped above the visible page and cannot be selected by click.
5. Add section button: real click at the button did not open the menu (reproducible, also after hard reload); JS button.click() opened it. First click after closing a dialog is often swallowed. Needs recheck after latest deploy.
6. Fonts library table: Remove column clipped at right edge of dialog (needs horizontal scroll).
7. Related Objects header edit mode collapses the column to a narrow strip (same for table editor edit mode).
8. Footer/header image pickers list no images (Blocked).
