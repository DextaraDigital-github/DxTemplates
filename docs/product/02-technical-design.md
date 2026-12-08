# DxTemplates: Technical Design

Audience: developers. State of the code: 2026-12-08. Feature numbers match the [Architecture](01-architecture.md) and the [Functional Design](03-functional-design.md).

## Conventions

* Namespace `DxCPQ`, API version 61.0. In package installs, field and component names carry the `DxCPQ__` prefix; stored section JSON also does.
* Product code: `force-app/main/default`. Canvas: `canvas/main/default`.
* Tests: Apex `*_Test` classes; Jest for components (`npx jest`); lint with `ESLINT_USE_FLAT_CONFIG=false`.
* Errors go to `TransactionLog__c`. In Apex use `LogHandler.error('Class.method', recordId, ex, context)`; `createLog` remains for existing callers. In components use `c/dxError` (F22).
* Browser testing notes: [playbook](../testing/browser-testing-playbook.md).

## F1 Template management and versions

| Part | Names |
|---|---|
| Components | `dxTemplateSetup`, `menuSetup`, `searchCategory`, `templateDesignerCMP`, `cloneDocumentCmp` |
| Canvas | `dxcTemplateHome`, `dxcTemplateNew`, `dxcTemplateClone`, `dxcTemplateProperties`, `dxcTemplateDetails`; `DxcCanvasController.getTemplates / getCurrentTemplates / createTemplate` |
| Apex | `SaveDocumentTemplate`: `createDocumentTemplate`, `getDocumentTemplates`, `saveDocumentTemplatedetails`, `cloneDocumentTemplate`, `activateTemplate`, `deleteTemplate`, `updateTemplateDetails`, `getRelatedToTypeOptions` |
| Data | `Document_Template__c`: `Related_To_Type__c` (restricted picklist: Opportunity, Account, Case, Lead, Quote, Knowledge__kav, Asset, Contract, Order), `Version_Number__c`, `Parent_Template__c` (text), `IsActive__c`, `Previously_Active__c` |

* The family id is `Parent_Template__c`, or the template's own id. "New Version" takes the highest version of the family plus one; "New Template" starts a family.
* `activateTemplate` deactivates the other versions of the family and sets `Previously_Active__c`, which locks editing.
* Deleting the first version moves the family to a remaining version.

## F2 Designers and page layout

| Part | Names |
|---|---|
| Classic | `templateDesignerCMP` (+ `templateDesignerCMPUtils`), section order by drag and drop, `SaveDocumentTemplatesection` (`getAllDocumentTemplateSections`, `saveDocumentTemplateSectionDetails`, `saveDocumentTemplateSectionSequences`, `CloneTemplateSection`, `deletetemplate`) |
| Canvas | `dxcCanvas` (model in `canvasModel.js`), `dxcCanvasPreview`, `dxcSectionEditor`, `dxcSectionEditorView`, `dxcSectionFilter`, `dxcIconButton`, `dxcNumberStepper` |
| Canvas Apex | `DxcCanvasController` (`getCanvas`, `createPreview`, `createPreviewForLanguage`, `getLivePreview`, `getLivePreviewForLanguage`, `renderPreview`), `DxcCanvasLayoutController` (`getItems`, `saveItem`, `deleteItem`, `saveBandPins`, `saveSectionVisibilityRule`, `clearSectionVisibilityRule`) |

Section record: `Type__c`, `Sequence__c`, `Section_Content__c` (what prints), `Section_Details__c` (editor state), `New_Page__c`, `Layout_Details__c`.

`Layout_Details__c.kind` is `text`, `pinned` or `space`. Pinned items attach to `first` page, `every` page or a `section`, with position and size in mm. A space block is 1 to 100 mm. These items are written by **Save layout**.

### Custom section CSS
Shared component `dxSectionCss` (classic and canvas) for Text, Clause and Table. `cssCheck.js` refuses broken CSS (missing `:` or `;`, unknown property, braces, `<>`, page-break rules) and warns about styles the PDF ignores. The result is stored as an inline style on a `<div>` around the section content.

