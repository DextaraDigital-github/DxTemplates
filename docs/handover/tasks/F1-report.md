# F1 Report: Size and position popover steppers and one-line layout

## Summary of changes

1. **Exported size and sheet-position limits from `canvasModel.js`**
   - Exported `SIZE = { min: 5, max: 400 }` and `PIN_LIMIT`.
   - Added and exported `sheetPinBounds(sheetWidthMm, sheetHeightMm, pin)` and reused it in `movePinOnSheet` and `dxcCanvas.js` so size and position bounds are not duplicated.

2. **Created `c-dxc-number-stepper` (`canvas/main/default/lwc/dxcNumberStepper/`)**
   - Public `@api` properties: `label`, `value`, `min`, `max`, `step` (default `1`), `placeholder`, `disabled`, `whenChange`, `autoLabel`, `autoValue`.
   - Renders a text/decimal `<input>` with `lightning-button-icon` decrease (`utility:dash`, `size="xx-small"`, `title="Decrease"`, `alternative-text="Decrease"`) and increase (`utility:add`, `size="xx-small"`, `title="Increase"`, `alternative-text="Increase"`) buttons on the right.
   - Supports click stepping, press-and-hold repeat (400 ms delay, 80 ms interval, stopping on `mouseup`, `mouseleave`, or limit), `Shift` for 10x step, `ArrowUp`/`ArrowDown` keys, typing without clamping until `blur`, min/max clamping and button disabling at limits, `autoLabel` placeholder when empty, and stepping from `autoValue` (current automatic height rounded to whole mm) when empty.
   - Added unit tests in `canvas/main/default/lwc/dxcNumberStepper/__tests__/dxcNumberStepper.test.js`.

3. **Updated `c-dxc-canvas` Size and position popover (`dxcCanvas.html`, `dxcCanvas.css`, `dxcCanvas.js`)**
   - Row 1 (`.pin-pos-row`): `From left (mm)` and `From top (mm)` `c-dxc-number-stepper` controls.
   - Row 2 (`.pin-size-row`): `Width (mm)` and `Height (mm)` `c-dxc-number-stepper` controls on one line (`Height` hidden when the pin has no image; shows `"auto"` when empty and steps from `selectedPinAutoHeight`).
   - Row 3 (`.pin-ratio`): `Keep proportions` checkbox and `Reset size` button on one line.
   - Widened `.pin-popover` to `width: 340px` (`min-width: 300px`) and sized `.xy c-dxc-number-stepper` with `flex: 1 1 0; min-width: 0;`.
   - Wired `when-change` via arrow-function class fields (`handlePinStepX`, `handlePinStepY`, `handlePinStepWidth`, `handlePinStepHeight`) delegating to `applyPinNumber`, reusing `sizeAfterChange`, `updatePinned`, and `movePinOnSheet`.

4. **Updated and added `dxcCanvas` Jest tests (`canvas/main/default/lwc/dxcCanvas/__tests__/dxcCanvas.test.js`)**
   - Updated existing size/position popover tests for `c-dxc-number-stepper` markup.
   - Added integration test verifying Width/Height in `.pin-size-row`, Keep proportions/Reset size in `.pin-ratio`, stepping Width with Keep proportions updating Height, and stepping From left moving the pin.

## Verification status
- Not deployed, and Jest / ESLint were not executed per task instructions (`docs/handover/tasks/F1-size-popover-steppers.md`).
- Checked new/modified tests for `prefer-custom-event` (`new CustomEvent`) and `dxcNumberStepper` / `dxcCanvas` for LWC function-prop and SLDS icon constraints.
