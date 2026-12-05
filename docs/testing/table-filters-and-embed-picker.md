# Table filters and section picker

Verified 2026-12-05 in `dxtemplates-canvas-30d`.

## Stored rules and evaluation

The table editor's **Filters** popover reuses `c-conditioncmp` and the existing condition expression format. It saves each rule inside the table's versioned `dxTableV1.filters` object in `Section_Details__c`; the legacy section rule fields are unchanged. Existing and unknown `dxTableV1` keys are retained when the table is parsed and serialized.

```json
{
  "dxTableV1": {
    "version": 1,
    "filters": {
      "rows": {
        "row1": {
          "expression": "Condition1",
          "conditions": [{
            "conditionName": "Condition1",
            "selectedObject": "Opportunity",
            "selectedField": "StageName",
            "operator": "==",
            "value": "Closed Won",
            "dataType": "PICKLIST"
          }]
        }
      },
      "columns": {
        "Header 2": {
          "expression": "Condition1",
          "conditions": []
        }
      }
    }
  }
}
```

Row rules are offered for a configured repeated-row template and run once per child record. Matching rows are retained; rejected rows do not contribute to repeated serial numbers or totals. The configured query sort and limit still bound the candidate records. Column rules are keyed by stable header IDs and evaluated once against the parent record: a true visibility expression keeps that column, while false hides its header and body cells with CSS 2.1 `display: none`. Rules are evaluated by Apex using `SectionVisibility`; only direct, readable fields are supported. Invalid or unreadable rule fields are skipped with a warning.

## Table-section picker

The existing **Insert section table** picker lists Table sections supplied by the current template's canvas data and inserts the established `##Exact Section Name##` token at the cell caret. It does not duplicate embedded HTML or change Apex expansion behavior. The popover reports missing names, case-only mismatches and reachable cycles as non-blocking warnings. Matching remains exact and case-sensitive, and references remain template-local.

The matrix behavior that embeds a Table before section-visibility filtering is unchanged: a Table hidden by its own section visibility rule may still contribute content to a visible host. This was not changed because visibility ordering affects the broader embedding pipeline; see `docs/testing/section-in-section-matrix.md`.

## Verification

| Check | Result |
|---|---|
| `npx jest` | Passed: 42 suites, 654 tests |
| `ESLINT_USE_FLAT_CONFIG=false npx eslint "canvas/**/lwc/**"` | Passed |
| Deploy of `canvas`, the changed Apex classes and condition-editor LWCs | Succeeded: `0Afh9000001OTt7CAG` |
| `PlaceholderMerge_Test` Apex run | Passed: 22/22 (`707h9000008h2ab`), including child-row filtering and parent-scoped column hiding |
| Real PDF from disposable `ZZ Filter Test` fixture | Passed: one-page, 1,539-byte PDF. Extracted text contains `ZZ Filter Test Keep` and omits `ZZ Filter Test Skip` and the filtered Amount column. The table was embedded into a Context host. |

The fixture's Account, Opportunities, template, sections, preview document and Attachment were removed after inspection. PDF preview logged the existing caught language-configuration query error because this org lacks `DxCPQ__Document_Language__c` on Account; rendering still succeeded. No org security settings were changed.