## F3 Text section

* Component `templateContentDetails` (editor), merge field picker uses `MergeFieldsClass.getFields`, pictures use `FooterClass.getContentVersions`, picture resize uses `ScreenshotController`.
* Content stored as HTML in `Section_Content__c`. New Page wraps it with `page-break-before: always`.
* The canvas hosts the same component through `dxcSectionEditor`.

## F4 Clause section

* Same editor; clause chosen with a lookup (`SaveDocumentTemplatesection.ClauseBody`).
* `Document_Clause__c`: `Body__c`, `Category__c`, `Status__c` (Draft, In Review, Approved), `IsActive__c`, `Product__c`. The section has a `Document_Clause__c` lookup.

## F5 Header

* Component `templateHeader` (+ `templateHeaderType`). 1 to 3 columns. "Show header on": `all`, `first`, `notFirst`. Optional unique first-page header.
* JSON in `Section_Content__c`; styles from page properties (`headerJSONVal`) and `DxTemplates_VF_Style__mdt` records, with separate landscape variants.

## F6 Footer

* Component `templateFooter` (+ `templateFooterType`). 1 to 3 columns, "Display Page Number Sequence".
* Page numbers are CSS counters (`.pagenumber`, `.pagecount`) in `renderAsPdfLWC.page`.
* Footer cells need side padding of about 5px or more, otherwise the PDF engine lays them out wrongly; the defaults use 10px.

## F7 Table section

| Part | Names |
|---|---|
| Classic editor | `templateTableDetails` |
| New editor (canvas) | `dxcTableEditor`, `dxcTableImage`, `dxcTableMergeField`, `dxcTableFilterModal`, `DxcCanvasController.getTableChildRelationships` |
| Runtime | `MergeFieldsClass.expandDynamicTables / expandDynamicTable` |

`Section_Details__c.dxTableV1`:

| Key | Meaning |
|---|---|
| `repeat.enabled`, `relationship`, `templateRowId` (`rowN`) | Repeat one row for each child record of a child relationship |
| `repeat.sortField`, `sortDirection`, `limit` | Order and maximum rows (1 to 200, default 100) |
| `filters.columns`, `filters.rows` | Rules that hide columns (by the parent record) or filter child rows |

* `{{total:FieldApiName}}` in a summary row prints the formatted total of the printed rows.
* If the user cannot read the child object, the repeating row and its codes are removed.
* An invalid repeat setting leaves the section unchanged (debug warning only).
* Table text does not inherit the table font in the PDF; the font is set per cell.

## F8 Related Objects section

* Editor `templateRelatedObjects`; Apex `RelatedObjectsClass` (`getRelatedObjects`, `getFields`, `getGroupingValues`, `getSObjectListFiltering`, `createRuleCondition`, `getExistingConditions`, `handleTemplateRuleResetCondition`).
* Section content is JSON (object, fields, labels, styles, formats, serial numbers, grouping, subtotals, chart). Data filter rule in `RuleId__c`, visibility rule in `Section_Visibility_Rule__c`.
* Screen rendering: `displayRelatedObjectsData` with `DisplayRelatedObjects.getsectionData`. Automation rendering: `ROsectionAutomationController`. **Change both together.**
* On screen, if `getsectionData` returns nothing the document gets the line "This section could not be generated. Please contact your administrator." and a message is shown. From reading the code, a list that was never set up takes this path too, although automation skips it.

## F9 Charts

| Chart | Where configured | How drawn |
|---|---|---|
| Vertical, horizontal, stacked bar | Related Objects section; table editor | HTML/CSS (`PdfChartRenderer`, `ChartAutomationStyleResources__mdt`) |
| Pie, donut, gauge, line | Table editor (canvas) only | PNG drawn in Apex (`PdfChartImage`, `PdfChartGlyphs`, `PdfChartService`) |

