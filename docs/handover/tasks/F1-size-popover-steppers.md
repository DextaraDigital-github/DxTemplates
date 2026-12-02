# F1: size and position popover: one-line Width and Height, plus and minus steppers

Owner request (2026-12-03, with a screenshot): "Width and Height should always be in 1 line. Also there should be plus minus symbols or small up down arrows in those text boxes so we can increase or decrease with them." Part of `docs/roadmap/canvas-ui-followups.md`.

## Where
The popover "Size and position" opened from the floating pin toolbar (`dxcCanvas.html`, search `pin-popover` / `pin-tb-size`; handlers `handlePinChange`, `handlePinBlur` and the model functions `sizeAfterChange`, `updatePinned` in `canvasModel.js`).

## Layout
Row 1: **From left (mm)** and **From top (mm)**. Row 2: **Width (mm)** and **Height (mm)** on one line (the Height box shows "auto" when empty; when the pin has no image Height is hidden, as today). Row 3: **Keep proportions** checkbox and **Reset size** button on one line. The popover keeps its clamping inside the window (min-width about 300 px, widen it to about 340 px so two number boxes fit on a line with their steppers).

## Steppers
Every number box (From left, From top, Width, Height) gets a **stepper**: a small minus and plus on the right of the box (an inline component `dxcNumberStepper` in `canvas/main/default/lwc`, `@api label`, `@api value`, `@api min`, `@api max`, `@api step` (default 1), `@api placeholder`, `@api disabled`, `@api whenChange` (function property: **an @api name may not start with "on"**), `@api autoLabel` (text shown when the value is empty, for Height: "auto")). Behaviour: minus and plus buttons (`lightning-button-icon`, icons `utility:dash` and `utility:add`, `size="xx-small"`, titles "Decrease" and "Increase", alternative text the same) change the value by `step`, **press and hold repeats** (after 400 ms every 80 ms, stop on release or leave), Shift multiplies the step by 10, the Up and Down arrow keys inside the box do the same as the buttons, typing is allowed (the blur-based clamp from G8 stays: no clamping while typing a value that is incomplete), values are clamped to min and max, the buttons are disabled at the limits. Plus on an empty Height starts from the current automatic height rounded to a whole mm. Min and max come from the same constants the model uses (5 to 400 for width and height, the sheet limits for position; do not duplicate the numbers: export them from `canvasModel.js`).
Stepping Width or Height with **Keep proportions** on updates the other one exactly as typing does today (reuse `sizeAfterChange`); stepping when keep proportions is off changes only that field.
Use only SLDS utility icons that exist in this org (`add`, `dash`, `arrowup`, `arrowdown` do). Every icon-only control has `title` and `alternative-text`.

## Tests first
Jest: the new component (click plus and minus, repeat on hold with fake timers, Shift step, arrow keys, min and max disabling, typing then blur, empty value with auto label, `whenChange` payload); the popover layout (Width and Height in the same row element, Keep proportions and Reset size in one row); stepping Width with keep proportions changes Height; stepping From left moves the pin; existing size popover tests updated for the new markup. Lint clean.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy. I (Claude) deploy (and read the deploy result), run Jest and lint, and check the popover in the browser. Do not commit; leave the changes in the working tree and write `docs/handover/tasks/F1-report.md`, then stop.
