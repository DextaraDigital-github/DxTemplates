# Canvas UI follow-ups (collected 2026-12-03, to delegate to Gemini after U4 is verified)

| # | Item | Source | Notes |
|---|---|---|---|
| F1 | **Size and position popover**: Width and Height always on one line (row 1: From left, From top; row 2: Width, Height; row 3: Keep proportions and Reset size); every number box gets **plus and minus steppers** (small up/down arrows or +/- icon buttons, step 1 mm, hold to repeat is optional; for Width and Height they keep the proportions rule when Keep proportions is on; keyboard arrow keys also step) | owner, with a screenshot of the popover (2026-12-03) | applies to the popover opened from the pin toolbar; the same stepper component can be reused wherever a mm value is edited later |
| F2 | In the table editor the "Table" and "B. CLR" controls overlap the "Headers" label in a narrow area | my test (ED6) | old component layout; only if it also shows on the owner's large screen |
| F3 | Delete and Save buttons at the bottom of the in-page editor are partly cut in a short window | my test (ED7) | give the editor host a bottom padding |
| F4 | Pin popovers other than size (image upload, text, pinned to), Edit and Hide icons, list view without the right panel: browser check only so far in Jest | my notes | I will check them in the browser and report |

Write each as a small task file under `docs/handover/tasks/` when it is time (F1 first).
