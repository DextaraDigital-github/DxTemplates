# B1: the List button disappears after switching views (U6 regression)

Owner report (2026-12-03): "I opened a template, clicked List, then clicked the Page button; the canvas opened and I cannot see the List button again. It should always be there."

## Reproduced in the browser
After a mouse click on the **Page** button the button keeps focus, so `dxcIconButton` (mode `expand`) stays expanded with its label ("Page") and, being absolutely positioned (floating over neighbours), it **covers the List button** next to it. The same can happen for any neighbouring pair (Zoom out/Zoom in, Page size, Full screen, Live data, Preview).

## Fix (in `canvas/main/default/lwc/dxcIconButton` and the top bar in `dxcCanvas.html`)
1. `dxcIconButton` in `expand` mode expands **only while the pointer is over it** and on **keyboard focus** (`:focus-visible` or a focus event that was not caused by a mouse press). A mouse click must not leave it expanded: after `click`/`mouseup`, collapse and `blur()` the inner button (or track `_pointerFocus` set on `mousedown` and ignore that focus for expansion). When the pointer leaves, it collapses even if it has focus from the mouse.
2. The two view toggle buttons (Page and List) and the zoom group are a **segmented group**: use `mode="chip"` (label chip under the icon, no widening) for those so that neighbours are never covered; keep `expand` mode for the stand-alone icons (Template settings, Live data, Page size, Full screen, left panel buttons) and `permanent` for Preview PDF.
3. A floating expanded button must never cover the button of the **same group** when hovered: if you keep `expand` anywhere inside a group, expand toward the free side (right-aligned groups expand to the left, which is already the case) and add a Jest test of the class names, not of pixels.
4. Hover texts and alternative text unchanged.

## Tests first (Jest)
- `dxcIconButton`: mousedown + click leaves the button collapsed (no expanded class) and not focused-expanded; keyboard focus (focus without mousedown) expands; mouseleave collapses; `prefers-reduced-motion` behaviour unchanged.
- `dxcCanvas`: clicking Page then List then Page keeps both buttons rendered and neither has the expanded class; the Page and List buttons use `mode="chip"`.

## Rules (hard lessons)
LWC forbids assigning to class methods (arrow-function class fields); function props called from a child get no DOM event; tests use `new CustomEvent`; lint: `canvas/` stays clean; `@api` names may not start with `on`.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy, do not commit; write `docs/handover/tasks/B1-report.md`, then stop. Claude runs Jest/lint, deploys and checks in the browser.
