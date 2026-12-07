# Table editor UX follow-up (Round 26)

Verified 2026-12-07 in `dxtemplates-canvas-30d`.

## Changes

- Dynamic-row relationship, sort, chart category, and numeric series choices now use describe-backed pickers. Child relationships come from the template object's readable child relationships; child fields reuse `MergeFieldsClass.getFields`. Unknown previously saved relationship or field names remain visible as “Unknown … (saved)” choices and are not removed from `dxTableV1` or `dxChartV1`.
- Chart series use a multi-select and per-series native colour inputs. The editor can insert a child merge field into the repeated row and `{{total:Field}}` into a fixed summary row, preserving the existing total-token behavior. The versioned JSON shape is unchanged.
- Table filters now open in a large `LightningModal`; it uses function properties (`whenTargetChange`, `whenSave`, `whenClear`) rather than custom events. Existing row and parent-column filter definitions keep their `dxTableV1.filters` format.
- The section picker excludes the table being edited. The embedding-warning graph still includes it, so indirect cycles continue to be reported.

## Verification

| Check | Result |
|---|---|
| `npx jest` | Passed: 43 suites, 662 tests |
| `ESLINT_USE_FLAT_CONFIG=false npx eslint "canvas/**/lwc/**"` | Passed |
| `sf project deploy start -o dxtemplates-canvas-30d --ignore-conflicts -d canvas` | Succeeded: `0Afh9000001QMCPCA4` |
| Apex: `DxcCanvasController_Test`, `PlaceholderMerge_Test`, `PdfChartRenderer_Test` | Passed: 57/57 |

No throwaway records or org security settings were changed.
