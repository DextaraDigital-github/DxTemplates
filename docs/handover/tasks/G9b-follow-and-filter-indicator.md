# G9b: follow the moved section, and a filter indicator in the left outline

Owner feedback on G9 (2026-12-02), both accepted.

## 1. Follow the section after it moves
- After **Move up / Move down** (toolbar and right panel), the moved block must stay **selected** and be **scrolled into view** (`scrollIntoView({ block: 'center', behavior: 'smooth' })` when it is not fully visible, otherwise leave the scroll alone; the existing code at `dxcCanvas.js` around line 269 already scrolls a block into view for the outline click: reuse that helper, do it after the re-render, e.g. in `renderedCallback` guarded by a one-shot field like `scrollToKey`). Give the block a short highlight (about 1 second, a CSS animation on the selection outline, no layout change) so the eye finds it.
- The same follow behaviour after: **Delete** (select and scroll to the next block, or the previous one if it was last), **Add section / Text block / Pinned item** (the new item), and after the layout reloads from the server following any of these (do not lose the selection: select by Id, not by index).
- The left outline row of the selected block is also scrolled into view in the outline list.
- No scrolling when the move is blocked (first/last) or when the template is locked.

## 2. Filter indicator in the left outline
- In the left "Outline" list, each row of a section that has a visibility filter (`hasFilter`, already carried by `getCanvas`/`buildModel` since G9) shows a small icon at the **right end of the row**: the same icon the previous builder uses, `utility:visibility_rule_assigned` (see `force-app/main/default/lwc/templateDesignerCMP/templateDesignerCMP.html` line ~181), `size="x-small"`, `alternative-text="Visibility filter applied"`, with a `title` that shows the readable rule expression (`filterExpression`). Rows without a filter show nothing (keep the row height unchanged).
- It updates as soon as a filter is saved or cleared from the filter dialog (the canvas refreshes after it; make sure the outline reflects it without a manual reload).
- Do not add anything else to the outline in this task.

## Tests first (Jest, `dxcCanvas.test.js`)
Outline row shows the icon with the right title only for `hasFilter` sections; it appears after saving a filter and disappears after clearing (mock the refreshed canvas); after Move down the same block is still selected, scrolled into view (spy `scrollIntoView`), highlight class set once; after Delete the neighbour is selected; no scroll when the move is blocked; selection is kept across the reload by Id.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy. I (Claude) deploy, run Jest and lint and check in the browser. Do not commit; leave changes in the working tree and write `docs/handover/tasks/G9b-report.md`, then stop.