* Settings UI `dxcChartModal`; table chart spec in `Section_Details__c.dxChartV1`.
* The HTML carries a marker element with a `data-dx-chart` attribute. `PdfChartService.drawCharts` draws at most 6 per round and 4 rounds, stores `dx-chart-n.png` as Attachments on the `Document__c` record, and removes them after rendering.
* Failure prints "Chart unavailable", no data prints "No data".
* Line chart: up to 4 lines and 12 points. Currency symbols: $, EUR, GBP, INR.
* Known limit: in a combined multi-record PDF over 100,000 characters, a chart split across two stored parts is not drawn.

## F10 Merge fields and placeholders

| Syntax | Meaning |
|---|---|
| `{!Object.Field}`, `{!Object.Parent.Field}` | Field of the record (object name is case-insensitive) |
| `##Section name##` | Embed the Table section of that name from the same template |
| `%%Name%%`, `%%Path.To.Value%%` | Value from the Apex class or Flow; blank if missing |
| `%%List.Field%%` inside a table row | One row per item of the list |
| `<<word>>` | Translated word |
| `{{total:Field}}` | Total in a repeating table |

* Runtime: `MergeFieldsClass.mergefieldsMethod` (one record), `mergefieldsMethodMultiple` (combined), `mergefieldsMethodMultiplePdf` (one each).
* Formatting by type and user locale: `MergeValueFormatter`.
* If a record's raw value matches a translation word, the translation is printed instead.
* Tokens are found by position, not by regular expressions, to avoid "Regex too complicated" on large documents.
* Queries use `WITH SECURITY_ENFORCED`. A failure in the merge is logged and the document continues.

## F11 Values from an Apex class or Flow

```apex
public with sharing class MyDocumentValues implements DxCPQ.DXHandlerInterface {
    public Map<String, Object> execute(Map<String, Object> input) {
        // input keys: templateId, recordId
        return new Map<String, Object>{ 'productName' => 'Pro plan' };
    }
}
```

* `DisplayPDFController.runTemplateProcess` runs the class (`ClassId__c`) and then the Flow (`FlowId__c`); the values are combined.
* Flow: autolaunched, active, no namespace; input variable `recordIdVal`; output text variable `genericData` holding a JSON object.
* Choices are listed by `SaveDocumentTemplate.getClassNames` (all implementors of the interface) and `getFlowNames`.
* A copy of the values is kept in `Document__c.Token_Data__c` when it fits.

## F12 Visibility rules and filters

* UI `conditioncmp` → `conditionRowcmp`, `conditionUtil`. Operators `== != < <= > >=`.
* `Rule__c.Rule_Expression__c` combines condition names with `&&`, `||` and brackets (`&&` binds tighter). Numbers compare as numbers.
* Evaluators: `dxShowSelectedTemplate/visibilityRules.js` and Apex `SectionVisibility`. **Change both together.**
* A missing expression, condition or unknown name means the section is shown.

## F13 Translations

* Classic: dialogs in `templateDesignerCMP`, `transalatorLWC`. Canvas: `dxcTranslations`, `DxcCanvasController.getCanvasTranslations / saveCanvasTranslations`.
* Apex `LanguageTranslatorClass`; multi-record runs `MultiRecordSections`.
* `Translator__c`: `DocumentTemplate__c`, `Language__c`, `FieldValue__c` (or `Name`) as key, `Translated_Value__c`.
* Language order (`MergeFieldsClass.translationLocales`): the record's language field if filled; otherwise `en_US`, overridden by the user's language.
* The record field is named per object in `Document_Translation__mdt`. The shipped record points at `Account.DxCPQ__Document_Language__c`, **a field the package does not contain**.
* Translation is a manual word list. No online translation service is called (the old Google buttons are commented out).

## F14 Watermark

