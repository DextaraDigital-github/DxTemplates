# DXTemplates: Classic-to-Canvas Builder Migration, Dependency, and Subscriber Upgrade Analysis

**Prepared:** 2026-12-21  
**Scope:** Analysis only (no code modified).  
**Baseline note:** `docs/roadmap/_work/changes-since-main.txt` diffs `force-app/` against commit `ef36bb7` (2025-09-09, `Dx_Templates` 0.21.0), not branch `main`. Which package and version existing customers actually have installed is **`UNVERIFIED`** (see Section 8).

---

## Executive Summary (One-Page Brief)

### Bottom Line
1. **No schema or bulk data migration is needed.** Both the classic builder (`force-app/`) and the canvas builder (`canvas/`) read and write the same custom objects (`DxCPQ__Document_Template__c`, `DxCPQ__Document_Template_Section__c`, `DxCPQ__Document_Clause__c`, `DxCPQ__Rule__c`, `DxCPQ__Rule_Condition__c`, `DxCPQ__Translator__c`), and the runtime PDF engine already packaged in `force-app/` (`DisplayPDFController`, `MergeFieldsClass`, `ROsectionAutomationController`, `renderAsPdfLWC.page`, `PdfEngine`) already understands every new Canvas construct (pinned items, spaces, header/footer pins, dynamic/filtered tables, charts, custom fonts, 8 page sizes, and per-template currency settings). Existing templates and previously generated PDFs/`DxCPQ__Document__c` records keep working untouched.
2. **Switching back and forth on the SAME template without guards is NOT safe today.** Classic templates open and round-trip cleanly in Canvas (with one edge case: rich-text/HTML inside `Translator__c.Translated_Value__c`). However, opening and saving a Canvas-edited template in Classic **silently destroys Canvas data**:
   - Saving a Canvas text block, space, or pinned item in Classic (`templateContentDetails`) overwrites `Layout_Details__c` with `null` and mangles positioned HTML.
   - Saving a Canvas table in Classic (`templateTableDetails`) overwrites `Section_Details__c` with legacy keys only, wiping `dxTableV1` (repeating child rows, row/column filters), `firstColumn`, `banded`, and `presetId`. Even Canvas's own `"Use the classic table editor"` fallback carries this hazard.
3. **Half of the new product is already in `force-app/`, while its Admin and Designer UIs are stranded in `canvas/`.** `force-app/` already packages `Dx_Runtime_Settings__c`, `Dx_Font__c`, `Dx_Language_Field__c`, `Currency_Settings__c`, `DxAdminController`, `DxFontController`, and `DxCurrencyController`—but the screens to edit org runtime settings (`dxcAdminSettings`), manage fonts (`dxcFontLibrary`), and configure template currency (`dxcTemplateDetails`) only live in `canvas/`. Shipping `force-app/` as-is gives upgraded subscribers backend features (including default-off email and default-disabled cleanup) with no UI to configure them.
4. **`canvas/` cannot be moved straight into `force-app/` and packaged without cleanup.** It currently contains duplicate tab files differing only by case (`DX_Canvas.tab-meta.xml` vs `Dx_Canvas.tab-meta.xml`), API version `65.0` metadata in a `61.0` project (`dxcTableEditor`, `dxcChartModal`), a duplicate font-list module (`dxcFontList` vs `dxFontList`), and Apex classes (`DxcCanvasController`, `DxcCanvasLayoutController`, `DxcCopySectionController`) that run in `WITH USER_MODE` and therefore need explicit permission set grants and `apexTestAccess` updates to pass 2GP package creation.

### Top Risks Ranked

| Rank | Risk | Severity | Why It Matters | Target Section |
|---|---|---|---|---|
| **1** | **Silent data loss when moving Canvas -> Classic -> Save** | **Critical** | Saving a Canvas table in `templateTableDetails` deletes `dxTableV1` (repeat rows + filters) and table design keys; saving a Canvas text/space/pin in `templateContentDetails` nulls `Layout_Details__c`. | §1.2, §6 |
| **2** | **Packaging & 2GP blockers (`canvas/` + `ImportExportData` + multi-package ambiguity)** | **Critical** | Four packages exist in `sfdx-project.json` (two managed packages have `ancestorVersion: NONE`). `canvas/` has duplicate case-variant tabs, API `65.0` metadata, missing permset entries, and `ImportExportData` no longer exposes its old import/export methods as `@AuraEnabled` (`2GP validation` **`UNVERIFIED`**). | §4.4, §5 |
| **3** | **Permission & FLS gaps for upgraded subscribers with custom permsets/profiles** | **High** | Subscribers using cloned permission sets or custom profiles get **no** read/edit access to new objects (`Dx_Font__c`, `Dx_Language_Field__c`), fields (`Layout_Details__c`, `Currency_Settings__c`), custom permission (`Dx_Templates_Admin`), or new Apex classes until an admin assigns them. | §4.2, §5.4 |
| **4** | **Silent behavioral shifts on upgrade (`Cleanup_After_Days__c`, `Email_Enabled__c`, `Save_As__c`)** | **High** | Because `PostInstallDataCreation` skips `isUpgrade()`, upgraded orgs get no `Dx_Runtime_Settings__c` row: monthly cleanup stops deleting old temporary PDFs completely (`null` = never delete), Email stays OFF, `Save_As__c` stays `Attachment` (while new installs get `File`), and `force-app/` has no UI to change these unless `dxcAdminSettings` ships too. | §4.3 |
| **5** | **Unpackaged UI gap (`Admin Settings`, `Font Library`, `Currency Settings` missing from Classic)** | **High** | `force-app/` enforces `DxAccess.requireAdmin()` on font uploads and reads `Dx_Runtime_Settings__c` / `Currency_Settings__c`, yet zero Classic LWC exposes them. | §2.2, §5.1 |
| **6** | **Security Review / LWS / Locker compatibility (`execCommand`, `eval`)** | **Medium** | `dxcTableEditor` uses deprecated `document.execCommand()` and `dxPageRefresh` uses `eval("$A.get('e.force:refreshView').fire();")`. AppExchange 2GP Security Review and legacy Locker Service orgs are **`UNVERIFIED`**. | §5.3 |
| **7** | **Rich-text `Translator__c` loss & minor Classic-to-Canvas parity gaps** | **Medium** | Saving an existing classic rich-text/HTML translation in Canvas `dxcTranslations` strips HTML tags; CSV import handles one language per upload; no Class/Flow picker inside the New Template modal. | §1.2, §2.1 |

---

## 1. Data Storage & Round-Trip Compatibility

Both builders store templates in the **exact same SObjects** (`DxCPQ__Document_Template__c`, `DxCPQ__Document_Template_Section__c`, `DxCPQ__Document_Clause__c`, `DxCPQ__Rule__c`, `DxCPQ__Rule_Condition__c`, `DxCPQ__Translator__c`, plus `ContentVersion`/`ContentDocumentLink` for images and fonts).

### 1.1 Field-by-Field Storage Comparison

