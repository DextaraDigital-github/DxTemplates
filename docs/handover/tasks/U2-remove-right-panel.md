# U2: remove the right panel (everything moves onto the canvas or into a Template dialog)

Owner request (2026-12-02): "get rid of the right side panel altogether... move all the options on to the canvas... move the Template toggle to the horizontal banner as an icon and open a popup with details, similar to the previous builder." Part of `docs/roadmap/canvas-ui-plan.md`. U1 (icons and hover texts) is already in; every icon-only control you add here also needs `title` and `alternative-text`.

## Layout
- Remove the right column (`.right`, the "Selected / Template" tabs and both panels) from `dxcCanvas.html`, `.css`, `.js`. The `.designer` grid becomes two columns: the left panel (outline) and the middle (page or list). The page area gets the freed width.
- The `panel`, `showTemplate`, `handlePanel`, tab variants and the item/template panel state go away; keep the handlers the moved actions need.

## Selected section: everything on the on-page toolbar
The toolbar (G9) at the top right of the selected block gets two more icons: **Edit section** (`utility:edit`, title "Edit the content of this section"; same handler as the old "Edit section" button, also on double click as today) and **Hide from / show in preview** (`utility:hide`, title "Leave this section out of the preview" or "Show this section in the preview again": the same behaviour as the old "Leave out of preview" button for saved sections; for unsaved text blocks the delete icon already removes them, so no hide icon there). Order: Edit, Move up, Move down, Filter, Hide, Delete. The tag with the name and type stays. Keep the class names used by tests where they still exist and update the others.

## Selected pinned item: a floating toolbar and property popovers
A selected pin shows a small floating toolbar just above it (outside the pin, like the block toolbar, never moving content), icons with hover texts:
- **Image** (`utility:image`): opens a small popover with the file upload for the pin (reuse the existing `lightning-file-upload` handling); when the pin has an image the popover shows the thumbnail and "Remove image".
- **Text** (`utility:edit_form`): popover with the text area.
- **Pinned to** (`utility:pinned`): popover with the three choices Section (automatic), First page, Every page, plus the "Will be linked to: <section>" line, or the read-only Header/Footer note for band pins.
- **Size and position** (`utility:expand`): popover with From left, From top, Width, Height, Keep proportions, Reset size: the same fields and behaviour as the old panel, including the blur-based clamping.
- **Delete** (`utility:delete`): removes the pin as the old "Remove" did.
Use a lightweight popover (an absolutely or fixed positioned div with the `slds-popover` classes, closed with Escape or a click outside), not a modal. Keep all the model functions (`updatePinned`, `sizeAfterChange`, `setPinImage`, the resolve on save and so on) unchanged. When the floating toolbar would go above the top of the scroll area, show it below the pin instead.

## Template details dialog (replaces the Template tab)
- A new icon button in the top bar, right of the template picker: **Template** (`utility:settings`, title "Template details and settings"), opens a new LightningModal `dxcTemplateDetails` (size medium, title = the template name) that holds what the Template tab held, laid out like the previous builder's template details: a read-only summary (name, description, related to, version, status active or inactive, Apex class, flow, process type, watermark yes or no), the list of versions (each opens that version as today), and the action buttons as a tidy grid with icons and labels: Properties, Page settings, Watermark, Save as new version or template, Activate or Deactivate, Delete (with the same confirm step as now). All behaviours and handlers stay as they are today in `dxcCanvas.js` (reuse the existing open-popup helpers; modals cannot dispatch events, so pass function properties as the other canvas popups do). Disabled states for locked (active) templates as now.
- Delete the old Template tab code and its Jest tests; port the tests to the dialog (`dxcTemplateDetails.test.js`) and to the canvas (the top bar icon opens it with the right properties).

## Tests first
Jest: no right panel in the DOM; the toolbar has the new icons in the right order with titles and each calls its handler; hide and show for saved sections and no hide icon for unsaved text blocks; the pin toolbar appears for a selected pin, each icon opens its popover, the size popover applies the same rules as before (reuse the existing assertions), image upload and remove, pinned-to choices, delete; the popover closes on Escape and on an outside click; the Template icon opens the dialog with the template data; the dialog buttons call the injected handlers; a locked template disables the actions; all existing canvas behaviours that were tested through the right panel are re-tested through the new controls. Keep lint clean.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy. I (Claude) deploy, run Jest and lint, check in the browser (popovers must not be clipped by the scroll area: use fixed positioning if needed) and send you failures. Do not commit; leave changes in the working tree and write `docs/handover/tasks/U2-report.md`, then stop.

## Small fixes found after U1 (same task)
- **Fit width** and **Full screen** use the same icon (`utility:expand_alt`) and look identical. Give Fit width its own icon (`utility:resize_horizontal`, keep the title) and keep `utility:expand_alt` for Full screen (and its existing exit icon).
- With the right panel gone, widen the left panel (outline) from 190 px to **230 px** so section names wrap less; give the outline rows a two-line clamp with `title` showing the full name.
