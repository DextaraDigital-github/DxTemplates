# Table filters, dynamic data, nesting and charts — design study

**Scope:** research and design only. No product implementation or deployment is included. This study uses the current stored table format and existing generation paths; it does not change security behavior.

## PDF capability test

I made the temporary `ZZ Chart Test` template in `dxtemplates-canvas-30d`, generated its PDF using the existing `docs/experiments/canvas-poc/5_preview_any_template.apex` flow, downloaded the real attachment, and inspected its text and PDF operators with Node and `pdfjs-dist` (the same approach as `docs/experiments/inspect.mjs`). The template included a small inline SVG, an SVG data-URI image, a PNG data-URI image, and a table-based CSS bar chart. A second preview tested a committed 1×1 PNG ContentVersion through the Salesforce Files URL.

The org's `DXTemplates_PdfEngine.Default.Use_Direct_Engine__c` is **false**, so this test exercised the product's Visualforce `renderAs="pdf"` path via `PdfEngine.render`, not `Blob.toPdf`. The one-page PDF was 595×842 points. PDF.js found the text labels, the CSS bar rectangles and image operators:

| Probe | PDF evidence | Result |
|---|---|---|
| Inline SVG with `<rect>` and `<text>` | The SVG text node was extractable, but its rectangle did not appear among the PDF vector paths. | **SVG geometry did not render.** Text inside the markup is not proof the SVG shape rendered. |
| SVG and PNG `data:` URIs | Both produced 48×48 image XObjects rather than the supplied 160×80 SVG or 1×1 PNG. | **Broken-image placeholders**, not usable charts. |
| HTML/CSS table bars | Three colored rectangle paths with the expected heights and searchable labels appeared. | **Rendered.** Fixed dimensions, table cells and solid background colors worked. |
| Committed ContentVersion PNG | The PDF contained a 1×1 image XObject from `/sfc/servlet.shepherd/version/download/<versionId>`. | **Rendered.** The File URL works after the ContentVersion has committed. |

This agrees with the CSS 2.1 restrictions in `PdfEngine.cls`, `docs/design/table-stored-format.md` and `docs/experiments/pdf-spikes/README.md`. In particular, do not use `calc()`, gradients, transforms, flexbox, or data-URI images for printed charts. The checked-in `docs/experiments/pngChart.apex` can encode a 400×200 indexed PNG in Apex, but embeds it as a data URI; the probe above shows that embedding route is not usable in this org. A working File-backed chart must create/persist the PNG and render it in a later transaction. The PNG tested here was a known 1×1 image, not the output of that encoder.

The throwaway template, section, preview Documents, PDF Attachments and PNG ContentVersion created for these tests were deleted after inspection.

## A. Filters on table rows and columns

**What the owner wants.** Keep a row only when a condition on its record is true, and let a designer hide a column by a rule. Reuse the current section rule language and editor rather than inventing a second condition format.

**What exists today.** `RelatedObjectsClass.createRuleCondition` creates `Rule__c` and `Rule_Condition__c` records from the rule expression and condition values. A condition carries its field, comparison operator, value, type and evaluation object. `SectionVisibility.isVisible` evaluates named conditions with `&&`, `||`, parentheses and `==`, `!=`, `<`, `<=`, `>`, `>=`; numeric-looking operands compare numerically. A missing expression/condition shows the section. `canvas/main/default/lwc/dxcSectionFilter` wraps `c-conditioncmp` and saves a section's `Section_Visibility_Rule__c`; it is a useful editor pattern, not a row/column rule editor. `RelatedObjectsClass.getFieldsWrapper` supplies the supported field types for the existing rule UI.

The current evaluator receives one flat record map. `DisplayPDFController.getTemplateSectionsForRecord` uses it for the parent record and hides or includes whole sections. `RelatedObjects` already has a separate query-level record filter; neither path filters a row of a static Table section. The existing section fields `RuleId__c` and `Section_Visibility_Rule__c` already have other meanings and should not be repurposed.