| Area | Object & Field(s) | Classic Builder (`force-app/`) | Canvas Builder (`canvas/`) |
|---|---|---|---|
| **Body sections (Text / Clause)** | `Document_Template_Section__c` (`Name`, `Type__c`, `Sequence__c`, `New_Page__c`, `Section_Content__c`, `Document_Clause__c`, `Section_Visibility_Rule__c`) | `templateContentDetails` writes HTML directly into `Section_Content__c` via `SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails`. Never reads or sends `Layout_Details__c`. | Uses `dxcSectionEditorView` -> embeds `c-template-content-details` directly (same storage & editor). For canvas **Text blocks** and **Spaces**, `DxcCanvasLayoutController.saveItem` stores `Type__c = 'Context'`, rendered XHTML in `Section_Content__c`, and JSON in `Layout_Details__c`. |
| **Free-placed body items (Pins) & Spaces** | `Document_Template_Section__c.Layout_Details__c`, `Section_Content__c` | **Cannot author or recognize.** Displays them in the section list as ordinary `Context` sections (`templateDesignerCMP.js` L500–520). | `DxcCanvasLayoutController.saveItem` sets `Type__c = 'Context'`, `Layout_Details__c` JSON (`kind`: `'text' \| 'pinned' \| 'space'`, `attach`: `'first' \| 'every' \| 'section'`, `xMm`, `yMm`, `widthMm`, optional `heightMm`, `keepRatio`, `imageId`, `text`), and pre-bakes `<div style="position:...">` or `<div style="height:..mm">` into `Section_Content__c`. For `attach = 'section'`, copies target's `Section_Visibility_Rule__c` (`DxcCanvasLayoutController.cls` L151–154). |
| **Header & Footer cells & band pins** | `Document_Template_Section__c` (`Type__c = 'Header' \| 'Footer'`), `Section_Content__c` JSON | `templateHeader` & `templateFooter` write JSON `{sectionsCount, sectionsFirstCount, displayOn, displaypagesequence, sectionsContent}`. **Updated in `force-app/`** (`templateHeader.js` L394, L466–468; `templateFooter.js` L231, L297–299) to preserve `obj.pins` when saving. | `dxcSectionEditorView` hosts classic `c-template-header` / `c-template-footer`. Dragged band pins are written by `DxcCanvasLayoutController.saveBandPins` into the same Header/Footer `Section_Content__c` JSON under the `"pins"` array. |
| **Table sections & Dynamic Repeat / Filters** | `Document_Template_Section__c` (`Type__c = 'Table'`), `Section_Content__c` (HTML), `Section_Details__c` (JSON) | `templateTableDetails` stores `<table>...</table>` HTML in `Section_Content__c` and builds a flat `Section_Details__c` JSON with legacy keys only (`rownumber`, `colnumber`, `serialNumberColumn`, `headersIncluded`, `colWidthChanged`, `headerFont`, `bodyFont`, `headbackground`, `bodybackground`, `fontsize`, `fontfamily`, `borderstyle`, `bordercolor`, `newPage`, `columnOrder`, `sectionInfo`) (`templateTableDetails.js` L1147–1177). | `dxcTableEditor` (`tableModel.js` `serializeTable` L631–705) stores cell-formatted HTML (per-cell `fontFamily`, `fontSize`, `color`, `bold`, `italic`, `underline`, `strike`, `align`, `valign`, `fill`, `rowspan`/`colspan`, `{{total:field}}`, child `{!Obj.Field}` tokens) in `Section_Content__c`, adds `firstColumn`, `banded`, `presetId` to `Section_Details__c`, and preserves `dxTableV1` (`repeat` config + `filters.rows`/`filters.columns`) and `dxChartV1`. |
| **Related Objects & Charts** | `Document_Template_Section__c` (`Type__c = 'Related Objects'`), `Section_Content__c`, `Header_Content__c`, `Section_Details__c`, `RuleId__c`, `Section_Visibility_Rule__c` | `templateRelatedObjects` stores child object, columns, formatting, grouping, subtotals, chart config in `Section_Content__c` & `Section_Details__c` (`dxChartV1`), headings HTML in `Header_Content__c`, record filter in `RuleId__c`, visibility rule in `Section_Visibility_Rule__c`. | `dxcSectionEditorView.html` L30–33 embeds `c-template-related-objects` directly (with `hide-visibility-filter hide-action-buttons`). Record filter (`RuleId__c`) is still edited inside `templateRelatedObjects`; section visibility (`Section_Visibility_Rule__c`) is edited via `dxcSectionFilter` (`DxcCanvasLayoutController.saveSectionVisibilityRule`). |
| **Section sequence & page breaks** | `Document_Template_Section__c.Sequence__c`, `New_Page__c` | `SaveDocumentTemplatesection.saveDocumentTemplateSectionSequences` sets `Sequence__c` `0..N-1` (Header `-1`, Footer `N`). | Identical (`saveSequences` + `DxcCanvasLayoutController.renumberBodySections`). |
| **Watermark** | `Document_Template__c.Watermark_Data__c`, `ContentVersion` | `templateDesignerCMP` (and `dxTemplateSetup`) saves a 2-element JSON array (`Text` + `Image` with `isPrimary`, `contentVersionID`, `pageOption`, styling, `originalImageCVId`). `dxTemplateSetup` offers only 2 `pageOption` choices; `templateDesignerCMP` offers 3 (adds `Only First Page`). | `dxcWatermark` is cloned from `templateDesignerCMP`, writing the identical 2-element `Watermark_Data__c` JSON and calling `DisplayPDFController.saveContentVersion`. *(Note typo on `dxcWatermark.js` L68: `watermarkPageOptionsImage` sets `'Only First Page'`'s value to `'Only First Page - Text'`; `DisplayPDFController` strips at `' - '`, so PDF output still matches.)* |
| **Page Settings** | `Document_Template__c.PDF_Page_Properties__c` | `templateDesignerCMPUtils.js` writes `{pageMargins, headerProperties, footerProperties, pagePropCSS, headerJSONVal, footerJSONVal}`, preserves unknown top-level keys (such as `pageSetup`), and writes `line-spacing` via `c/dxLineSpacing` (`templateDesignerCMPUtils.js` L260–281). Classic UI exposes only 3 page sizes in JS (`A4, Letter, Legal`) and saves `'inch'` instead of `'in'`. `dxTemplateSetup.handleCreateSubmit` writes legacy default `this.pageSettings` (including `#000000` `first_header_*` backgrounds, `dxTemplateSetup.js` L71) at template creation. | `dxcPageSettings` / `pageSettingsUtils.js` is cloned from `templateDesignerCMPUtils.js`, adding 8 `pageSetup.size` choices (`A3, A4, A5, B4, B5, Letter, Legal, Ledger`), `pageSetup.orientation`, `in` units, `lineSpacing`, header `bgColor`/paddings, and numeric clamping. `DxcCanvasController.createTemplate` leaves `PDF_Page_Properties__c` `null` (falling back to `DefaultPageProperties.JSON_TEXT`). |
| **Translations** | `Translator__c` (`Name`, `FieldValue__c`, `Translated_Value__c`, `Language__c`, `DocumentTemplate__c`) | `templateDesignerCMP` / `LanguageTranslatorClass` writes `Name` independently of `FieldValue__c` and writes `Translated_Value__c` (Rich Text Area) raw, allowing HTML/images and CSV multi-language bulk upload (`transalatorLWC.js`). | `DxcCanvasController.saveCanvasTranslations` defaults blank `Name` to `fieldValue`, enforces unique `FieldValue__c` per language, HTML-escapes `Translated_Value__c` (`escapeHtml4()`), and on read `decodeTranslationText` strips `<[^>]+>` tags and unescapes HTML entities. `dxcTranslations` CSV upload applies to the currently selected language only. |
| **Fonts** | `Dx_Font__c` + `ContentVersion` + static resources `DxFont_*` + inline CSS `font-family` | All section editors load custom families via `c/dxFontList` (`DxFontController.listFonts`), which embeds `@font-face` at PDF time (`DxFontFaces.cls`). **No Font Library management UI exists in `force-app/`.** | `dxcTableEditor` imports duplicate `c/dxcFontList`. **Canvas includes `dxcFontLibrary`** (`DxFontController.saveFont` / `deleteFont` / `getFontUsage`), accessible from Canvas's font tools or standalone tab. |
| **Currency Settings** | `Document_Template__c.Currency_Settings__c` | `SaveDocumentTemplate.saveDocumentTemplatedetails` and `cloneDocumentTemplate` preserve `Currency_Settings__c`. **No Classic UI exists to view or configure it.** | `dxcTemplateDetails` edits `{field, fallback, style}` via `DxCurrencyController.saveSettings`; `dxcTableEditor` embeds `c-dx-currency-picker`. |
| **Active / Locked Versions** | `Document_Template__c` (`IsActive__c`, `Previously_Active__c`, `Parent_Template__c`, `Version_Number__c`, `External_ID__c`) | `SaveDocumentTemplate.activateTemplate` sets `IsActive__c = true` & `Previously_Active__c = true` (permanent edit lock). `templateDesignerCMP` locks UI controls, though classic `SaveDocumentTemplatesection` does not reject Apex writes on locked templates. Clone via `cloneDocumentCmp`. | `dxcCanvas` uses the same `SaveDocumentTemplate.activateTemplate` & `cloneDocumentTemplate`. Server-side Apex (`DxcCanvasLayoutController.ensureUnlocked`, `DxCurrencyController.saveSettings`, `DxcCopySectionController`) explicitly rejects edits when `IsActive__c || Previously_Active__c`. |

### 1.2 Round-Trip Compatibility Matrix (Can Users Switch Back & Forth?)

| Direction | Safe? | Exact Data Lost / Overwritten or Broken |
|---|---|---|
| **Classic -> Canvas (open & save)** | **Mostly safe** (with 2 caveats) | 1. **Rich-text / HTML `Translator__c` rows:** Opening & saving translations in `dxcTranslations` strips `<[^>]+>` tags from `Translated_Value__c` (`DxcCanvasController.decodeTranslationText` + `escapeHtml4`).<br>2. **Classic Table -> Canvas `dxcTableEditor`:** Round-trips CSS cleanly after the 2026-12-08 fix (`canvas-ui-test-log.md`); note Verdana classic tables switch to include a sans-serif fallback on save. |
| **Canvas -> Classic (open & view only)** | **Safe** | Classic shows Canvas Context/Text/Pin/Space items as `Context` sections, and preserves Header/Footer `pins` if untouched or edited in `templateHeader`/`templateFooter`. |
| **Canvas -> Classic (open & SAVE)** | **UNSAFE (Data Loss)** | 1. **Canvas Text, Space, and Body Pinned items (`templateContentDetails` -> `SaveDocumentTemplatesection`):** `templateContentDetails.js` omits `Layout_Details__c`, while `SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails` L85 writes `DocTempsec.Layout_Details__c = Recorddetails.Layout_Details__c` (`null`). Saving **erases `Layout_Details__c`** and passes positioned HTML through `lightning-input-rich-text`, converting pins/spaces into corrupted regular sections.<br>2. **Canvas Tables (`templateTableDetails`):** `templateTableDetails.handlesectionsave` L1147–1177 builds a fresh JSON without `dxTableV1`, `firstColumn`, `banded`, or `presetId`, **destroying repeat-row config, row/column filters, table presets**, per-cell vertical alignment, and cell-level typography/fills.<br>3. **Canvas itself has an internal trap:** `dxcSectionEditorView.html` L20–28 shows `"Use the classic table editor"`, which opens `c-template-table-details` inside Canvas and triggers the same table data loss if saved. |

---

## 2. Feature Parity Gaps

### 2.1 Features in Classic Missing in Canvas
- **Process (Apex Class / Flow) at New Template creation:** `dxTemplateSetup` lets users select `ClassId__c` or `FlowId__c` inside the New Template modal (`dxTemplateSetup.html` L144–170). `dxcTemplateNew` creates a draft with Name, Related To Type, and Description only; Class/Flow must be set afterward in **Template Details** (`dxcTemplateDetails`).
- **Auto-open Watermark wizard right after template creation:** `dxTemplateSetup.handleCreateSubmit` transitions immediately to step 2 (Watermark), whereas Canvas creates a clean template on the sheet without forcing a watermark wizard. *(Note: `dxTemplateSetup`'s post-create watermark modal currently passes `this.documenttemplaterecordid` which is `undefined` in `dxTemplateSetup.js` L559, so Canvas's separation is cleaner in practice.)*
- **Multi-language bulk translation CSV & rich-text translations:** Classic `transalatorLWC.js` / `templateDesignerCMP` can import a CSV with multiple languages at once and store raw HTML/merge tokens (`handlerowlevelmerge` row merge picker inside the translations table, `templateDesignerCMP.html` L1281–1286). Canvas `dxcTranslations` is plain-text-escaped and imports one selected language per CSV upload (`canvas-ui-test-log.md` Round 26).
- **In-browser HTML/Component preview (`dxShowSelectedTemplate`):** Classic's Preview renders the LWC DOM preview (`dxShowSelectedTemplate`) rather than the PDF, whereas Canvas's Preview (`dxcCanvasPreview`) calls the real PDF engine (`PdfEngine.render`) and embeds the generated PDF.
- **Classic Admin Menu Setup components (`menuSetup`, `menuSetupRow`):** Left-rail search/new-template list widget used by `dxTemplateSetup`; replaced by Canvas's `dxcTemplateDrawer` and `dxcTemplateHome`.

### 2.2 Features in Canvas Missing in Classic
- **Visual WYSIWYG page canvas & zoom/fit/fullscreen controls (`dxcCanvas`):** Shows live scaled paper sizes (8 sizes, Portrait/Landscape), header/footer strips, margins, watermark overlay, and **Live Data Preview** with a record picker (and hidden-section indicators).
- **Free-form layout items (`DxcCanvasLayoutController`):** Drag-and-drop **Text blocks**, vertical **Space** spacers (`1–100 mm`), and **Pinned items** (text and/or uploaded image attached to First page, Every page, a specific Section, or Header/Footer bands with X/Y/Width/Height steppers and aspect-ratio lock).
- **Modern Table Editor (`dxcTableEditor`):** Undo/Redo history, Excel tab-separated paste, cell merge/split, row/column drag-reordering & resize handles, hover insert handles, per-cell typography/fill/vertical align, 1-click table design presets (`presetId`, `firstColumn`, `banded`), `{{total:field}}` summary rows, **Repeat rows from related child records** (`dxTableV1.repeat`), **Row & Column visibility filters** (`dxTableV1.filters`), and embedded **Charts** (`dxcChartModal` supporting bar/column/stacked/donut/pie/line/gauge via `dxChartV1`).
- **Admin Settings UI (`dxcAdminSettings`):** The **only** UI in the entire repository for `Dx_Runtime_Settings__c` (`Email_Enabled__c`, `Preflight_Enabled__c`, `Save_As__c`, `Auto_Save__c`, `Cleanup_After_Days__c`, `Translations_Disabled__c`) and `Dx_Language_Field__c` object-to-language field mapping.
- **Font Library UI (`dxcFontLibrary`):** The **only** UI in the codebase for viewing included fonts, inspecting `.ttf` OS/2 embedding flags (`fontReader.js`), uploading custom TrueType fonts (`DxFontController.saveFont`), checking where fonts are used (`getFontUsage`), and deleting unused fonts.
- **Per-Template Currency Settings UI (`dxcTemplateDetails`):** The **only** UI for `Document_Template__c.Currency_Settings__c` (single-currency field path, fallback ISO code, display style `symbol`/`code`/`country`) + `c-dx-currency-picker` in `dxcTableEditor`.
- **Copy Section across templates / versions (`dxcCopySectionModal` / `DxcCopySectionController`):** Cross-template & cross-object section copying with dependency analysis (auto-included embedded tables, attached pins, clause references, image sharing, translation copying, HMAC-confirmed check).
- **On-canvas Section Toolbar, List View & Section Filter Modal (`dxcSectionFilter`):** Inline Move Up/Down, Hide in preview, Filter, Edit, Delete, and Content/List mode switch.
- **Export/Import UI improvements (`dxcTemplateHome` / `dxcTemplateTransfer`):** Search/filterable Templates Home modal showing version, draft/active status, last modified date/user, multi-select export, and translation CSV download.

---

## 3. Data Migration Impact (Templates & Generated PDFs)

### 3.1 Is a Data Migration Needed?
**No schema or batch data migration is required** to adopt the Canvas builder or upgrade to the `force-app/` changes:
1. Classic `Document_Template__c` and `Document_Template_Section__c` records have `Layout_Details__c = null` and `Currency_Settings__c = null`. Canvas `DxcCanvasController.getCanvas` and `canvasModel.buildModel` treat `Layout_Details__c == null` as ordinary flowing Classic sections (`Context`, `Table`, `Related Objects`, `Clause`) and use `DefaultPageProperties.JSON_TEXT` when `PDF_Page_Properties__c` is blank.
2. Runtime PDF generation (`DisplayPDFController`, `MergeFieldsClass`, `ROsectionAutomationController`, `documentAutomationController`, `renderAsPdfLWC.page`, `PdfEngine`) already lives in `force-app/` and supports **both** Classic templates and Canvas-authored fields (`Layout_Details__c` HTML already written to `Section_Content__c`, Header/Footer `pins`, `dxTableV1`, `dxChartV1`, `Currency_Settings__c`, `Dx_Font__c`, `pageSetup`).
3. **Optional / opportunistic data fixes (not blockers):**
   - **Pre-fix `Parent_Template__c` on old templates:** Per `docs/testing/import-export-test-log.md` (`V-D1`, `V-D2`), templates created or cloned before the `SaveDocumentTemplate` versioning fixes may have missing or wrong `Parent_Template__c` values, which causes version grouping/cloning under `Template Details` or `TemplateMigration` to misgroup versions until manually corrected or cloned as a new template.
   - **Pre-B8 Table `Sequence__c` values:** Per `docs/roadmap/cleanup-log.md` Batch 15, classic `templateTableDetails` previously overwrote `rowcount` with `rownumber` before saving. Any old Table saved before that fix may have a `Sequence__c` equal to its row count; dragging/reordering sections once in either builder rewrites `Sequence__c`.
   - **Pre-2026-12 Classic Verdana Tables:** Print in a serif font until opened and saved once in Canvas `dxcTableEditor` (`docs/testing/canvas-ui-test-log.md` footer note).

### 3.2 Impact on Already-Generated PDFs and `DxCPQ__Document__c` Records
- **Finalized PDFs on business records (`Attachment` and `ContentVersion`/`ContentDocumentLink`):** Completely unaffected. They are static binary PDF files already committed to Salesforce.
- **Temporary `DxCPQ__Document__c` records & temporary Attachments:**
  - Historical `Document__c` records keep their `Document_Body__c` and `Document_Content__c` HTML untouched.
  - Note the **cleanup job behavioral reversal** (see Section 4.3): `AttachmentDeletionBatch` no longer deletes 30-day-old temporary `Attachment` records on `Document__c` unless an admin sets `Dx_Runtime_Settings__c.Cleanup_After_Days__c >= 1`. Existing temporary `Attachment` records on `Document__c` will stop aging out after the upgrade until configured.
  - Neither `Document__c` creation nor `AttachmentDeletionBatch` touches `Files` (`ContentVersion`) or `Attachment` records saved on customer business records.

---

## 4. Upgrade Impact of `changes-since-main.txt` on Existing Subscribers

Baseline in `docs/roadmap/_work/changes-since-main.txt`: commit `ef36bb7` (`Dx_Templates` 0.21.0, 2025-09-09) vs current `force-app/` (`Dx_Templates` 0.23.0.NEXT, 302 commits).

### 4.1 New Metadata Added to `force-app/`

| Category | API Names (`DxCPQ__` namespace in package) | Notes |
|---|---|---|
| **Custom Objects** | `Dx_Font__c` (12 custom fields), `Dx_Language_Field__c` (`Object_API_Name__c`, `Field_API_Name__c`) | `Dx_Font__c` stores uploaded/included font metadata; `Dx_Language_Field__c` maps SObject -> language field API name. |
| **Custom Setting (Hierarchy)** | `Dx_Runtime_Settings__c` (`Auto_Save__c`, `Cleanup_After_Days__c`, `Email_Enabled__c`, `Preflight_Enabled__c`, `Save_As__c`, `Translations_Disabled__c`) | Org/profile/user hierarchy settings; **no row is inserted on package upgrade**. |
| **Custom Metadata Type** | `DXTemplates_PdfEngine__mdt` (`Use_Direct_Engine__c`, `SubscriberControlled`) + record `DXTemplates_PdfEngine.Default` (`false`) | `false` on install/upgrade (keeps Visualforce `getContentAsPDF` default). |
| **New Fields on Existing Objects** | `Document_Template_Section__c.Layout_Details__c` (LongTextArea 32768), `Document_Template__c.Currency_Settings__c` (LongTextArea 4000) | Nullable; ignored safely when blank. |
| **Custom Permission** | `Dx_Templates_Admin` | Assigned in `Dx_Template_Access` only; gates `DxAdminController` and font upload/delete (`DxAccess.requireAdmin()`). |
| **Permission Sets** | **New:** `Dx_Template_Designer`, `Dx_Template_Portal_Access`<br>**Modified:** `Dx_Template_Access`, `Dx_Template_User_Access` | See §4.2 for subscriber assignment impact. |
| **Trigger** | `DocumentTemplateActivation.trigger` (`after insert, after update` on `Document_Template__c`) | Calls `TemplatePictureSharing.onActivation`. |
| **Static Resources** | 32 `DxFont_*` `.ttf` resources (Lato, Merriweather, Montserrat, OpenSans, PlayfairDisplay, Roboto, RobotoMono, SourceSerif — 4 faces each), `DxCurrencyFonts`, `DxRteTableCss` | Increases package footprint (`UNVERIFIED` total MB). |
| **Apex Classes (New)** | `DxAccess`, `DxAdminController`, `DxCurrencyController`, `DxCurrencyFormat`, `DxEmailController`, `DxFontController`, `DxFontFaces`, `DxFontUsage`, `DxGeneratePdfAction`, `DxIncludedFonts`, `DxLanguageFields`, `DxMergeCollector`, `DxPdfJobFinalizer`, `DxPictureSharingController`, `DxPreflight`, `DxRuntimeController`, `DefaultPageProperties`, `MergeValueFormatter`, `MultiRecordSections`, `PdfChartGlyphs`, `PdfChartImage`, `PdfChartRenderer`, `PdfChartService`, `PdfEngine`, `PdfEngineProbe`, `SectionVisibility`, `TemplateMigration`, `TemplatePictureSharing`, `TypeLookup` (+ test/helper classes) | Invocable `DxGeneratePdfAction` and `PdfEngine` run headless PDF flows. |
| **LWC Bundles (New)** | `dxApexCache`, `dxClipboard`, `dxCurrencyPicker`, `dxEmailCompose`, `dxError`, `dxFontList`, `dxLineSpacing`, `dxPageRefresh`, `dxPdfFonts`, `dxPictureSharing`, `dxPictureSharingModal`, `dxPreflightSummary`, `dxPreflightUtils`, `dxSectionCss`, plus `__tests__` | Helper/runtime LWCs; admin/font/currency config LWCs are in `canvas/` (NOT in `force-app/` yet). |

### 4.2 Permission Sets & Custom Permset/Profile Impact
1. **Subscribers using packaged Permission Sets directly** (`Dx_Template_Access` "DxTemplates Admin" and `Dx_Template_User_Access` "DxTemplates Publisher") receive updated FLS, object CRUD, and Apex class access automatically upon upgrade.
2. **Subscribers using cloned permission sets or custom profiles receive ZERO access** to new objects (`Dx_Font__c`, `Dx_Language_Field__c`), new fields (`Layout_Details__c`, `Currency_Settings__c`), new Apex classes (`DxPreflight`, `DxRuntimeController`, `DxEmailController`, `DxCurrencyController`, `DxFontController`, `DxAdminController`, `TemplateMigration`, `DxGeneratePdfAction`, `DxPdfJobFinalizer`, `PdfChartService`), and `Dx_Templates_Admin` until an administrator manually grants them.
   - **Critical runtime consequence for cloned permsets:** Because `dxtemplateSelectorCmp.js` calls `DxRuntimeController.getRuntimeInfo`, `DxRuntimeController.saveDocument`, and `DxPreflight.check`, any end user whose cloned permset/profile lacks Apex access to `DxRuntimeController` or `DxPreflight` will **fail to open the runtime Generate PDF panel** immediately after upgrade!
3. **Packaged Permset Differences to Document for Admins:**
   - `Dx_Template_Access` ("DxTemplates Admin"): Full CRUD/ModifyAll on `Dx_Font__c` & `Dx_Language_Field__c`, custom permission `Dx_Templates_Admin`, access to all classes.
   - `Dx_Template_Designer` ("DxTemplates Designer", new): Template/section/rule/clause/translation CRUD without `Dx_Templates_Admin` or `Dx_Language_Field__c`; Read-only on `Dx_Font__c`.
   - `Dx_Template_User_Access` ("DxTemplates Publisher"): Adds `DxPreflight`, `DxRuntimeController`, `DxEmailController`, `DxGeneratePdfAction`, `DxPdfJobFinalizer`, `PdfChartService`, plus read FLS for `Layout_Details__c` & `Currency_Settings__c`. Does **not** grant `DxFontController` (PDF rendering reads fonts via `DxFontFaces`'s sharing-bypassed catalog reader or static resources — `DxFontController` is design-time only).
   - `Dx_Template_Portal_Access` ("DxTemplates Portal Publisher", new): For Experience Cloud / portal users. Grants `DxPreflight`, `DxRuntimeController`, `DxGeneratePdfAction`, `DxPdfJobFinalizer`, `PdfChartService`, read FLS on `Layout_Details__c`, and `Document__c` CRUD. **Omits** `DxEmailController` (internal only), `DxFontController`, and `Document_Template__c.Currency_Settings__c` FLS (acceptable because `DxCurrencyFormat.loadSettingsJson` queries `Currency_Settings__c` without FLS enforcement, `DxCurrencyFormat.cls` L243–269).

### 4.3 Behavioral Changes on Existing Subscribers
1. **`AttachmentDeletionBatch` stops deleting old temporary PDFs by default (`AttachmentDeletionBatch.cls` L12–61):**
   - **Before:** Scheduled monthly job deleted `Attachment` records on `Document__c` older than 30 days (`PostInstallDataCreation.cls` L23 comment).
   - **After:** Reads `Dx_Runtime_Settings__c.getOrgDefaults().Cleanup_After_Days__c`. When empty or `< 1` (the default on upgrade since no row is inserted), `start()` queries `WHERE Id = NULL` and **deletes nothing**. Unless an admin configures `Cleanup_After_Days__c` (Setup -> Custom Settings, or via `dxcAdminSettings` once packaged), temporary PDF attachments on `Document__c` accumulate indefinitely.
2. **Emailing from the document panel is OFF on upgrade (`DxEmailController.cls` L73–82):**
   - New installs (`!context.isUpgrade()`) insert `Dx_Runtime_Settings__c` with `Email_Enabled__c = true`, `Save_As__c = 'File'`, `Auto_Save__c = true`, `Preflight_Enabled__c = true` (`PostInstallDataCreation.cls` L27).
   - Upgraded orgs get no `Dx_Runtime_Settings__c` row, so `DxEmailController.isAllowed()` returns `false` (disabled) until an admin explicitly turns it on (`DxEmailController.cls` L80 comment). Note: portal/guest users (`UserInfo.getUserType() != 'Standard'`) are always blocked from emailing.
3. **`Save_As__c` defaults to `Attachment` on upgrade vs `File` on new install (`DxRuntimeController.cls` L53–61):**
   - Preserves backward compatibility with existing subscriber workflows (e.g., Flows/triggers watching `Attachment` on Quote/Opportunity), while portal users fall back to `File` (`ContentVersion`) if inserting an `Attachment` on the parent record is refused due to missing edit access (`saveAsAttachmentOrFile`, L149–167).
4. **Font Upload / Deletion gated to Admins (`DxAccess.cls`, `DxFontController.cls`):**
   - `DxFontController.saveFont` and `deleteFont` call `DxAccess.requireAdmin()`, requiring custom permission `Dx_Templates_Admin` (only in `Dx_Template_Access`). Designers (`Dx_Template_Designer`) can view/select fonts but cannot upload or remove `.ttf` files (and again, `dxcFontLibrary` is not yet in `force-app/`).
5. **Pre-flight Check is ON by default (`DxPreflight.cls` L43–48):**
   - Even with no `Dx_Runtime_Settings__c` row, `DxPreflight.isEnabled()` returns `true` (`settings == null || settings.Id == null || settings.Preflight_Enabled__c == true`). End users see non-blocking warnings for blank merge fields, hidden sections, empty related lists, missing translations, missing/unshared images, currency warnings, and missing custom fonts before generating.
6. **Automatic Picture Sharing on Activation (`DocumentTemplateActivation.trigger` + `TemplatePictureSharing.cls`):**
   - Activating a template scans `Watermark_Data__c`, `PDF_Page_Properties__c`, `Section_Content__c`, `Section_Details__c`, `Header_Content__c`, `Layout_Details__c`, `Document_Clause__r.Body__c`, and `Translator__c.Translated_Value__c` for `068...` (`ContentVersion`) IDs and automatically inserts/updates `ContentDocumentLink` records (`ShareType = 'V'`, `Visibility = 'AllUsers'`) to the template record so portal and other users can see images — unless the designer already confirmed via `dxPictureSharingModal` (`TemplatePictureSharing.reviewed`). Best-effort (`catch`), never blocks activation.
7. **`generateDocument` & Headless Automation Fixes:**
   - **PDF Engine switch (`PdfEngine.cls`, `DXTemplates_PdfEngine__mdt.Default`):** Ships with `Use_Direct_Engine__c = false` (`SubscriberControlled`), so Visualforce `renderAsPdfLWC` remains the default. When enabled, headless `sendEmailAutomation` uses `Blob.toPdf(html)` with automatic Visualforce fallback + `TransactionLog__c` logging. (Does **not** affect the interactive record-page `dxtemplateSelectorCmp` -> `DisplayPDFController.savePDFtoQuote` path.)
   - **Multi-chunk `Document__c` & `Sequence__c = -1` (`DisplayPDFController.generateDocument` L948–1018; `documentAutomationController.cls`):** Properly sets `Sequence__c = -1` on the header parent `Document__c` and `External_Id__c = documentId` on 100k-char body chunks, fixes multi-record translations & visibility rules, handles B5 explicit dimensions (`176mm 250mm`), fits oversized tables (`fitTablesToPageWidth`), disambiguates repeated internal images (`?dxi=N`), and logs missing Apex handler classes/inactive Flows cleanly instead of aborting (`DisplayPDFController.runTemplateProcess`).
8. **Removed `@AuraEnabled` Methods:**
   - **Verified in `ImportExportData.cls` (L1–259) & `docs/testing/import-export-test-log.md`:** Old template import/export methods (`createImportedTemplates`, `createImportedTemplateSections`, `createImportedClauses`, `createImportedRules`, `createImportedRuleConditions`, `createImportedWatermark`, `getAllDocumentTemplatesData`, `getWatermarkContent`, `allDocTemps`, `templateExternalList`, `templateData`) are not `@AuraEnabled` in `ImportExportData.cls`; only `getAllRelatedToTypeOptions()` retains `@AuraEnabled`, as noted in `docs/testing/import-export-test-log.md` (*"the old create methods of `ImportExportData` are no longer AuraEnabled"*). All template import/export moved to `TemplateMigration` (`listTemplates`, `exportData`, `importData`). *(Exactly which non-create methods in `ImportExportData` originally carried `@AuraEnabled` at `ef36bb7` is **`UNVERIFIED`** without git diff access.)*
   - **Other classes:** Checked `DisplayPDFController`, `RelatedObjectsClass`, `SaveDocumentTemplate`, `SaveDocumentTemplatesection`, `LanguageTranslatorClass`, `PdfDisplay`, and `ScreenshotController`. Whether any other untouched/uninspected Apex class (such as `ProductSetupCtrl`, `DisplayRelatedObjects`, `DisplayRelatedController`, `FooterClass`, `MultiSelectLookupController`, `sendEmailAutomation`) removed an `@AuraEnabled` method since `ef36bb7` is **`UNVERIFIED`** because full Apex git diffs for unchanged/other classes could not be executed without terminal access.

### 4.4 2GP Managed Package Upgrade Blockers

| Check / Item | Status in Codebase | 2GP Managed Package Risk & Verification |
|---|---|---|
| **Which package has subscribers & ancestry (`sfdx-project.json`)** | `force-app/` maps to **four** packages:<br>• `Dx_Templates` (`0.23.0.NEXT`, `ancestorVersion: HIGHEST`, `postInstallScript: PostInstallDataCreation`, `apexTestAccess: Dx_Template_Access`)<br>• `DxTemplates_ManagedPackage` (`0.4.2.NEXT`, `ancestorVersion: NONE`)<br>• `DxTemplates_Managed_v3` (`0.7.0.NEXT`, `ancestorVersion: NONE`, `default: true`)<br>• `DxTemplates_Unlocked` (`0.3.0.NEXT`) | **CRITICAL AMBIGUITY:** Only `Dx_Templates` specifies `ancestorVersion: HIGHEST` (versions up to `0.23.0-5` listed in `packageAliases`). Managed packages with `ancestorVersion: NONE` cannot generate upgradeable package versions in a managed ancestor chain once released without explicit ancestor configuration. Which package customers installed is **`UNVERIFIED`**. |
| **Removing `@AuraEnabled` from `ImportExportData` (`public class`)** | Old create/export methods in `ImportExportData.cls` are no longer `@AuraEnabled` (now Apex-only / called by `PostInstallDataCreation`). | `ImportExportData` is `public` (not `global`), so subscribers cannot call it from external Apex; however, **whether Salesforce 2GP managed package validation (`sf package version create`) blocks removing `@AuraEnabled` from a `public` Apex class released in `0.21.0`** is **`UNVERIFIED`** (and any subscriber Aura/LWC customization or Lightning page referencing those methods would break if upgraded). |
| **Exposed LWC API surface (`isExposed = true`, `@api`)** | Preserved across `cleanup-log.md` Batch 5, 6, 12 (e.g., `multiLookupComponent`, `templateTableDetails.disableButton`, `templateContentDetails` `@api` props). | **`UNVERIFIED`** via `sf package version create` whether any minor attribute/event/target on the 22+ `isExposed = true` LWCs changed since `ef36bb7`. |
| **`global` Apex compatibility** | `DisplayPDFController`, `PdfDisplay`, `RelatedObjectsClass`, `documentAutomationController`, `PostInstallDataCreation` retain `global` signatures (`@deprecated` kept on old `documentAutomationController.generateDocument` 4-arg overload). `DxGeneratePdfAction` is `global`. | Verified compatible in inspected classes. Note: `ProductSetupCtrl`, `DisplayRelatedController`, `DisplayRelatedObjects`, `FooterClass`, `MultiSelectLookupController`, `sendEmailAutomation` not inspected -> **`UNVERIFIED`**. |
| **Metadata / Object / Field Deletions** | No existing custom object or field deletions appear in `changes-since-main.txt`. | **`UNVERIFIED`** via package build whether any picklist value, layout, static resource, or metadata type was deleted/renamed inside `ef36bb7` -> HEAD outside the `object/field diffs` printed in `changes-since-main.txt`. |

---

## 5. Packaging the Canvas (`canvas/` -> `force-app/`)

Currently `canvas/` is an unpackaged source directory (`"path": "canvas", "default": false` with no `"package"` property in `sfdx-project.json`).

### 5.1 What Must Move from `canvas/` to `force-app/`

1. **Apex Classes (3 controllers + tests):**
   - `DxcCanvasController.cls` (+ `DxcCanvasController_Test.cls`)
   - `DxcCanvasLayoutController.cls` (+ any unit tests)
   - `DxcCopySectionController.cls` (+ any unit tests)
2. **LWC Bundles (observed across `canvas/main/default/lwc/`):**
   - Core shell & canvas: `dxcCanvas`, `dxcStartScreen`, `dxcTemplateHome`, `dxcTemplateDrawer`, `dxcTemplateNew`, `dxcTemplateClone`, `dxcTemplateDetails`, `dxcTemplateTransfer`, `dxcSectionEditorView`, `dxcSectionFilter`, `dxcCanvasPreview`, `dxcCopySectionModal`
   - Editors & Modals: `dxcTableEditor`, `dxcTableMergeField`, `dxcTableImage`, `dxcTableFilterModal`, `dxcChartModal`, `dxcPageSettings`, `dxcWatermark`, `dxcTranslations`
   - Admin / Font UIs (also needed by `force-app/`): `dxcAdminSettings`, `dxcFontLibrary`
   - UI Primitives: `dxcIcon` (inline SVG paths matching `dxc:*` names), `dxcIconButton`, `dxcNumberStepper`
   - **Consolidate instead of moving:** `dxcFontList` is an exact copy of `force-app/main/default/lwc/dxFontList/dxFontList.js`. Update `dxcTableEditor.js` line 15 (`import { loadCustomFamilies } from 'c/dxFontList';`) and delete `dxcFontList`.
3. **Custom Tabs — Do NOT package duplicates:**
   - `canvas/main/default/tabs/` currently has **both** `DX_Canvas.tab-meta.xml` and `Dx_Canvas.tab-meta.xml` (both `<label>DX Canvas</label>`, `<lwcComponent>dxcCanvas</lwcComponent>`). Having two case-variant `.tab-meta.xml` files is a guaranteed metadata conflict on deploy/package build.
   - If the new builder lives inside the existing `DxTemplates` tab (`dxTemplateSetup`), **neither** `DX_Canvas.tab-meta.xml` nor `Dx_Canvas.tab-meta.xml` should be packaged (or keep only one only if a temporary separate tab is intentionally exposed).

### 5.2 Cross-Directory Dependencies (`canvas/` <-> `force-app/`)

| Canvas Component / Class | Dependencies in `force-app/` |
|---|---|
| `dxcCanvas` | `DxAdminController.getFeatures`, `DxFontController.getMissingFonts`, `LanguageTranslatorClass.getAllUserLanguages`, `SaveDocumentTemplate` (`activateTemplate`, `deleteTemplate`), `SaveDocumentTemplatesection` (`deletetemplate`, `saveDocumentTemplateSectionSequences`), `c/dxPictureSharing` |
| `dxcSectionEditorView` | `c/dxApexCache`, `c/templateContentDetails`, `c/templateRelatedObjects`, `c/templateHeader`, `c/templateFooter`, `c/templateTableDetails` (classic fallback) |
| `dxcTableEditor` | `SaveDocumentTemplatesection` (`gettemplatesectiondata`, `saveDocumentTemplateSectionDetails`), `RelatedObjectsClass.getTableFilterFields`, `MergeFieldsClass.getFields`, `c/conditionUtil`, `c/dxSectionCss`, `c/dxCurrencyPicker` (+ switch `c/dxcFontList` -> `c/dxFontList`) |
| `dxcTableMergeField` / `dxcTableImage` / `dxcTableFilterModal` | `c/dxLookupFieldsDisplaycmp`, `FooterClass` (`getContentVersions`, `getSearchedContentVersions`), `c/conditioncmp` (via filter modal — `UNVERIFIED` exact import) |
| `dxcPageSettings` / `dxcWatermark` | `SaveDocumentTemplatesection.saveTemplateData`, `c/dxLineSpacing`, `DisplayPDFController` (`saveContentVersion`, `getDocumentTemplateData`), `ProductSetupCtrl.getOriginalImageCVID`, `c/dxPdfFonts` |
| `dxcTemplateDetails` / `dxcTemplateClone` | `DxCurrencyController` (`getSettings`, `saveSettings`, `getActiveCurrencies`), `SaveDocumentTemplate` (`getClassNames`, `getFlowNames`, `updateTemplateDetails`, `cloneDocumentTemplate`), `c/cloneDocumentCmp` pattern |
| `dxcAdminSettings` / `dxcFontLibrary` | `DxAdminController`, `DxFontController` |
| `dxcCanvasPreview` / `dxcTemplateTransfer` | `PdfChartService.drawCharts`, `TemplateMigration` (`exportData`, `importData`) |
| `DxcCanvasController.cls` | `DefaultPageProperties`, `DisplayPDFController` (`resolvePageSetup`, `getSanitizedHeaderJSON`, `bandImageHeight`, `fitBandImages`, `getTemplateSectionsForRecord`, `runTemplateProcess`), `MergeFieldsClass`, `ROsectionAutomationController`, `MultiRecordSections`, `PdfEngine`, `PdfChartService`, `Document_Template__c`, `Document_Template_Section__c`, `Translator__c`, `Document__c` |
| `DxcCanvasLayoutController.cls` | `RelatedObjectsClass` (`createRuleCondition`, `handleTemplateRuleResetCondition`), `DefaultPageProperties`, `DxcCanvasController.sheetBoundsMm`, `Document_Template__c`, `Document_Template_Section__c`, `ContentVersion` |
| `DxcCopySectionController.cls` | `DisplayPDFController.resolvePageSetup`, `SaveDocumentTemplate`, `Document_Template__c`, `Document_Template_Section__c`, `Document_Clause__c`, `Rule__c`, `Translator__c`, `ContentVersion`, `ContentDocumentLink` |

### 5.3 Metadata Version, LWS / Security, Exposure & `apexTestAccess` Requirements
1. **API Version Alignment:** `dxcTableEditor.js-meta.xml` and `dxcChartModal.js-meta.xml` declare `<apiVersion>65.0</apiVersion>` while `sfdx-project.json` specifies `"sourceApiVersion": "61.0"` and the rest of `canvas/` and `force-app/` use `61.0`. Audit all `canvas/**/*.js-meta.xml` / `.cls-meta.xml` and normalize to `61.0` (or verify org/package compatibility).
2. **Lightning Web Security (LWS) & AppExchange Security Review:**
   - `dxcTableEditor.js` uses `document.execCommand()` for Bold/Italic/Underline/Strike/text formatting (verified working under LWS in Edge per `docs/testing/canvas-ui-test-log.md` T2-3). Behavior in subscriber orgs still running **legacy Lightning Locker** is **`UNVERIFIED`**, and `execCommand()` deprecation warnings in AppExchange Security Review are **`UNVERIFIED`**.
   - `force-app` `dxPageRefresh.js` uses `eval("$A.get('e.force:refreshView').fire();")` (already in `force-app/`, likely triggers Security Review scanner flags if not yet submitted/waived — **`UNVERIFIED`**).
   - `dxcWatermark` (`canvas.toDataURL`), `dxcTemplateTransfer` (`Blob` + `URL.createObjectURL` + anchor click), `dxcCanvasPreview` (PDF blob URL preview — note Round 4 X4 reported embedded preview stayed blank once in Edge, later checks read generated PDF), and `dxcFontLibrary` (`FileReader.readAsArrayBuffer`) all passed in Edge under LWS (`canvas-ui-test-log.md`), Locker compatibility **`UNVERIFIED`**.
3. **Component Exposure (`isExposed`) & Labels:**
   - `dxcCanvas.js-meta.xml` currently sets `<isExposed>true</isExposed>` and `<masterLabel>DX Canvas (proof of concept)</masterLabel>` (`lightning__Tab`, `lightning__AppPage`).
   - `dxcFontLibrary.js-meta.xml` sets `<isExposed>true</isExposed>` and `<masterLabel>DX Fonts</masterLabel>` (`lightning__Tab`, `lightning__AppPage`).
   - **Recommendation:** Before 2GP release, remove `" (proof of concept)"` from `masterLabel`; keep `dxcCanvas` `isExposed = false` if it will only be rendered inside `dxTemplateSetup` (avoiding permanent 2GP `@api` lock-in on `dxcCanvas`), or intentionally finalize its `@api` contract first if customers will embed it directly. Keep `dxcFontLibrary` `isExposed = true` (or expose it inside an Admin modal/sub-view from `dxTemplateSetup` / `dxcCanvas`) and lock down `dxcAdminSettings` (`isExposed = false`, server-gated by `DxAccess.requireAdmin()`).
4. **Permission Sets & `apexTestAccess`:**
   - Add `<classAccesses>` for `DxcCanvasController`, `DxcCanvasLayoutController`, and `DxcCopySectionController` to **both** `Dx_Template_Access` and `Dx_Template_Designer` (do **not** add to `Dx_Template_User_Access` or `Dx_Template_Portal_Access`).
   - **Crucial for 2GP package builds:** `sfdx-project.json` configures `"apexTestAccess": { "permissionSets": ["Dx_Template_Access"] }` on `Dx_Templates` and `DxTemplates_Unlocked` (and does **not** set it on `DxTemplates_ManagedPackage` or `DxTemplates_Managed_v3`). Because Canvas Apex classes use `WITH USER_MODE` and `insert/update/delete as user`, **all Canvas tests run during `sf package version create` will fail on FLS/CRUD/Apex access** unless `Dx_Template_Access` explicitly lists the 3 Canvas Apex classes + all fields (`Layout_Details__c`, `Currency_Settings__c`, `Dx_Font__c.*`, `Dx_Language_Field__c.*`) + `Dx_Templates_Admin`. Also check whether `DxTemplates_Managed_v3` needs `apexTestAccess` configured if that package is used.

---

## 6. Design Options for the Switch in the `DXTemplates` Tab

Currently, `force-app/main/default/tabs/DxTemplates.tab-meta.xml` points to `dxTemplateSetup`, which renders `c-menu-setup` (left template list) + `c-template-designer-c-m-p` (classic right editor).

### Option A: Per-User Preference Only (e.g., `localStorage` or User Preference)
- **How it works:** A toggle in `dxTemplateSetup` header (`Classic` / `Canvas`) stored in `localStorage` or `Dx_Runtime_Settings__c` user record.
- **Pros:** Zero admin setup; users can switch instantly.
- **Cons:** High risk of **collision**: User A adds a repeating table or canvas pin in Canvas, User B opens the same template in Classic and clicks Save, silently destroying User A's work (§1.2). No org governance during rollout.

### Option B: Org-Wide Admin Setting Only (`Dx_Runtime_Settings__c`)
- **How it works:** Add `Builder_Mode__c` (or `Use_Canvas_Builder__c`) to `Dx_Runtime_Settings__c` (org default only). All designers in the org see whichever builder the admin selected.
- **Pros:** Eliminates mixed-builder collisions inside the same org; clear governance and instant org-wide rollback.
- **Cons:** All-or-nothing cutover; prevents pilot users from validating templates in Canvas while other designers finish work in Classic.

### Option C (Recommended): Hybrid Hierarchy Setting + Data-Loss Guards
- **How it works:**
  1. Leverage the fact that `Dx_Runtime_Settings__c` is already a **Hierarchy Custom Setting** (natively supports Org Default, Profile override, and User override in Salesforce with zero extra objects). Add e.g. `Builder_Mode__c` (`'Classic'`, `'Canvas'`, `'User_Choice'`, default `'User_Choice'` or `'Classic'` on upgrade, `'Canvas'` on new install — see §8).
  2. In `dxTemplateSetup` (which becomes a thin switcher wrapper hosting either the classic layout or `<c-dxc-canvas>`), read the effective setting for the user; when switching between modes is allowed, show a subtle header toggle (`New Canvas Builder` <-> `Classic Builder`) and pass the currently selected `templateId` cleanly across the switch.
  3. **Mandatory Compatibility Guardrails in Classic & Canvas (before enabling any switch):**
     - **Guard 1 (Canvas Text/Space/Pin protection in Classic):** Update `templateContentDetails` to either preserve `Layout_Details__c` (at minimum never overwrite non-null `Layout_Details__c` with `null` in `SaveDocumentTemplatesection`) **or** mark `kind IN ('text', 'pinned', 'space')` sections read-only in classic `templateContentDetails` with a clear banner: *"This layout item was created in the Canvas builder. Switch to Canvas to edit or delete it."*
     - **Guard 2 (Canvas Table protection in Classic):** Update `templateTableDetails` to detect `dxTableV1`, `presetId`, `firstColumn`, or `banded` in `Section_Details__c` and either block Save / mark read-only in Classic with *"This table uses Canvas features (repeating rows, filters, or table design). Open it in the Canvas builder to edit."* **and** remove or similarly guard the `"Use the classic table editor"` fallback button in `dxcSectionEditorView.html` when those keys are present.
     - **Guard 3 (Rich-text translation protection in Canvas):** Detect `<[^>]+>` HTML/images in `Translator__c.Translated_Value__c` inside `DxcCanvasController.getCanvasTranslations` / `dxcTranslations` and warn/disable inline overwriting for HTML-formatted rows instead of silently stripping tags.

### Rollback Plan
- Because both builders share the exact same SObject schema and runtime rendering engine, rolling back a customer org requires **no schema or data rollback**:
  1. Admin switches `Dx_Runtime_Settings__c` back to `'Classic'` (immediately hides Canvas UI for all designers).
  2. Templates already edited in Canvas **continue to generate identical PDFs** at runtime (`DisplayPDFController`, `MergeFieldsClass`, `renderAsPdfLWC`).
  3. Guardrails 1 & 2 ensure Classic designers cannot accidentally overwrite Canvas-created pins/repeat-tables while in rollback mode; they can still clone a new version or view/reorder/activate templates safely.

---

## 7. Phased Migration, Rollout, and Test Plan

### 7.1 Phased Implementation & Rollout
- **Phase 0 — Verification & Decisions (1–2 days, no code):**
  - Confirm subscriber package(s) (`Dx_Templates` vs `v3` vs `ManagedPackage`) & currently installed customer version (`0.21.0` vs other).
  - Run `sf package version create` validation test on current `force-app/` to verify whether removing `@AuraEnabled` on `ImportExportData` and adding `DxFont_*` static resources pass 2GP managed package validation.
- **Phase 1 — Compatibility Guardrails & `canvas/` Consolidation (1–2 weeks):**
  - Implement Guardrails 1–3 (§6 Option C) so round-tripping cannot cause silent data loss.
  - Move `canvas/` Apex + LWCs into `force-app/`: delete `DX_Canvas.tab-meta.xml` & `Dx_Canvas.tab-meta.xml`, dedupe `dxcFontList` -> `c/dxFontList`, align all `*.js-meta.xml` to API `61.0`, clean `"proof of concept"` labels, wire `dxTemplateSetup` host switcher + `dxcAdminSettings` access from both builders (`DxAccess.isAdmin()`).
  - Update `Dx_Template_Access` & `Dx_Template_Designer` permsets (`classAccesses`, FLS, `Dx_Templates_Admin`) and verify `sfdx-project.json` `apexTestAccess`.
- **Phase 2 — Package Upgrade Rehearsal (Beta 2GP):**
  - Build a Beta 2GP version on the target package line (`ancestorVersion: HIGHEST` / configured ancestor) and run the full **Upgrade Test Plan (§7.2)** in a clean scratch/sandbox org.
- **Phase 3 — Controlled Pilot / Opt-in GA:**
  - Ship with upgraded orgs defaulting to `Classic` (or `User_Choice` with Classic default) + clear Release Notes for admins (setting `Cleanup_After_Days__c`, enabling `Email_Enabled__c`, choosing `File` vs `Attachment`, and updating cloned permission sets).
  - Enable Canvas for pilot customers and gather feedback on missing parity items (multi-language CSV, New Template Process selector).
- **Phase 4 — Canvas Default & Classic Deprecation:**
  - Flip default to `Canvas` for new installs and prompt existing subscribers to adopt `Canvas`, keeping the switch available until all Phase 1 parity items (CSV multi-lang, etc.) are closed.

### 7.2 Upgrade & Regression Test Plan (From Released Package -> New Version)

Set up a **fresh scratch org or Developer Sandbox** with no prior source push:
1. **Install baseline released version:** Install the confirmed baseline released package (e.g., `Dx_Templates@0.21.0-1` / `04tQm000002wBmjIAE`) in Org A (using packaged `Dx_Template_Access` + `Dx_Template_User_Access`) and Org B (using **cloned custom permission sets** mimicking real subscribers).
2. **Seed legacy subscriber data BEFORE upgrading:**
   - Classic templates: Header (with image + unique first page), Footer (with page numbers), Context (with merge fields & resized `068...` images), Table (standard + embedded `##Table##`), Related Objects (with `RuleId__c` filter, `Section_Visibility_Rule__c`, grouping, subtotal, chart), Clause (`Document_Clause__c`), Watermark (text + image), `PDF_Page_Properties__c` (using `'inch'` units), multi-language `Translator__c` (including rich text HTML), active & locked (`Previously_Active__c`) templates, plus a custom `DXHandlerInterface` Apex class and an active Autolaunched Flow.
   - Generate PDFs before upgrade: store both temporary `Document__c` + `Attachment` records (`CreatedDate` simulated >30 days old if testable via `nowInTest`) and saved `Attachment` PDFs on business records (`Account` / `Quote`).
   - Verify scheduled job `Attachments Clearence` (`AttachmentDeletionBatch`) exists from baseline install.
3. **Perform package upgrade** (`sf package install --upgrade-type Mixed` / target beta `04t...`).
4. **Verify Post-Upgrade Behavior (Before touching any Canvas feature):**
   - **Org A (packaged permsets):** Verify classic builder opens all seeded templates, old PDFs render byte/layout-equivalently, record-page panel (`dxtemplateSelectorCmp`) shows Preflight, saves as `Attachment` (not `File`), Email button is hidden (`Email_Enabled__c = false`), and `AttachmentDeletionBatch` deletes **0** old attachments while `Cleanup_After_Days__c` is blank.
   - **Org B (cloned permsets):** Reproduce expected subscriber breakage (document exact minimum permset delta required in Upgrade Guide: FLS on `Layout_Details__c`, `Currency_Settings__c`, CRUD on `Dx_Font__c`/`Dx_Language_Field__c`, class access to `DxRuntimeController`, `DxPreflight`, `DxEmailController`, `Dxc*`), apply documented permset updates, and re-verify.
   - **Admin Settings & Fonts:** Open `dxcAdminSettings` as Admin (`Dx_Templates_Admin`) and verify non-admin designer (`Dx_Template_Designer`) is blocked; toggle `Email_Enabled__c = true`, `Save_As__c = File`, `Cleanup_After_Days__c = 30`, add a `Dx_Language_Field__c`, upload a `.ttf` font in `dxcFontLibrary`; verify runtime panel now saves PDFs as `Files` and sends emails.
5. **Verify Dual-Builder Round-Trip & Guardrails:**
   - Open seeded classic templates in Canvas -> preview PDF -> Live Data preview -> clone a new version -> add Canvas pin, space, repeat table (`dxTableV1`), chart (`dxChartV1`), header/footer pin, and `Currency_Settings__c` -> preview & generate PDF (including headless Flow action `DxGeneratePdfAction` with `DXTemplates_PdfEngine__mdt.Use_Direct_Engine__c` off and on).
   - Switch back to Classic in `DXTemplates` tab: verify Guardrails 1 & 2 prevent overwriting Canvas pins/tables; verify Classic edits to Context/Header/Footer preserve header/footer `pins` and `pageSetup`.
   - Test rollback: flip switch back to `Classic` only, generate PDFs from templates that contain Canvas items, and confirm zero runtime errors.

---

## 8. Open Questions for the Owner

1. **Installed Subscriber Package & Version:** Look at `sfdx-project.json` — there are **4 packages** (`Dx_Templates`, `DxTemplates_ManagedPackage`, `DxTemplates_Managed_v3`, `DxTemplates_Unlocked`). Which exact package(s) and `04t` version(s) do paying customers currently have installed? (`DxTemplates_ManagedPackage` and `DxTemplates_Managed_v3` currently have `"ancestorVersion": "NONE"` — does an ancestor need to be set before releasing an upgrade?)
2. **Subscriber Permission Model:** Do customers assign the packaged permission sets (`Dx_Template_Access`, `Dx_Template_User_Access`) directly, or have they cloned them into custom permission sets / profiles?
3. **External Usage of Exposed LWCs or `ImportExportData`:** Have any subscribers embedded `isExposed = true` LWCs (`templateDesignerCMP`, `dxTemplateSetup`, `dxtemplateSelectorCmp`) on custom Lightning Pages/Communities, or relied on any `@AuraEnabled` methods removed from `ImportExportData`?
4. **Desired Upgrade Defaults for Existing Orgs:** Currently, upgraded orgs do **not** get a `Dx_Runtime_Settings__c` row, keeping `Save_As__c = Attachment`, `Email_Enabled__c = false`, and `Cleanup_After_Days__c = null` (never delete — unlike the old 30-day cleanup). Is keeping cleanup disabled and Email OFF on upgrade intentional, or should a post-install upgrade script populate safe defaults / alert admins?
5. **Classic Edit Guard Policy:** When a template contains Canvas-only items (pins, `dxTableV1` repeat/filtered tables), should Classic lock those sections read-only with a prompt to switch to Canvas (recommended), or silently preserve their JSON fields if a Classic user edits surrounding metadata?
6. **Switch Governance:** Should admins control the Classic/Canvas switch via `Dx_Runtime_Settings__c` (`Builder_Mode__c`: `Classic` / `Canvas` / `User_Choice`), and should `dxcAdminSettings` + `dxcFontLibrary` be reachable directly from Classic as well as Canvas so Classic admins can configure runtime settings and fonts?
7. **2GP Validation & Security Review Constraints:** Have you tested `sf package version create` recently with the 32 `DxFont_*` static resources (package size), the removed `@AuraEnabled` methods on `ImportExportData`, `dxcTableEditor`'s `document.execCommand`, and `dxPageRefresh`'s `eval()` — and do any target subscribers still run Lightning Locker instead of Lightning Web Security?
8. **Parity Blockers Before Deprecating Classic:** Are multi-language bulk CSV import in Translations (`dxcTranslations`), HTML/rich-text translations, and choosing Apex Class/Flow during initial template creation (`dxcTemplateNew`) required *before* making Canvas the default builder?
