# U2 Report: Remove Right Panel

## Summary of Changes

### 1. Removed the right panel and widened the outline (`.left`)
- **`canvas/main/default/lwc/dxcCanvas/dxcCanvas.html`**, **`.css`**, **`.js`**:
  - Removed `.right`, the `Selected` / `Template` tabs, and all `panel` / `showItem` / `showTemplate` / `itemVariant` / `templateVariant` / `confirmingDelete` state.
  - Updated `.designer` grid to two columns: `230px minmax(0, 1fr)` (widened `.left` from `190px` to `230px`).
  - Added a 2-line clamp on `.item-name` in `.left` with `title={b.name}` showing the full section name.
  - Changed the **Fit width** top-bar icon to `utility:resize_horizontal` while keeping `utility:expand_alt` / `utility:contract_alt` for **Full screen**.

### 2. Selected section on-page toolbar (`tb-edit`, `tb-hide`)
- **`canvas/main/default/lwc/dxcCanvas/dxcCanvas.html`**, **`.css`**, **`.js`**, **`canvasModel.js`**:
  - Added **Edit section** (`tb-edit`, `utility:edit`, title `"Edit the content of this section"`) for saved non-Text sections.
  - Added **Hide from / show in preview** (`tb-hide`, `utility:hide`, title `"Leave this section out of the preview"` or `"Show this section in the preview again"`) for saved sections (`canHide: !!b.sectionId`); omitted for unsaved text blocks.
  - Toolbar button order: `tb-edit`, `tb-up`, `tb-down`, `tb-filter`, `tb-hide`, `tb-delete`.
  - Updated `previewPayload(model)` in `canvasModel.js` to exclude blocks with `hidden: true`, and styled `.block.hidden` with `opacity: 0.45`.

### 3. Selected pinned item floating toolbar and property popovers
- **`canvas/main/default/lwc/dxcCanvas/dxcCanvas.html`**, **`.css`**, **`.js`**:
  - Added `.pin-toolbar` above selected pins (or below via `.pin-toolbar.below` when near the top of `.middle`) with five icon buttons:
    - **Image** (`pin-tb-image`, `utility:image`)
    - **Text** (`pin-tb-text`, `utility:edit_form`)
    - **Pinned to** (`pin-tb-attach`, `utility:pinned`)
    - **Size and position** (`pin-tb-size`, `utility:expand`)
    - **Delete** (`pin-tb-delete`, `utility:delete`)
  - Added fixed-positioned `.pin-popover` (`slds-popover slds-popover_medium`) hosting the existing pin controls (`lightning-file-upload`, thumbnail + Remove image, text area, Pinned to combobox/band note, From left/From top/Width/Height/Keep proportions/Reset size with blur clamping).
  - Closes popovers on `Escape`, outside click, selection change, or view switch.

### 4. Template details dialog (`dxcTemplateDetails`)
- **Created `canvas/main/default/lwc/dxcTemplateDetails/`** (`dxcTemplateDetails.html`, `dxcTemplateDetails.js`, `dxcTemplateDetails.css`, `dxcTemplateDetails.js-meta.xml`):
  - `LightningModal` (`size: 'medium'`, header title = template name) displaying the read-only template summary (name, description, related to, version, status, process type, Apex class, flow, watermark), version switcher list, and 2-column action grid (Properties, Page settings, Watermark, Save as new version or template, Activate/Deactivate, Delete with inline confirmation).
  - Disables Delete when the template is active.
- **`canvas/main/default/lwc/dxcCanvas/`**:
  - Added top-bar **Template** icon (`lightning-button-icon.template-details`, `utility:settings`, title `"Template details and settings"`) right of the template picker, opening `DxcTemplateDetails` with callback props.

### 5. Tests (written first)
- **Created `canvas/main/default/lwc/dxcTemplateDetails/__tests__/dxcTemplateDetails.test.js`**: tests summary rendering, versions, action callbacks, delete confirmation/cancel, and active-template disabled state.
- **Updated `canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js`**: verified `.right` and tabs are absent, ported template actions to `template-details` -> `DxcTemplateDetails.open`, updated block toolbar tests (`tb-edit`, `tb-hide`, `previewPayload` exclusion), updated pin tests to use `.pin-toolbar` + `.pin-popover` (including Escape/outside-click close and `.pin-toolbar.below`), and verified Fit width icon (`utility:resize_horizontal`) and outline `title` attributes.

## Verification Status
- Commands were not executed in this environment; Jest, ESLint, and deployment remain to be run by the reviewer.

- Follow-up fix: closed open pin popovers on pin drag start (`handlePinDown`), stopped `mousedown` bubbling from `.pin-toolbar` to `.pin` in `dxcCanvas.html`, and cleared `window.localStorage` in `U1` / `U2` test hooks in `dxcCanvas.test.js` so List-view persistence does not leak into subsequent tests.
- Follow-up fix 2 (LWC1108): renamed `@api` callback properties on `dxcTemplateDetails` from `on*` (`onProperties`, `onPageSettings`, `onWatermark`, `onClone`, `onActivate`, `onDelete`, `onSelectVersion`) to `when*` (`whenProperties`, `whenPageSettings`, `whenWatermark`, `whenClone`, `whenActivate`, `whenDelete`, `whenSelectVersion`) in `dxcTemplateDetails.js`, `dxcCanvas.js`, `dxcTemplateDetails.test.js`, and `dxcCanvas.test.js`; verified no other `@api` properties starting with `on` or using reserved names exist in U2-added/modified files (`dxcTemplateDetails.js` only has `templateInfo` and `versions`; `dxcCanvas.js` has no `@api` properties).
- Follow-up fix 3 (browser check): replaced `utility:resize_horizontal` with `utility:expand_alt` (Fit width), `utility:fullscreen` / `utility:contract_alt` (Full screen / Exit full screen), and `utility:visibility_rule_assigned` with `utility:filterList` in `dxcCanvas`; clamped fixed-positioned `.pin-popover` inside the viewport with an 8px margin and 280px min-width (flipping left/above when near right/bottom edges); compacted `dxcTemplateDetails` with Actions first, a 3-column summary grid, and a one-line Versions row; updated `dxcCanvas.test.js` and `dxcTemplateDetails.test.js` (including `toBeFalsy()` for `activate.disabled` and `clone.disabled`).
- Follow-up fix 4: restored `utility:visibility_rule_assigned` for the outline filter indicator (`.outline-filter`) and list-view Filter column icon (`.list-filter`) in `dxcCanvas.html`, keeping only the `utility:resize_horizontal` -> `utility:expand_alt` (Fit width) and `utility:fullscreen` / `utility:contract_alt` (Full screen) icon changes.

- Follow-up fix 5: updated top-bar icons in `dxcCanvas.html`, `dxcCanvas.js`, and `dxcCanvas.test.js` so Fit width uses `utility:full_width_view` (title unchanged) and Full screen / Exit full screen use `utility:expand_alt` / `utility:contract_alt` (replacing non-existent `utility:fullscreen`).