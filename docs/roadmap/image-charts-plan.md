# Image charts (donut and pie first): plan and test results

Status on 2026-12-08: **steps 1 to 5 built and tested**. Owner approved all steps on 2026-12-07.

## Steps
1. **Chart settings window** (canvas): icons for Bar, Column, Stacked column, Donut, Pie; value, sliced by, sort, max groups, values, percentages, combine small groups, total in donut centre, legend and position, title, subtitle, footer, colours, medium or large; live sample preview. The classic designer must not erase new settings.
2. **Manual Generate PDF**: product drawing engine from the PoC (`DxcChartPoc*`), automatic label text colour, currencies; browser preview; save document, draw images (a few per call), build PDF, delete images; PDF still generates with "Chart unavailable" on failure, "No data" when empty; new settings print for bar charts; designer Preview PDF uses the same route.
3. **Flow and bulk**: a drawing job between saving the document and the PDF job; large batches; leftover image cleanup. Test 1, 20, 200 records.
4. **Access**: admin, restricted user, community user.
5. **Gauge, then line** (test line labels first).

Do not release between steps 2 and 3. The canvas designer is not packaged today.

## As built
| Step | Result |
|---|---|
| 1 Settings window | Seven types with icons and a sample preview |
| 2 Generate PDF and designer Preview PDF | Images saved between saving the document and rendering, then removed. A failing chart prints "Chart unavailable"; an empty one "No data" |
| 3 Flow and bulk | `sendEmailAutomation` draws, queues itself once, renders. 1, 20 and 200 records passed (200 as 8 calls of 25) |
| 4 Access | Standard User with `Dx_Template_User_Access` passed. `PdfChartService` added to both permission sets. Community user: tested with the community work |
| 5 Gauge and line | Gauge: total of one field against a target typed in the designer. Line: up to 4 lines and 12 points; point values only with one line |

Choices: medium and large only; temporary images are Attachments on the Document record; currency symbols $, EUR, GBP, INR; Related Objects sections keep bar charts only.

## Limits found
- One Flow call with Multiple PDFs spends about 3 queries per record on the template's dynamic tables, so this test template fails above about 30 records in a call. Present before charts.
- The Flow action ignores calls for more than one record at a time (a record-triggered flow updating many records). Present before charts.
- In multi-record single-PDF runs over 100,000 characters, a chart split across two stored parts is not drawn.
- The designer's on-screen preview of pie slices has no labels on the slices (the legend has the numbers).

## Pre-test results (2026-12-07, admin user, default Visualforce PDF engine)
| Test | Result |
|---|---|
| Hand-off through Generate PDF: marker element with a `data-dx-chart` attribute, in a text section and in a table cell | Survives. HTML comments are dropped |
| Image as File, Attachment on a record, Attachment on a Document record: manual and Flow (queueable) | All print |
| Column chart, manual and Flow | Same output. Each value prints twice (inside and below the bar), inside text is dark on blue, and the chart inherits the table's grid borders. Fix in step 2 |
| Eight labelled donut or pie images in one transaction, no debug log | 4.4 s CPU (about 0.55 s each); synchronous limit 10 s, so draw about 6 per call |

Still not tested: Blob.toPdf engine with charts, multi-currency orgs, line labels in other currencies.

Test data: template `ZZ Two Call Chart Test`, Account `ZZ Chart PoC Demo Account 20261207113902`.

## Colour palettes (2026-12-08, approved by the owner)
Chart settings has one "Colours" group for every chart type: DxTemplates (the earlier colours), Default, Brand, Gray, Colour safe, Custom. Default, Brand and Colour safe follow the owner's Salesforce screenshots; Gray is our own. A chart stores the colour codes themselves, so the drawing code did not change; existing charts open as DxTemplates or Custom with the same colours.

Tested: Brand chosen and saved in the real settings window; Brand donut, Default pie, Colour safe column, Gray gauge and a custom line colour printed correctly in an automated PDF; component tests 671 of 671. Manual generation was not repeated for palettes.
