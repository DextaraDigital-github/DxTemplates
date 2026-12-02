# G14: RL-12 product fix, first page margin without a unique first page header

Owner decision (2026-12-02): fix it. See `docs/roadmap/review-later.md` RL-12.

## Problem (measured in the real PDF)
`DisplayPDFController` constructor, near `marginFirstHeightValue = firstPageHeight ;` (about line 540-560; the lines above it set `headerFirstRelative`/`headerFirstAbsolute` only `if (headerfirstsectionsCount != null)`), always uses the **first page header height** for the page 1 top margin. When "Unique First Page Header" is not ticked (`headerfirstsectionsCount == null`) page 1 prints the **normal** header cells in the **normal** height box (`headerRelative`/`headerAbsolute`, height = `normalHeaders.height`), so the text of page 1 starts under the header whenever the two heights differ. Example: normal 60 px, first 20 px: page 1 text starts at 48 px (20 px margin + 28 px body inset), inside the 60 px band; with both 60 px it starts at 88 px, below the band, and the canvas (which draws the band at the normal height and the text below it) matches the PDF.

## Fix
- `marginFirstHeightValue` = the **first page header height** only when the header has its own first page (`headerfirstsectionsCount != null`, i.e. unique first header); otherwise the **normal header height** (`height`, the value used for `headerRelative`; the plain height, not `+30`/`+35`, so page 1 starts exactly below its band as the canvas draws it). Keep the later pages (`marginHeightValue`) unchanged.
- Check the other places that set `marginFirstHeightValue` or `headerfirstsectionsCount` so the rule holds in all modes: `applyHeaderMode` (G5: `first` mode copies the normal height to the first page, `notFirst` sets the page margin top: both must stay exactly as they are), the landscape and portrait branches, and the `isNoHeader` case (no header at all: unchanged).
- No change to the Visualforce page.

## Tests first (Apex, `DisplayPDFController_Test`)
Normal 60 px / first 20 px: no unique first header gives `marginFirstHeightValue` = 60px; with unique first header gives 20px; the same for landscape; `displayOn` first and notFirst unchanged (notFirst: the page margin top; first: the normal height); equal heights unchanged; no header section unchanged. Existing tests of the class must stay green (read the ones that assert `marginFirstHeightValue` and adjust only if they encoded the old behaviour for differing heights, and say so in the report).

## How we work
You cannot run commands: write code and tests (tests first), do not deploy. I (Claude) deploy, run Apex, and check the real PDF (body start on page 1 against the canvas). Do not commit; leave changes in the working tree and write `docs/handover/tasks/G14-report.md`, then stop.
