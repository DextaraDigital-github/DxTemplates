# G9b Report: Follow Moved Section & Outline Filter Indicator

## Summary
Implemented both items from `docs/handover/tasks/G9b-follow-and-filter-indicator.md`, writing the Jest tests first and updating the `dxcCanvas` LWC component (HTML, CSS, JS). Commands were not executed in this environment (`run_command` not used per task rules).

## Changes

### 1. Tests first (`canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js`)
Added the `c-dxc-canvas: follow moved section and outline filter indicator (G9b)` suite covering:
- Outline row shows `lightning-icon.outline-filter` (`utility:visibility_rule_assigned`, `size="x-small"`, `alternative-text="Visibility filter applied"`, `title` = `filterExpression`) only when `hasFilter` is true, and updates immediately after saving or clearing a filter via `DxcSectionFilter` (`whenSaved`).
- After Move down, the moved block remains selected, both the block and its outline row are scrolled into view (`scrollIntoView({ block: 'center', behavior: 'smooth' })`), and the `.follow` highlight class is set on the selected block.
- No scrolling or highlight occurs when Move up/down is blocked (first/last block) or when the template is locked (`active: true`).
- After Delete, the neighbour block (next, or previous if last) is selected and scrolled into view.
- After Add text block, Add pinned item, and Add section, the newly added item is selected and scrolled into view.
- Selection is preserved by Salesforce `sectionId` across server layout reload (`handleSaveLayout` -> `loadTemplate`).

### 2. Follow moved/added/deleted section (`dxcCanvas.js`, `dxcCanvas.css`)
- Added `scrollIfNotVisible(el, container)` helper (calls `el.scrollIntoView({ block: 'center', behavior: 'smooth' })` only when `el` is not already fully inside `container` vertically, and still scrolls in JSDOM where `getBoundingClientRect()` has zero dimensions).
- Added one-shot `scrollToKey` and `highlightKey` (cleared after 1s via `highlightTimer`, also cleaned up in `disconnectedCallback`) with `followKey(key)` and `scrollKeyIntoView(key)` run in `renderedCallback`.
- Reused `scrollToKey` in `handleOutline` and wired `followKey` into `shift` (only when move is valid and unlocked), `handleDeleteBlock`, `handleRemoveBlock`, `handleAddText`, `handleAddPin`, `reload({ selectAdded })` (for `handleAddSection`), and `loadTemplate(templateId, { selectSectionId })` (for `handleSaveLayout`).
- Added `@keyframes follow-outline` (1s outline animation, no layout change) on `.block.selected.follow` and `.pin.selected.follow` in `dxcCanvas.css`.

### 3. Outline filter indicator (`dxcCanvas.html`, `dxcCanvas.css`, `dxcCanvas.js`)
- Updated `.item` in `dxcCanvas.html` and `dxcCanvas.css` to a flex row with `lightning-icon.outline-filter` (`utility:visibility_rule_assigned`, `size="x-small"`, `alternative-text="Visibility filter applied"`, `title={b.outlineFilterTitle}`) rendered at the right end only when `b.hasFilter` is true, keeping row height unchanged.

## Verification
- Not run (no commands executed per task instructions). Ready for Jest, ESLint, and org deployment/browser verification.
- Follow-up fix: refreshed `this.baseline` via `refreshBaseline()` / `hasUnsavedItems()` after immediate `saveSequences` in `persistOrder` and after successful delete `reload` in `handleDeleteBlock` (only when no unsaved text blocks, unsaved pins, removed saved items, or saved text/pin edits remain), with Jest tests added first in `dxcCanvas.test.js`.
- Jest feedback fix: moved `followKey(this.selectedKey)` and `refreshBaseline()` before `await this.reload()` in `handleDeleteBlock` so scroll-into-view and baseline refresh apply immediately after `removeBlock` and survive `reload()`, and extended `flush()` to 5 microtask ticks in `dxcCanvas.test.js` so `handleSaveLayout` (`saveItem` -> `saveSequences` -> `loadTemplate` -> LWC render) settles before assertions.

- Jest feedback round 3: stored `pendingSelectSectionId` (or `pendingSelectKey` for unsaved text neighbours with fallback to first block) before `reload()` in `handleDeleteBlock`, applied/cleared it in `reload()` and `loadTemplate()` via `applyPendingSelection()`, and updated the two delete tests' mock reload data so `Prices` retains its `S2` section ID.