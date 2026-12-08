# UI, stress and bulk test, round 2 (2026-12-08)

Org: `dxtemplates-canvas-30d`. Known findings F1 to F39 are in `full-test-2026-12-08.md` and are not repeated here.

## Browsers

| Browser | State |
|---|---|
| Edge | Used. Screenshots time out (window probably covered); the page answers slowly |
| Chrome | Connected but signed out (login page); not tested, no password entered |
| Firefox, Safari | Cannot be driven by the tool; not tested |

## Not tested: nothing was seen on screen

Every attempt to load the canvas in Edge ended in a frozen or never-idle page. A likely cause, not confirmed, is a "Leave site?" box left open in another tab of the same site, which blocks all tabs that share its process. So these are still untested:

- The header screen's empty-space fix (Header, Footer, Related list, Text editors, normal and full screen)
- The new Page settings window and Line spacing
- The Custom CSS window (including whether `colr: red;` shows an error)
- Space block, New Page ticks, Generate PDF screen
- Full screen, window sizes, zoom, any second browser

To unblock: in Edge, answer any "Leave site?" box and close the extra DX Canvas tabs, or sign in to the org in Chrome.

## Test data

All names start with `ZZ Load`: 100 templates `ZZ Load T001` to `T100`, `ZZ Load Big` (150 sections), `ZZ Load Big Table` (180 x 8), `ZZ Load Related`, `... One`, `... NoChart`, account `ZZ Load Account` (600 opportunities, 400 contacts), accounts `ZZ Load Acc 50/100/200/300`. PDFs named `ZZREG-load-*` are attached to those accounts.

## Stress results (Flow action, server side)

| Case | Result |
|---|---|
| 150 text sections in one template | Pass, all 150 print, 6 pages, 45 s including queueing |
| Table 180 rows x 8 columns | PDF made, 47 s |
| Table 400 rows x 8 columns saved by script | Refused: section content is limited to 131,072 characters |
| One related list, 50 / 100 / 200 / 300 opportunities | Pass, 31 to 58 s |

## Findings

| # | Severity | Finding |
|---|---|---|
| U1 | **High, introduced on this branch** | A related list with a chosen table font and many rows makes **no PDF** from Flow or automation: `System.LimitException: Regex too complicated`. Works at 300 rows, fails at 600 (one list or two, chart on or off). The same template with the font cleared prints 600 rows (105 s). Cause: `withDataFont` in `ROsectionAutomationController` (the F26 fix) runs a regex over the whole table. Steps: template `ZZ Load Related NoChart`, record `ZZ Load Account`. The canvas live preview with that record (`getLivePreview`) fails with the same error |
| U2 | Medium (read in code, not seen on screen) | Header, footer, Text and Clause editors say nothing when a save fails: the server returns null and there is no message (the table editors do show one). One way to get there: content over 131,072 characters |
| U3 | Low (read in code) | The canvas template list stops at 500 records, all versions counted, with no message (`DxcCanvasController.getTemplates`) |

## Canvas server calls under load (anonymous Apex)

| Call | Result |
|---|---|
| Template list, 132 templates | 26 ms |
| Open `ZZ Load Big` (150 sections) | 36 ms, 67 KB |
| Live preview, 150 sections | 147 ms |
| Live preview, 180 x 8 table | 50 ms |

These time the server only, not the drawing in the browser.
