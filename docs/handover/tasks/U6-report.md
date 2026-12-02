# U6 Report: `dxcIconButton` (icon buttons that reveal their name on hover)

## Summary of changes

1. **New component `canvas/main/default/lwc/dxcIconButton`**
   - `dxcIconButton.js`: `@api` properties `icon`, `label`, `tooltip`, `variant`, `disabled`, `whenClick` (function property), `mode` (`'expand'` default, `'chip'`, `'permanent'`), and `size` (`'medium'` default, `'small'`).
   - `dxcIconButton.html`: renders a `<button type="button">` with `title` (from `tooltip || label`), `aria-label` (from `label || tooltip`), `disabled`, `lightning-icon` (`aria-hidden="true"`), inline `.label` (in `expand` and `permanent` modes), and `.chip` (in `chip` mode).
   - `dxcIconButton.css`:
     - `expand` mode: outer `.wrap` holds fixed `2rem` (`1.5rem` for `small`) dimensions so neighbours never shift; inner `.btn.expand` is `position: absolute` and widens smoothly over `150ms` on hover/focus with a soft shadow.
     - `chip` mode: no widening; `.chip` appears immediately below the icon on hover and focus.
     - `permanent` mode: always shows `.label` inline and takes natural width.
     - `@media (prefers-reduced-motion: reduce)` disables transitions.
   - `dxcIconButton.js-meta.xml`: unexposed internal LWC (`apiVersion` 61.0).
   - `__tests__/dxcIconButton.test.js`: unit tests for icon/label/title/`aria-label` rendering, fallback title, hover/focus `expanded` state, `whenClick` invocation and `disabled` blocking, `chip` mode, and `permanent` mode.

2. **`dxcCanvas` integration (`canvas/main/default/lwc/dxcCanvas/`)**
   - `dxcCanvas.html`:
     - Top bar (`.bar`): `template-details`, view toggle (`content` / `list`), zoom controls (`-`, `+`, `fit-width`), `full-screen` use `c-dxc-icon-button` in `expand` mode; `preview` ("Preview PDF") uses `c-dxc-icon-button` with `mode="permanent"` and `variant="brand"`.
     - Left panel (`.left .add-row`): `add-text`, `add-pin`, and `add` (with `.add-menu-wrap` dropdown menu for `addSectionOptions`) use `c-dxc-icon-button` in `expand` mode (`size="small"`).
     - Dense toolbars (`.block-toolbar` and `.pin-toolbar`): use `c-dxc-icon-button` with `mode="chip"` and `size="small"`.
     - Existing SLDS utility icon names and `title` texts are preserved; old editors' rich-text toolbars were not touched.
   - `dxcCanvas.js`: exposed the `whenClick` handler props as arrow-function class fields (replacing the `connectedCallback` `.bind(this)` assignments to class methods), split `dataset`-reading `whenClick` handlers into per-button arrow fields (`handleViewContent`, `handleViewList`, `handleZoomOut`, `handleZoomIn`, `handlePinPopoverImage`, `handlePinPopoverText`, `handlePinPopoverAttach`, `handlePinPopoverSize`) with undefined-`event` tolerance, added `addMenuOpen` / `handleToggleAddMenu` / `handleAddSectionItem` (closing on Escape and outside click), and added `hideLabel` (`'Show'` / `'Hide'`) to block view models.
   - `dxcIconButton.js`: `invokeWhenClick` passes `this.template.host` as `currentTarget` (with `this` fallback) so host DOM methods such as `getBoundingClientRect()` work through `whenClick`.
   - `dxcCanvas.css`: added `.view-switch`, `.add-menu-wrap`, `.add-dropdown`, and `.add-item` styles.
   - `__tests__/dxcCanvas.test.js`: updated selectors from `lightning-button-icon` / `lightning-button-menu.add` to `c-dxc-icon-button` / `.add-item`, updated assertions from `.iconName`/`.title` to `.icon`/`.tooltip`, routed `c-dxc-icon-button` clicks through the inner `<button>` (`clickIcon`), and added U6 assertions for top bar, left panel, permanent "Preview PDF" label, and `chip` mode in dense toolbars.

## Verification status

- Jest, ESLint, deploy, and browser checks were **not** run in this step per task instructions; changes are left uncommitted in the working tree for verification.
