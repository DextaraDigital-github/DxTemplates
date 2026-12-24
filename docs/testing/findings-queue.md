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
