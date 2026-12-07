# Image charts (donut and pie first): plan and test results

Status on 2026-12-07: **owner approved all steps**; build in order, report after each. Still ask before enabling Digital Experiences or deleting test data.

## Steps
1. **Chart settings window** (canvas): icons for Bar, Column, Stacked column, Donut, Pie; value, sliced by, sort, max groups, values, percentages, combine small groups, total in donut centre, legend and position, title, subtitle, footer, colours, medium or large; live sample preview. The classic designer must not erase new settings.
2. **Manual Generate PDF**: product drawing engine from the PoC (`DxcChartPoc*`), automatic label text colour, currencies; browser preview; save document, draw images (a few per call), build PDF, delete images; PDF still generates with "Chart unavailable" on failure, "No data" when empty; new settings print for bar charts; designer Preview PDF uses the same route.
3. **Flow and bulk**: a drawing job between saving the document and the PDF job; large batches; leftover image cleanup. Test 1, 20, 200 records.
4. **Access**: admin, restricted user, community user.
5. **Gauge, then line** (test line labels first).

Do not release between steps 2 and 3. The canvas designer is not packaged today.

## To confirm with approval of step 1
Medium and large only; temporary images as Attachments on the Document record; currencies $, EUR, GBP, INR first; gauge stays in step 5.

## Pre-test results (2026-12-07, admin user, default Visualforce PDF engine)
| Test | Result |
|---|---|
| Hand-off through Generate PDF: marker element with a `data-dx-chart` attribute, in a text section and in a table cell | Survives. HTML comments are dropped |
| Image as File, Attachment on a record, Attachment on a Document record: manual and Flow (queueable) | All print |
| Column chart, manual and Flow | Same output. Each value prints twice (inside and below the bar), inside text is dark on blue, and the chart inherits the table's grid borders. Fix in step 2 |
| Eight labelled donut or pie images in one transaction, no debug log | 4.4 s CPU (about 0.55 s each); synchronous limit 10 s, so draw about 6 per call |

Not tested: restricted user, community user, 200 records, line labels, other currency symbols.

Seen in a hand-built test table: dynamic rows repeated the first row although `data-rowvalue="1"` was on the second. Recheck with a designer-built table.

Test data: template `ZZ Two Call Chart Test`, Account `ZZ Chart PoC Demo Account 20261207113902`.
