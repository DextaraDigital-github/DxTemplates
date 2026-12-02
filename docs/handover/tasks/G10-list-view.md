# G10: Content / List view switch (and a small headroom fix)

Owner request (2026-12-02): "another view for all the sections: now I do not want to see the content, a switch to see the list of sections with their properties; when I switch back, the content as well." Part of `docs/roadmap/canvas-round2-plan.md`.

## Behaviour
- A switch above the page, in the top bar next to the zoom controls: two buttons **Content** (default, today's page) and **List** (`lightning-button-group` or a `lightning-radio-group` with `type="button"`, small). The choice is kept while the user stays on the canvas (component state; also remember it per browser with `localStorage` wrapped in try/catch, key `dxcCanvas.view`).
- **List view** replaces the paper (and the header/footer strips, watermark note and zoom controls are hidden or disabled in this view) by a table that fills the middle column. One row per item **in canvas order**: saved sections, unsaved text blocks, and pinned items (shown as rows of type "Pinned item", after the blocks, with their attachment as the detail). Columns:
  1. **#** (position, 1-based, only for sections and text blocks),
  2. **Name**,
  3. **Type** (Context, Table, Related Objects, Clause, Text block, Pinned item) as the same small type chip the outline uses,
  4. **New page** (a check icon when the section starts a new page; use `startsNewPage` of `canvasModel.js`),
  5. **Filter** (the `utility:visibility_rule_assigned` icon with the expression as `title` when `hasFilter`),
  6. **Details**: for Related Objects the object name; for a pinned item what it is pinned to and whether it is an image; for others empty. Use data the model already carries (look at `canvasModel.js` and `getCanvas`; if the object name of a Related Objects section is not in `SectionInfo`, add `relatedObject` to `DxcCanvasController.SectionInfo` with a test),
  7. **Actions**: the same four icons as the on-page toolbar (Move up, Move down, Filter, Delete) plus **Edit** (opens the section editor like "Edit section"). Reuse the existing handlers (`handleMoveUp`/`handleMoveDown`/`handleFilterBlock`/`handleDeleteBlock`/edit) so behaviour (immediate order save, delete confirmation, lock rules, disabled at the ends, follow) is identical; for pinned items offer only Edit/Remove as the right panel does today.
- Clicking a row selects it (same `selectedKey` as the page, so switching views keeps the selection) and the right panel shows the same details. Double click on a row opens the editor. The selected row is highlighted and scrolled into view after a move (reuse `followKey`).
- Switching back to **Content** shows the page again with the same selection (and scrolls to the selected block).
- Use a plain accessible HTML table (`<table class="slds-table slds-table_bordered slds-table_fixed-layout">`), not `lightning-datatable`, so the row actions and styling stay simple. The table must work at phone-width only as far as the page does today (no new responsive work).

## Small fix in the same task: toolbar headroom
When a section is selected from the outline, `scrollIntoView` can leave the block's top edge at the top of the scroll area so that the on-page toolbar (placed above the block) is cut off. After scrolling a selected block into view (the one-shot scroll in `renderedCallback`), make sure there are at least 32 px (unzoomed CSS px times the current zoom factor) between the top of the scroll area and the top of the block: scroll the middle column by the missing amount. Jest test with mocked bounding rectangles.

## Tests first
Jest (`dxcCanvas.test.js`): switch renders both buttons and Content is the default; List shows one row per block and pin with the right cells (type chip, new page, filter icon and title, details); row click selects and the right panel shows it; actions call the existing handlers (immediate order save with `saveSequences`, delete asks to confirm, filter opens the modal); disabled at the ends and when locked; switching to Content keeps the selection; `localStorage` failure (throwing getter) does not break. Apex only if `relatedObject` is added.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy. I (Claude) deploy, run Jest and lint, and check in the browser. Do not commit; leave changes in the working tree and write `docs/handover/tasks/G10-report.md`, then stop.