* Classic dialog in `templateDesignerCMP`; canvas `dxcWatermark`. JSON in `Watermark_Data__c`; image uploaded with `DisplayPDFController.saveContentVersion`.
* Text: text, colour, size, rotation, opacity. Image: scaling, rotation, opacity. A "Primary" flag decides which prints; choice of all pages or all but the first.
* Image addresses are relative so they also work on a site domain.

## F15 Page settings

* Canvas `dxcPageSettings` (+ `pageSettingsUtils`); classic dialog in `templateDesignerCMP`. Shared `dxLineSpacing`.
* Stored in `PDF_Page_Properties__c`: `pageMargins`, `headerProperties.normalHeaders / firstPageHeaders`, `footerProperties`, the generated `headerJSONVal` and `footerJSONVal` styles, paper size and orientation.
* Paper: A3, A4, A5, B4, B5, Letter, Legal, Ledger. Units: px, mm, cm, in, %. `DisplayPDFController` converts units for the header height (`asPx`, % of A4 height; `cssUnits` turns `inch` into `in`). `resolvePageSetup` and `pageSizeCss` decide the final size.
* Line spacing keys: `pageMargins['line-spacing']`, `headerProperties.normalHeaders.lineSpacing`, `firstPageHeaders.lineSpacing`, `footerProperties.lineSpacing`. Header and footer get `line-height` in their CSS; the body is wrapped by `DisplayPDFController.withLineSpacing`. The classic designer keeps these keys on save but has no control for them.
* The old `line-height` and border opacity values are stored but never printed. See [page-settings-fields](../roadmap/page-settings-fields.md).

## F16 Generate PDF on a record

* `dxtemplateSelectorCmp` → `dxShowSelectedTemplate` → `displayRelatedObjectsData`. Only active templates of the record's object are offered.
* Component properties: `defaultTemplateName`, `defaultPageSize`, `defaultPageOrientation` ("Potrait" is spelled this way in the property help).
* Apex: `getTemplateSections` → `generateDocument` (creates `Document__c`) → `PdfChartService.drawCharts` → `generatePDFAttachment` → `savePDFtoQuote` (copies the previewed PDF to the record).

## F17 Automation

Two invocable actions with the same inputs:

| Action | Class | Returns |
|---|---|---|
| Generate PDF Document through Flow. | `documentAutomationController` | Nothing |
| Generate PDF Document (returns the result) | `DxGeneratePdfAction` | `isSuccess` ("Success") and `message` ("Message") |

Inputs:

| Input | Meaning |
|---|---|
| `recordId` | One id, or a comma-separated list |
| `templateId` | Template to use |
| `documentName` | Without `.pdf` |
| `docOrientation`, `docSize` | For example Portrait, A4 |
| `multiplePdf` | With a list: true = one PDF per record, false = one combined PDF |

* Only one request per call is processed. The newer action returns that as a failure message.
* `documentAutomationController.generate(request)` does the work for both actions, never throws and returns null or the reason. A blank template or record id is now logged and reported.
* The newer action also checks that the template exists. Success means the document was built and the PDF job queued, not that the PDF exists.
* One PDF per record: records that fail are skipped and logged, the rest are queued; the newer action then reports failure with "PDFs are being made for N of M records".
* `ROsectionAutomationController.sectionFailure` is set when a related list, a row or its header row cannot be built; no document is saved for it (a combined PDF is not made at all). A related list that was never set up is skipped. The global Apex methods queue nothing when no document was built.
* `sendEmailAutomation` attaches `DxPdfJobFinalizer`, which writes a log row when the job ends with an unhandled exception such as a governor limit.
* A call without a document name saves the file as `null.pdf` (open item F42).
* Single record or one-each: the PDF is attached to the record. Combined: saved as a new file (`ContentVersion`) and passed to the handler; it is not attached to a record.
* Global Apex: `generateDocument(Id templateId, List<String> recordIds, String name)`, which saves the PDF as a new file for the handler rather than attaching it to a record; `generateDocument(methodName, inputMap)` with keys `templateId`, `recordIds`, `documentNameAfterGeneration`, `orientation`, `pageSize`, `emailStructure`, `isSpecificToFox`; a `multipleRecords` variant; and a deprecated overload with an e-mail argument kept for existing customers. In the map form no parent record id is set in the code path read for this document, so verify where the PDF lands before documenting it to customers.
* Chaining: if `DXTemplates_HandlerClass__mdt` has a record labelled `HandlerClass`, the named `DXHandlerInterface` class is called after the PDF with `recordId`, `attachmentId`, `attachmentName`, `documentId`.