**What is possible within the engine.** This is generation-time HTML selection, not CSS or JavaScript: load the relevant conditions once, select the fields used by the table and rules, convert each child record into the same flat map expected by `SectionVisibility`, and retain a row only when its rule passes. Evaluate column rules before writing the header/body cells. A column rule must have a consistent scope for the entire table; evaluate it against the parent record in the first release. Per-child-record column decisions would make different rows have different columns and need a separate explicit semantic.

**Recommended design.** Reuse the existing condition editor and evaluator, with a table-specific target and a context selector (row or parent). Store row/column rule references in a versioned table extension in `Section_Details__c`, keyed by stable row/column IDs. Do not overload section-visibility or Related Objects' `RuleId__c`. At generation, retrieve each referenced rule once; evaluate a row rule against the current child row and a column rule against the parent, then render the surviving structure. For tables with dynamic rows, calculate serial numbers, totals and chart data from the post-filter set. Keep row and column rules in the existing export/clone lifecycle so the references remain valid when a template is copied or migrated.

**Effort (Copilot-sized tasks).**
- **Small:** extract a rule-editor contract from `dxcSectionFilter`; add focused tests for the rule expression and supported operators in row/parent maps.
- **Medium:** persist table-scoped rule references, add row/column controls to `dxcTableEditor`, load referenced rules once, and filter generated rows/columns.
- **Large:** support condition groups spanning parent and child relationships, export/import cloning, old-editor preservation, and preview diagnostics for invalid or missing references.

**Risks.** The evaluator only knows the fields supplied in its flat map; relationship paths, nulls and field types need deliberate handling. Dynamic SOQL must select rule fields as well as display fields and must validate field names. Column rules need clear parent-only semantics. Existing `dxcTableEditor` serialization writes a fixed set of detail keys, so a new extension will be lost on save unless unknown keys are preserved. Avoid N+1 rule queries and preserve the current sharing/FLS behavior.

## B. Dynamic data in a table

**What the owner wants.** Repeat a designed row for each related child record, merge fields from that record into the row, and support totals/counts, sorting and a maximum row count.

**What exists today.** A Table section is currently authored HTML with a fixed set of rows and cells. `canvas/main/default/lwc/dxcTableEditor/tableModel.js` reads and writes that HTML and the legacy JSON described in `docs/design/table-stored-format.md`: `rownumber`, `colnumber`, `sectionInfo`, styles, header options and column order. The editor presently bounds a static table to 20 rows and 10 columns.

There is a narrower repeat-row precedent in `MergeFieldsClass.customLogic`: a Flow/Apex `replaceData` map can contain a list, and a body-row pattern with `%%List.Field%%` tokens is repeated for that list. This does **not** query child records automatically, use the standard `{!Object.Field}` record merge syntax for each child, or provide row filtering, sorting, limits or aggregates. In contrast, `DisplayRelatedObjects` and `ROsectionAutomationController` query child records using the configured child object, lookup field and `whereClause`; the Related Objects section owns its table layout, grouping, subtotal and grand-total output. It does not merge a user-designed Table row template.

**What is possible within the engine.** Apex can query the configured child relationship, materialize rows, merge scalar record fields into each copy of the row HTML, and return ordinary XHTML to the existing PDF renderer. This is a data expansion step before final merge/render; JavaScript is not involved. A safe initial contract can select one child relationship, direct fields and supported relationship display paths. Sorting and a positive row limit are straightforward once the data source and tie-break order are explicit. Sum/count can be computed over the filtered output rows; grouped aggregate queries are possible when their result matches the table's selected set.

