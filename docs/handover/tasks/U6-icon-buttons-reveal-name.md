# U6: icon buttons that reveal their name on hover (`dxcIconButton`)

Owner idea (2026-12-03): "when we hover on the icon we expand the width of the button and show the button name; more appealing and catchy." Rules are in `docs/roadmap/canvas-ui-followups.md` (section U6). Read it first.

## Work
1. New component `canvas/main/default/lwc/dxcIconButton` (`@api icon`, `label`, `tooltip`, `variant`, `disabled`, `whenClick` as a function property; an `@api` name may not start with `on`). The button widens smoothly (about 150 ms) on hover and on keyboard focus to show its label; the native `title` keeps the long explanation; `alternative-text`/aria-label always carry the name.
2. Use it in the **top bar** and the **left panel** icon buttons of `dxcCanvas` (view toggle, list view, zoom, page size, full screen, preview, template gear, add text, add pin, add section). There the expanded button floats over its neighbours (position absolute, soft shadow, no layout shift of other controls).
3. Dense toolbars (section toolbar on the page, pin toolbar): **no widening**; show an immediate small label chip under the icon on hover and focus.
4. "Preview PDF" keeps a permanent label.
5. Accessibility: label visible on focus, nothing hover-only, `prefers-reduced-motion` turns the animation off, touch devices keep `title`.
6. Not for the old editors' rich-text toolbars.
7. Only SLDS utility icons that exist in this org: add arrowdown arrowup back check close contract_alt delete edit edit_form expand expand_alt filterList forward full_width_view hide image list page pin pinned preview settings text visibility_rule_assigned dash. Do not replace an existing valid icon.
8. Existing behaviour and existing `title` texts must not change; existing Jest tests must keep passing (update selectors only where markup changes).

## Tests first
Jest: the new component (renders icon and label, hover/focus adds the expanded state, click calls `whenClick`, disabled blocks click, aria label always set), canvas top bar and left panel use it, dense toolbars show the chip and do not widen. Lint: `canvas/` stays clean.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy and do not commit. Leave changes in the working tree and write `docs/handover/tasks/U6-report.md`, then stop. Claude runs Jest, lint, deploy and checks in the browser.