## F18 PDF rendering

* `renderAsPdfLWC.page` + `DisplayPDFController`. `PdfEngine.render` is used by the automation path only; see [engine switch](../architecture/pdf-engine-switch.md).
* `getContentAsPDF` cannot run after DML in the same transaction; this is why the page cannot write an error log while rendering (open item F18 in the test log).
* Static resource `DxRteTableCss` is a copy of `rte_tbl/rte_tbl1.css`; a Jest test fails if they differ.
* The same image address prints at the size of its first use in the document.

## F19 Import and export

* `TemplateMigration`: `listTemplates`, `exportData(templateIds)`, `importData(json)`. UI in `dxTemplateSetup` and canvas `dxcTemplateHome`. (`ImportExportData` is the older class; the dialog still uses its `getAllRelatedToTypeOptions`.)
* Links inside the file use source record ids. Families are matched by the External Id of the first version. Existing clauses (same External Id) are reused.
* Files over about 2.5 MB in total are left out with a note. Custom fields, record types and picklist values are not migrated.

## F20 Experience Cloud

* `dxtemplateSelectorCmp` has `lightningCommunity__Page/Default` targets with `recordId` and `objectApiName` properties.
* `TemplatePictureSharing` (trigger `DocumentTemplateActivation`) links picture files to the template with visibility All Users.
* [Test log](../testing/community-site-test-log.md).

## F21 Security and permissions

| Permission set | Objects | Notes |
|---|---|---|
| `Dx_Template_Access` | Full, including View All and Modify All | Tabs: DxTemplates, Document Clause, Transaction Log |
| `Dx_Template_User_Access` | Read templates, clauses, rules, translations; full `Document__c` | |
| `Dx_Template_Portal_Access` | Read only without View All; `Document__c` CRUD | For external licences |

`TemplateMigration`, `ImportExportData` and `ScreenshotController` have screen methods but are not in these permission sets' class lists (not tested with a non-admin). Object and field checks are centralised in `Safely` and `CanTheUser`.

## F22 Install, logging, housekeeping

### Logging

* `LogHandler` cuts values to the field length and never throws. `error()` puts the message in `LogData__c`, and type, line, stack and context in `LogMessage__c`. Pass record ids only, never field values.
* `c/dxError`: `logError(component, action, error, ids)` prints `[DxTemplates] component | action failed: message` with details in the browser console, writes a log row with a second call (the row of the failed call is rolled back) and returns the message for a toast.
* Not every component or Apex path uses these yet; canvas classes write no log rows. There is no platform event, so a row written before an uncaught throw is lost. Plan: [error handling audit](../roadmap/error-handling-audit.md).
* Automatic deletion of old log rows (90 days by default) is decided but not built.

### Install and jobs

* `PostInstallDataCreation` (first install only): schedules "Attachments Clearence" (`0 0 23 L * ?`, `AttachmentDeletionBatch`), loads sample templates, clauses and logo from the `TemplatesAndSectionData` static resource, e-mails the installer.
* `AttachmentDeletionBatch` deletes the attachments of the 500 oldest `Document__c` records. It has no age filter.
* Flows shipped: `Generate_PDF` (screen, active), `Generate_Document_from_Template` (autolaunched, draft), `DxTemplates_Old_Record_Delete` (active).