**Recommended design.** Keep static-table fields and their meanings untouched. Add a versioned `dxTableV1` object to `Section_Details__c` for the data source (child object/relationship and lookup), row template, row field bindings, optional sort and limit, and aggregate definitions. Continue to write the familiar static HTML table and legacy keys; store one preview/template row in `Section_Content__c`, then expand it in memory at generation without changing the saved section. Preserve this extension when the new editor saves. Add the child query through a shared row-data provider so Related Objects and dynamic tables can share query/formatting logic without becoming the same section type. Bind the parent record Id, validate selected object/field/relationship names against describes, and keep the current sharing and field-security behavior.

Make ordering deterministic (configured sort plus Id tie-break), define whether limit applies before totals, and calculate totals after filters. Show the designer's limit and a clear no-records state. Keep the existing `%%List.Field%%` route for existing Flow/Apex data and treat it as a supplied-list source, not a child-query feature.

**How it differs from Related Objects.** A dynamic Table is a designed table whose row markup, cell styles and merge fields are controlled in `dxcTableEditor`. Related Objects is a section that owns its child query, generated columns and table output, with its own grouping/filter/subtotal/chart options. Reuse the child-data and formatting services, not the two editors' stored formats or rendering contracts.

**Effort (Copilot-sized tasks).**
- **Small:** add versioned config parsing/round-trip tests that prove existing static-table fixtures serialize identically and preserve unknown detail keys.
- **Medium:** implement one child relationship query, repeated row rendering and selected field merges; test zero/one/many rows and a child value containing XHTML-special characters.
- **Large:** add filter/sort/limit plus totals/counts, grouped SOQL aggregates and designer controls; test large results and keep generated markup within platform limits.

**Risks.** The old table editor writes only known JSON keys and can silently erase new metadata; classic edits need a preservation or read-only policy. Dynamic query configuration requires strict schema validation and bound parent IDs. Large row counts consume heap, CPU and PDF size. Totals must use the same post-filter dataset as the table. Null/relationship values and HTML escaping need explicit rules. A static section must continue to render exactly as it does now when `dxTableV1` is absent.

## C. Table inside a table

**What the owner wants.** Place a complete table inside a cell, including a table section embedded by name, and have it remain editable and print predictably.

**What exists today.** `MergeFieldsClass.embedTables` looks up Table sections in the same template by name and replaces `##Section name##` wherever it occurs in another section's HTML. It replaces a paragraph containing only the token with the embedded table itself, marks the embedded Table section so it is not also printed separately, ignores self-embedding, and makes at most five expansion passes. `replaceToken` also handles a token inside a paragraph, but that can produce invalid table-in-paragraph markup. The current table model retains cell `innerHtml`, so a cell can carry the token or raw nested-table markup; the stored format and current embedding path are not limited to plain cell text.

The renderer accepts ordinary nested HTML tables and CSS 2.1. The existing PDF study records nested-table output in a real document, with two of 120 nested rows not found by its text check (`docs/roadmap/product-vision-and-architecture.md`, §2.1); treat deep/long nested pagination as a measured risk, not a guarantee. Table headings do not repeat automatically on later pages (`docs/experiments/pdf-spikes/README.md`, spike 5).

**What is possible within the engine.** A nested HTML `<table>` inside a `<td>` is valid table-cell content and does not require flexbox, SVG or client rendering. A `##Section name##` placeholder inside a cell is expanded before merge fields, so fields in the embedded table can still be resolved for the parent record. The current path expands stored HTML, not a nested child's dynamic data provider; dynamic-in-dynamic nesting needs a defined expansion order and depth/cycle checks.

**Recommended design.** Keep the existing token format as the compatibility path. In the editor, add an “Insert table section” action that writes `##Name##` into the selected cell and previews the resolved cell as a nested table. Recommend that the token occupy its own paragraph/block so the resulting XHTML is well formed. Use the existing same-template name resolution; report missing, self and cyclic references before save/preview. For the first release, allow a static Table section inside a cell and preserve its own styling; do not imply that it becomes an independently repeated child query.

