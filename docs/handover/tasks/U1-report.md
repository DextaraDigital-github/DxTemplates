# U1 Report: Icons and Hover Texts

## Summary of Changes

### 1. Canvas Jest Tests (`canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js`)
- Updated existing queries from `lightning-button.add-text`, `lightning-button.add-pin`, and `.view-switch lightning-button[data-view=...]` to `lightning-button-icon`, and updated `listBtn.variant` expectation from `'neutral'` to `'border'`.
- Added the `c-dxc-canvas: U1 icons and hover texts` test suite verifying:
  - Left panel renders `.add-row` with `.add-text`, `.add-pin`, and `lightning-button-menu.add` in one row with their `title` and `alternative-text` attributes, no `Add` heading, and `Outline` directly below.
  - Top bar has no `.poc-note` badge, and icon buttons (`content`/`list` view switch, zoom out/in, fit width, full screen / exit full screen, preview PDF) have the expected `title` attributes.
  - Every `lightning-button-icon` in the shadow tree has a non-empty `title` or `alternative-text`, and no icon-only `lightning-button` is rendered (in both Content and List views).

### 2. Canvas (`canvas/main/default/lwc/dxcCanvas/`)
- **`dxcCanvas.html`**:
  - **Left panel**: Removed the `Add` heading; placed Text block (`utility:text`), Pinned item (`utility:pin`), and Add section (`lightning-button-menu` with `utility:add`, `variant="border"`, `icon-size="small"`) in a single `.add-row` with `alternative-text` and `title` hover texts, keeping `.add-text`, `.add-pin`, and `.add-item` classes. `Outline` now sits directly below `.add-row`.
  - **Top bar**: Removed the `poc-note` badge. Replaced Content/List `lightning-button`s with `lightning-button-icon`s (`utility:page`, `utility:list`) inside `.view-switch`, added `title` to Zoom out/in, replaced Fit width with `lightning-button-icon.fit-width` (`utility:expand_alt`), replaced Full screen with `lightning-button-icon.full-screen`, and replaced Preview PDF with `lightning-button-icon.preview` (`utility:preview`, `variant="brand"`).
  - **Other canvas icons**: Added `title="Starts on a new page"` to the List view `utility:check` icon and `alternative-text` to the header/footer strip `utility:topic2` icons.
- **`dxcCanvas.css`**:
  - Removed `.poc-note` and `.zoom lightning-button` rules.
  - Replaced `.add` stacking rule with `.add-row` flex layout, small gap, and bottom divider border.
- **`dxcCanvas.js`**:
  - Updated `contentViewVariant` and `listViewVariant` to return `'brand'` / `'border'` for `lightning-button-icon`.
- **Canvas dialogs** (`dxcSectionFilter`, `dxcPageSettings`, `dxcWatermark`, `dxcTemplateProperties`, `dxcTemplateClone`, `dxcCanvasPreview`, `dxcSectionEditor`): inspected; none contain icon-only controls.

### 3. Existing Builder (`force-app/main/default/lwc/`)
Added missing `title` and/or `alternative-text` attributes to icon-only controls in:
- `force-app/main/default/lwc/templateDesignerCMP/templateDesignerCMP.html` (section list `drag_and_drop` icons, `visibility_rule_assigned` icon, translation import `upload` button-icon)
- `force-app/main/default/lwc/templateRelatedObjects/templateRelatedObjects.html` (`Add`, `Remove`, `Move up`, `Move down` button-icons)
- `force-app/main/default/lwc/dxTemplateSetup/dxTemplateSetup.html` (`Import templates`, `Export templates`, `Copy to clipboard` button-icons)
- `force-app/main/default/lwc/menuSetup/menuSetup.html` (`Filter by object` `lightning-button-menu`)
- `force-app/main/default/lwc/menuSetupRow/menuSetupRow.html` (`Expand` icon)
- `force-app/main/default/lwc/modal/modal.html` (`Close` button-icon `alternative-text`)
- `force-app/main/default/lwc/searchCategory/searchCategory.html` (`Show options` and `Selected` icons)
- `force-app/main/default/lwc/imageResizeCMP/imageResizeCMP.html` (`Confirm resize` and `Discard resize` icons)

Inspected and confirmed already compliant (no changes needed): `templateContentDetails.html`, `templateTableDetails.html`, `templateHeader.html`, `templateFooter.html`, `templateHeaderType.html`, `templateFooterType.html`, `conditioncmp.html`, `conditionRowcmp.html`, `dxShowSelectedTemplate.html`, `multiLookupComponent.html`, `dxLookupFieldsDisplaycmp.html`, `cloneDocumentCmp.html`, `displayRelatedObjectsData.html`, `summaryChildHierarchy.html`.

## Verification Status
- Commands were not run in this environment (file edits only). Jest tests and LWC lint remain to be executed by the reviewer.
