# CSS table-bar charts

Charts are generated on the server as XHTML tables so that the configured data and printed PDF use the same aggregation and renderer. The markup uses CSS 2.1 table layout, fixed cell heights/widths, plain text labels and solid background colors; it does not depend on gradients, `calc()`, transforms, SVG, JavaScript or data-URI images.

## Stored chart spec

`Document_Template_Section__c.Section_Details__c` stores a versioned `dxChartV1` object alongside existing table/detail keys. `dxcTableEditor` and the Related Objects editor merge this object into the existing details JSON, leaving unknown sibling keys and unknown chart-spec options intact.

```json
{
  "dxChartV1": {
    "version": 1,
    "enabled": true,
    "source": "dynamicRows",
    "type": "stackedBar",
    "title": "Opportunity mix",
    "categoryField": "StageName",
    "showValueLabels": true,
    "showLegend": true,
    "pageBreak": false,
    "series": [
      { "field": "Amount", "label": "Amount", "color": "#007CBA" },
      { "field": "Probability", "label": "Probability", "color": "#F28E2B" }
    ]
  }
}
```

Supported `type` values are `verticalBar`, `horizontalBar` and `stackedBar`. A dynamic-table chart is configured in the table editor and shares that table's related-record query, row filtering, sorting and limit. Its category values are grouped in ascending order and each numeric series is summed over those same rows. Only readable direct child fields with numeric Salesforce types are accepted for series; an invalid category/series field omits the chart rather than affecting the table output.

Related Objects retains its legacy `displayChart`, `selGraphvalue`, `chartLabel`, `chartNewPage` and `chartBarColor` settings. When there is no enabled `dxChartV1`, the PDF path builds the existing single-series vertical bar as the default. The editor saves its selected chart type/title/value-label/legend/page-break options in `dxChartV1`; the existing Related Objects grouping and selected subtotal remain the data source.

## Verification

`PdfChartRenderer_Test` checks supported layouts, escaping, series colors, labels, legends, zero values and PDF-safe output. `PlaceholderMerge_Test.dynamicRowsUseTheVersionedChartSpecAndSharedTableRenderer` verifies that a dynamic table's chart receives its filtered child rows. The Related Objects renderer test checks legacy data/configuration with a versioned chart spec and ensures unsupported print CSS is absent.

Verified 2026-12-05 in `dxtemplates-canvas-30d`:

| Check | Result |
|---|---|
| `npx jest --runInBand` | **Passed:** 42 suites, 654 tests |
| `ESLINT_USE_FLAT_CONFIG=false npx eslint "canvas/**/lwc/**"` | **Passed** |
| Deployment of the changed table editor, Related Objects editor and Apex classes/tests | **Succeeded** (`0Afh9000001OUkLCAW`); final Related Objects editor refresh **Succeeded** (`0Afh9000001OV5JCAW`) |
| `PdfChartRenderer_Test` and `PlaceholderMerge_Test` | **Passed:** 26/26 (`707h9000008gyde`) |
| Real canvas PDF | **Passed:** 2,884 bytes. Text extraction found the chart title, `Prospecting` and `Closed Won`, series labels and values. The decoded PDF content had 115 fill operators and the configured `#123456` series color. |

The real-PDF fixture was named `ZZ Chart Test`; it was rendered through the canvas preview code path and its attachment was inspected locally. The cleanup script removed the throwaway template, section, preview Document, Attachment, Account and Opportunities. No org security settings or PDF engine settings were changed.