**Effort (Copilot-sized tasks).**
- **Small:** add merge tests for token-in-cell, standalone paragraph replacement, multiple references, self-reference and cycle/depth behavior.
- **Medium:** add the table-section picker and a nested-cell preview to `dxcTableEditor`, retaining token storage rather than duplicating embedded HTML.
- **Large:** support nested dynamic tables, per-level rule/data scopes, repeated headings and keep-together/page-break controls.

**Risks.** Deep tables can exceed page/heap limits and page breaks inside a cell can be surprising. Recursive embeds can expand repeatedly; keep the current depth bound and add explicit cycle diagnostics. Inserting a table inside a `<p>` can yield malformed XHTML. The embedded table's own section is suppressed as a standalone output, and its visual context is the cell width, not page width.

## D. Charts

**What the owner wants.** Offer useful charts based entirely on Salesforce data, with no JavaScript and no outside renderer/service, and make the designer preview match the printed PDF.

**What exists today.** There is already one chart in the Related Objects section, not in the static Table editor. `templateRelatedObjects` exposes a **Configure Chart** checkbox, one fill color (default `#007CBA`), a value-field picker populated from the subtotal fields, and **Chart in New Page** (default checked). Grouping is by one picklist category. The chart-label input is commented out; `chartLabel` defaults to “Chart” and can be restored from stored JSON. These settings are saved in the Related Objects JSON as `displayChart`, `selGraphvalue`, `chartLabel`, `chartNewPage` and `chartBarColor`.

At generation, `ROsectionAutomationController.getSectionDataAsHTML` queries the related rows, groups them by the chosen field, calculates the selected numeric subtotal per category and the grand total, then appends one **vertical bar per category**. Each bar shows a category, subtotal and percentage of the grand total; the selected numeric field is the chart's axis label. `ChartAutomationStyleResources__mdt` supplies style fragments. `displayRelatedObjectsData.handleChart` builds the interactive editor/record-page preview from the same category subtotals. This is one grouped vertical-bar chart with one numeric series and one fill color—not a general chart engine. The printed CSS also contains unsupported properties such as `calc()`, gradients, transforms, border-radius and vertical writing mode; replace those rather than treating the old styling as a CSS 2.1 guarantee.

**What the engine test means.** The current alias was configured for Visualforce, and `5_preview_any_template.apex` generated the test PDF through `DxcCanvasController.renderPreview` → `PdfEngine.render`. The Node PDF stream confirmed that simple table-based bars with fixed heights and solid fills render. The inline SVG probe's text appeared, but its `<rect>` did not; both SVG/PNG data-URI images became 48×48 placeholders. A committed Salesforce PNG File rendered at its real 1×1 source size. This corrects the unqualified “no SVG” / “no data-URI” wording in older roadmap notes: the practical tested answer here is **no inline SVG geometry and no data-URI image chart**. The org's `Blob.toPdf` setting was off, so direct mode was not changed or tested in this exercise.

**Apex PNG feasibility.** `docs/experiments/pngChart.apex` demonstrates generating indexed PNG bytes in Apex with a hand-built encoder; the roadmap describes the 400×200 proof and its roughly 2.8 seconds of CPU. The checked-in script then embeds those bytes as a data URI, which failed the real-PDF probe. A File-backed route is feasible: the probe inserted a ContentVersion and rendered it in a later preview transaction via the Salesforce download URL. The actual probe file was a 1×1 fixture, not the 400×200 chart encoder output. To ship that route, persist generated images as Salesforce Files and ensure render happens after commit; do not put generated chart data in a data URI. Labels should remain PDF text outside the bitmap. `docs/experiments/pdf-spikes/README.md`, spike 3, also proves an Apex post-processing prototype can replace a placeholder image with vector paths, but that prototype is not a production chart provider.

