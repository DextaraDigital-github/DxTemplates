# M8 Report: Merge Field Formatting

## Merge Paths Found in This Worktree
1. `MergeFieldsClass.mergefieldsMethod(selectedTemplateContents, recordId, replaceData)` — single-record merge (used by `DisplayPDFController.getTemplateSectionsForRecord`, `DisplayPDFController.getTemplateSections`, and `ProductSetupCtrl_Test`).
2. `MergeFieldsClass.mergefieldsMethodMultiple(selectedTemplateContents, recordIds)` — multi-record combined merge (used by `DisplayPDFController.getTemplateSectionsMulRecords`).
3. `MergeFieldsClass.mergefieldsMethodMultiplePdf(selectedTemplateContents, recordIds)` — multi-record per-PDF merge (used by `DisplayPDFController.getTemplateSectionsMulRecordsPDFs`).
4. `DisplayPDFController` headers, footers, and `appendBandPins` — render already-merged `Document_Content__c` JSON and escape pin `text` with `escapeHtml4()`; they do not perform `{!...}` token merging.
5. `DxcCanvasLayoutController.renderPreview` — not present in this worktree.

## Changes Made
- **Added `force-app/main/default/classes/MergeValueFormatter.cls`** (+ `.cls-meta.xml`):
  - `describePath(String objectApiName, String path)` walks dot-separated relationship names via `getRelationshipName()` and `getReferenceTo()` (first referenced type when polymorphic) with static describe caches.
  - `format(Schema.DescribeFieldResult field, Object rawValue, SObject currencyHolder)` formats `CURRENCY`, `DOUBLE`, `INTEGER`, `LONG`, `PERCENT`, `DATE`, `DATETIME`, `TIME`, `BOOLEAN`, `PICKLIST`, `MULTIPICKLIST`, and plain/rich text in the running user's locale and time zone, returning `''` for `null` or unknown fields and escaping `&`, `<`, `>` on plain-text values.
- **Updated `force-app/main/default/classes/MergeFieldsClass.cls`**:
  - Extracted shared private helpers (`collectMergeTokens`, `buildSoqlFields`, `replaceMergeTokens`, `resolveRawValue`, `getIgnoreCase`) used by all three merge methods (`mergefieldsMethod`, `mergefieldsMethodMultiple`, `mergefieldsMethodMultiplePdf`).
  - Normalized `{!object.field}` tokens case-insensitively and trimmed whitespace inside braces (`{! account.name }`).
  - Preserved raw-value `Translator__c` lookup (`nameTransValueMap`) before calling `MergeValueFormatter.format(...)`.
  - Unknown fields (where `describePath` returns `null`) are excluded from SOQL and left as literal text.
  - In multi-currency orgs, `CurrencyIsoCode` is automatically added to the SOQL field list when present on the target object.
- **Tests (written first, not executed here)**:
  - Added `force-app/main/default/classes/MergeValueFormatter_Test.cls` (+ `.cls-meta.xml`).
  - Added M8 integration tests to `force-app/main/default/classes/PlaceholderMerge_Test.cls`.

## Open Points / Next Steps for Verification
- Deploy `MergeValueFormatter`, `MergeFieldsClass`, `MergeValueFormatter_Test`, and `PlaceholderMerge_Test` to the dev org and run `MergeValueFormatter_Test`, `PlaceholderMerge_Test`, `MergeFieldsLanguage_Test`, `DisplayPDFController_Test`, and `ProductSetupCtrl_Test`.
- Note: `MergeValueFormatter_Test.formatsMultiPicklistJoiningLabelsWithCommaSpace` dynamically looks for a `MULTIPICKLIST` field on `Account` (falling back to null-field check if the org has no custom multipicklist on `Account`).
- Generate and visually inspect a real PDF with currency, number, percent, date, datetime, boolean, picklist, relationship path, and `&` text values.
