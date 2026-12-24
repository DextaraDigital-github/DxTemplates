# Canvas toolbar test, first pass (2026-12-24)

Org: raw-code scratch org dxt-raw-30d (namespace DxCPQ), dev-working at 100ad8c, Edge (Claude in Chrome). Template "ZZ Popover Test" on Account.
Checklist ids: NB-CAN-001 to NB-CAN-033 (docs/testing/runbook/control-checklist.json). Statuses in the json are NOT updated yet.

## Popover fix, final state (table editor)
Fix chain on fix-table-popover: 3854124 (inside clicks), 213846e, 17d41d7 (transparent backdrop), 376f587 (raise formatting bar above backdrop). Merged into dev-working (100ad8c).
Root cause of the outside-click failure: in the real org a window click listener inside the table editor never ran (no console output from a log at the top of the handler; Escape on a window keydown listener works). Replaced by a backdrop element.
Verified on screen after a hard reload (Ctrl+Shift+R): inside clicks keep the popover open; outside click closes it; switching straight from Column widths to Table design to the table menu works on the first click.
LESSON: after deploying to the scratch org, reload the tab with Ctrl+Shift+R. A normal reload kept serving the old component and made two fixes look broken.

## Canvas toolbar results
Pass: Template properties dialog opens (name 15/80, related type read-only, description, currency options, version/status footer); Close discards edits.
Pass: Page view and List view toggles (list shows #, Name, Type, New page, Filter, Details, row actions; zoom hidden in list view).
Pass: Zoom menu levels 50/75/100/150 (page shrinks, label updates).
Pass: Live data popover opens; record search works with the keyboard and shows "Showing real values from ZZ Raw Account"; merge field resolves in the canvas; banner close stops it.
Pass: Save as dialog (New Version / New Template toggle; New Template unlocks the name); Close.
Pass: Activate (banner "active and read-only", Delete disabled, edit tools dimmed, button becomes Deactivate); Deactivate (banner "was active before, so it is read-only", Delete enabled again).
Pass: unsaved-changes banner when leaving the table editor ("Keep editing" / "Leave without saving").
Pass: PDF preview (record picker, "Show the real PDF", Open in a new tab; 6 KB, 4.5 s).

## Findings
1. Live data popover: clicking the record search box with the mouse closes the popover (clicking the title does not). Keyboard works (Tab, type, ArrowDown, Enter). Same pattern as the table editor: probable outside-click handler misreading clicks inside child components. Needs a fix.
2. Zoom menu has only 50/75/100/150; the checklist expects Fit width, Zoom in and Zoom out entries (NB-CAN-012 to 014). Confirm whether they exist elsewhere or the checklist is out of date.
3. The toolbar shifts position when a button shows its text label on hover or focus (Properties, Live data, Save as); popovers anchored to those buttons move with it.
4. Deactivated templates stay read-only. Confirm this is intended.

## Not tested yet
Template picker drawer and its label cases (001, 002), Admin Settings (006, 007), full screen toggle (033), Delete (031), language combobox and translations (024 to 026), page size label (010), left panel, page, list view row actions, pin popover and toolbar, block toolbar, banners, toasts, persistence.