**Recommended design.** Keep the existing Related Objects options working as a legacy vertical-bar preset. Extract its data calculation into a shared chart-data model and add a versioned `chartSpec` (source, category, series, aggregate, sort/limit, title, labels, colors and page-break choice). For the first new output, use CSS 2.1 table cells with explicit widths/heights and solid colors—no data-URI images, gradients, transforms or `calc()`. Bind it to (1) filtered Related Objects rows, (2) a validated SOQL aggregate source, or (3) the already-expanded dynamic-table dataset; record which filter/limit scope the chart uses. Avoid running a second query when the table provider already has the rows. The designer should choose chart type/data/aggregate/series and style, show a live data summary, and preview using the real PDF generation path. The same Apex data model and HTML builder must supply both PDF output and the preview; do not maintain a second browser chart implementation as the print source.

| Chart type | First-release CSS/table recommendation | Future option |
|---|---|---|
| Bar / column | **Feasible; start here.** Explicit table cells and solid fills; the table-bar probe rendered. | Can also be rasterized or post-processed. |
| Stacked bar / column | **Feasible with a focused layout test.** Use adjacent fixed/percentage-width cells with one color per series. | File-backed PNG or PDF vector output. |
| Sparkline | **Feasible as a miniature column/bar series.** | A line sparkline needs vector post-processing or a File-backed image. |
| Line | **Not with the tested HTML/SVG path.** Inline SVG geometry was absent. | Revisit the Apex PDF-vector prototype or raster PNG through ContentVersion. |
| Pie / donut / gauge | **Not in the first CSS/table renderer.** CSS 2.1 has no tested arc/clip primitive here. | Apex PNG File or productionized PDF vector provider; prove each geometry before advertising it. |

This separates “possible without a third party” from “already supported”: an Apex PNG encoder and a PDF vector prototype make richer native output plausible, but only CSS bars and committed File images were demonstrated by this live test.

**Effort (Copilot-sized tasks).**
- **Small:** replace the existing chart's print CSS with explicit CSS 2.1 table bars; add PDF assertions for labels, count and solid bar fills while retaining legacy settings.
- **Medium:** extract a shared chart data model, preserve legacy Related Objects behavior, and bind a new chart block to Related Objects or dynamic-table output with table/series properties.
- **Large:** implement and measure a ContentVersion chart-image lifecycle or production PDF-vector provider, add line/pie/donut/gauge types, and make synchronous preview and asynchronous generation agree.

**Risks.** The current subtotal division can be undefined when the grand total is zero; negative values, nulls and very many categories need defined scales. PDF pagination can split a chart from its title/legend. Map iteration order can make category order unstable. A ContentVersion adds storage and a commit boundary; File URLs and permissions must remain accessible to the renderer. Inline text and CSS may render differently from LWC styling, so PDF—not a DOM-only preview—is the acceptance criterion. Do not promise SVG paths or arbitrary CSS until tested in both supported PDF routes.

## E. Suggested build order

**What the owner wants.** Deliver these capabilities without losing classic static tables, Related Objects charts, rule behavior, section embedding, or the real PDF preview.

**What exists today.** The static table editor and serializer are in `canvas/main/default/lwc/dxcTableEditor`; rule editing and generation are in `dxcSectionFilter`, `RelatedObjectsClass` and `SectionVisibility`; `##Section name##` is handled in `MergeFieldsClass`; the Related Objects chart is generated by `ROsectionAutomationController`; and the canvas already creates a real PDF preview through `DxcCanvasController`.

**What is possible within the engine.** The sequence can build on server-side row data and regular XHTML/CSS 2.1, with no outside service or JS chart renderer. Use the PDF preview to verify every generation feature; leave unsupported chart shapes for a separate, measured Apex-side implementation.

