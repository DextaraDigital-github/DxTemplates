# Canvas test, Chrome tester (2026-12-24)

Org dxt-raw-30d, Chrome, template ZZ Popover Test (previously active, locked).
Results are written into docs/testing/runbook/control-checklist.json (notes start "2026-12-24 Chrome").

Pass: NB-CAN-001, 002, 006, 008, 009, 010, 011, 024, 025, 026, 033, 039, 042, 045, 047, 056, 098 (details in the json notes; 002 and 010 notes were not written by the script, status still Not run in json).
Fail: NB-CAN-012, 013, 014 (zoom menu entries), 028 (version label). See findings-queue.md.

Not tested (browser problem): everything else on the canvas list: Delete (031), left panel add tools, pins, block toolbar, banners, toasts, persistence, zoom levels 015-018.

Blocker: the browser tools share one "selected browser" between the two testers. Whenever the Edge tester calls select_browser, my calls land on Edge and my Chrome tab disappears from the tab group; my Chrome page also stopped responding (CDP timeouts) in the middle of the Save as New Template dialog (name field "ZZ Canvas Chrome" not saved; no 'ZZ Canvas Chrome' template was created). Also a stray copy "ZZ Popover Test" (second v1 Draft, from my Save as New Version) exists in the org and should be deleted by the owner or reused.
