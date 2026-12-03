# Canvas UI follow-ups (collected 2026-12-03, to delegate to Gemini after U4 is verified)

| # | Item | Source | Notes |
|---|---|---|---|
| F1 | **Size and position popover**: Width and Height always on one line (row 1: From left, From top; row 2: Width, Height; row 3: Keep proportions and Reset size); every number box gets **plus and minus steppers** (small up/down arrows or +/- icon buttons, step 1 mm, hold to repeat is optional; for Width and Height they keep the proportions rule when Keep proportions is on; keyboard arrow keys also step) | owner, with a screenshot of the popover (2026-12-03) | applies to the popover opened from the pin toolbar; the same stepper component can be reused wherever a mm value is edited later |
| F2 | In the table editor the "Table" and "B. CLR" controls overlap the "Headers" label in a narrow area | my test (ED6) | old component layout; only if it also shows on the owner's large screen |
| F3 | Delete and Save buttons at the bottom of the in-page editor are partly cut in a short window | my test (ED7) | give the editor host a bottom padding |
| F4 | Pin popovers other than size (image upload, text, pinned to), Edit and Hide icons, list view without the right panel: browser check only so far in Jest | my notes | I will check them in the browser and report |

Write each as a small task file under `docs/handover/tasks/` when it is time (F1 first).

## U6 (owner idea 2026-12-03): icons that reveal their name on hover
Owner: "when we hover on the icon we expand the width of the button and show the button name; more appealing and catchy." Decision: yes, with these rules.
- New shared component `dxcIconButton` (`@api icon`, `label`, `tooltip`, `variant`, `disabled`, `whenClick`): the icon button widens smoothly (about 150 ms) on hover and on keyboard focus to show its label; the long explanation stays in the native `title`.
- In the top bar and the left panel the expanded button floats over its neighbours (absolute, soft shadow, no layout shift).
- Dense toolbars (the on-page section toolbar, the pin toolbar): no widening; an immediate small label chip under the icon.
- Primary action "Preview PDF" keeps a permanent label.
- Accessibility: name always in `alternative-text`/aria, label shown on focus, no hover-only information, `prefers-reduced-motion` turns the animation off, touch keeps title.
- Not for the old editors' rich-text toolbars.
- Use only SLDS utility icons that exist in this org (see `docs/handover/tasks/U4-page-size-orientation.md` list); the "PDF parity" and "one place per function" rules apply.

## F5 (owner 2026-12-03, parked for later): outline filter indicator
The small eye-with-filter icon (`utility:visibility_rule_assigned`) at the right of a section in the left Outline (here "Project Introduction EDITED") has **no hover text**, so its meaning is unclear. Also decide whether it is the right icon. To do: add a hover title such as "This section has a visibility rule: it is printed only when the rule is true" (and `alternative-text`), consider a clearer icon or a small "Rule" label, and make it open the filter on click if that is not already so. Applies the rule "hover texts on all icons everywhere". Queue it with the polish pass (item 10) or sooner as a small task.