**Recommended order.**
1. Define and test versioned `Section_Details__c` extensions while proving byte-for-byte/semantic parity for current static table fixtures; ensure new serialization preserves unknown keys.
2. Implement one child relationship data provider, a repeated row template, scalar merges, deterministic sort/limit and post-filter totals.
3. Add row rules and parent-scoped column rules through the existing condition editor/evaluator.
4. Add a table-section picker for cell embedding; test existing `##Section name##` output and malformed/cyclic cases.
5. Replace the Related Objects chart's unsupported print CSS with table bars, then add a shared chart spec and table/dynamic-data bindings.
6. Only after those pass in real PDFs, spike a File-backed PNG or production PDF-vector provider for line/pie/donut/gauge.

**First three ready-to-paste Copilot briefs.**

**1. Dynamic table rows**
> Implement the first dynamic-row capability for `dxcTableEditor` without changing the classic table contract. Add a versioned `dxTableV1` extension in `Section_Details__c` for one configured child relationship and row-template field bindings. Preserve all existing legacy keys and unknown extension keys when parsing/serializing; if the extension is absent, existing static tables must serialize and render unchanged. At generation, query the configured child records for the current parent, expand the saved row template in memory, merge each child value as escaped text, and leave the stored section unchanged. Bind the parent Id and validate configured object/field/relationship names. Add focused tests for old fixtures, zero/one/many child rows, nulls and special characters. Do not add filters, charts, external services, security changes or deployment in this task.

**2. Table row and column rules**
> Add table-scoped row and column visibility rules using the current `Rule__c`/`Rule_Condition__c` expression format, `dxcSectionFilter`/`c-conditioncmp` UI pattern and `SectionVisibility` comparison semantics. Store new references in the versioned table extension; do not reuse `RuleId__c` or `Section_Visibility_Rule__c`. Evaluate row rules against the current dynamic child row and column rules against the parent record; make that scope explicit in the editor. Load rule records once per render, select all needed condition fields, and apply filters before totals and serial numbers. Preserve classic static tables and unknown JSON keys. Add tests for AND/OR and numeric comparisons, parent-only columns, empty results and old-format compatibility. Preserve existing sharing/FLS behavior; do not make security changes or deploy.

**3. CSS table-bar chart v1**
> Add the first reusable chart output using only CSS 2.1-compatible HTML table cells and solid colors. Retain the current Related Objects chart settings and output meaning, but remove unsupported `calc()`, gradients, transforms, border-radius and vertical-writing styles from printed output. Build the chart from one shared dataset that can later be supplied by Related Objects or a dynamic table; for this task support one category field and one numeric aggregate, deterministic category order, zero-total handling and a configurable title/color/page break. Keep labels as HTML text and do not use inline SVG, JavaScript or data-URI images. Verify the generated real PDF (including the existing `5_preview_any_template.apex` path) contains the expected categories, values and bar shapes, and add focused tests for calculations and legacy settings. Do not deploy or change security settings.

**Risks.** This order makes row expansion the shared foundation for filtering and table-bound charts. Extension-key preservation is a prerequisite, not follow-up cleanup. The rule editor must distinguish parent from row context, and the renderer must not issue SOQL per row. Complex chart types remain gated on a separate PDF-specific proof. Continue to use the current PDF engine settings and permissions; do not activate or switch engines as part of implementation.

## Six-line summary

1. The Related Objects section already has one grouped vertical-bar chart: one numeric subtotal, one color, category labels and an optional page break.
2. Live testing used the configured Visualforce renderer: CSS table bars and a committed Salesforce PNG rendered; inline SVG geometry and data-URI images did not.
3. Row filters can reuse `SectionVisibility` when evaluated against each child row; column rules should initially use parent-record scope.
4. Dynamic Table rows differ from Related Objects; the existing `%%List.Field%%` repeat pattern needs a child-query provider for related records.
5. Preserve the legacy table JSON/HTML and `##Section name##` embedding; version and round-trip any new `Section_Details__c` keys.
6. Build data expansion first, then filters, nested-cell editing and CSS-safe bars; gate richer charts on an Apex File/vector spike.
