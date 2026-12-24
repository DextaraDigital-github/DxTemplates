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
