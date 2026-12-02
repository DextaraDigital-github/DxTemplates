# U3: edit a section in the page area instead of a popup

Owner feedback (2026-12-02): clicking Edit section opens a popup in which the details and options are hard to understand and one has to scroll to modify; "not at all user friendly, we need to figure out a better way". Part of `docs/roadmap/canvas-ui-plan.md`. My proposal (the owner asked for a better way and did not name one): the editor is shown **in the builder area itself**, in place of the page, instead of a LightningModal.

## Why this is better (what I saw)
The modal (`dxcSectionEditor`, a `LightningModal`) is limited in height (about 600 px of a 950 px screen), has its own scrollbar around an editor that has another scrollbar inside, a title bar plus footer taking space, and popups cannot dispatch events normally (we pass function properties). The builder area has the whole screen (after U2 there is no right panel), so the editor can use it fully.

## Behaviour
- "Edit section" (toolbar icon, double click, list view Edit, header and footer strips) switches the builder area to an **editor view**: a slim bar at the top with a **Back** icon button (`utility:back`, title "Back to the page") and the breadcrumb "<Template name> > <Section name> (<Type>)"; the **editor component fills the rest of the height and the width**. The existing `templateContentDetails`, `templateTableDetails`, `templateRelatedObjects`, `templateHeader` and `templateFooter` are reused unchanged with the same properties and events as in `dxcSectionEditor` (read it for the exact wiring, including the active-template lock handling and the `Previously_Active__c` workaround). Closing returns to the page (or list view) with the same scroll position, the edited section selected and refreshed.
- The left outline stays visible and clickable: choosing another section while editing asks "Leave this section? Unsaved changes will be lost" only if the editor reports unsaved changes (the editors fire `datasaved` events with `detail:false` when edited; reuse that).
- The editor must not need an inner scroll for its own toolbar: give its host a flex column with `min-height: 0; flex: 1` and let the rich text area grow (the editor's own CSS decides its inner height; check in the browser which container needs `height: 100%` and fix by styling the host wrapper only, never the old components' internals; an optional small CSS-only change to `templateContentDetails.css` is allowed only if there is no other way, and must be reported).
- Save and Update behave as in the old popup (the editors save themselves and notify through the same callbacks: with an in-page component these are normal events now, so use normal event handlers where simpler, but keep behaviour: toast, reload of the canvas, the new section selected after creation).
- Header and footer editors open the same way. Page settings, watermark, properties, clone, filter and preview stay modals (they are small dialogs).
- Delete `dxcSectionEditor` (and its tests) only after the new view fully replaces it; port every test.

## Tests first
Jest: the edit icon switches to the editor view and Back returns with the selection; the right editor component is rendered per section type with the right properties (record id, type, template record, locked flag, row count and so on), also for header and footer; a saved event reloads the canvas and returns; the unsaved-change guard when selecting another section; locked templates open the editor read-only as before; list view Edit opens the same view. Keep lint clean.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy. I (Claude) deploy, run Jest and lint, and test every section type (text, table, related objects, header, footer, clause) in the browser, including long content, then send you failures with descriptions of the screens. Do not commit; leave changes in the working tree and write `docs/handover/tasks/U3-report.md`, then stop.
