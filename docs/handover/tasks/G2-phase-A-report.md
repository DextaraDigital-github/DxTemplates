# G2 Phase A Investigation Report: Canvas Layout on Existing Data Model

## Summary / Design Check
No blockers found for storing new text blocks and pinned items as `Context` sections on `DxCPQ__Document_Template_Section__c` with a new `Layout_Details__c` (`LongTextArea`, 32,768) field. `Type__c` is a restricted picklist, so using the existing active value `'Context'` is required and works cleanly. One design subtlety to flag for Phase B / G3: **section-attached pins** (`attach: "section"`) stored as separate `Context` sections will not wrap their target section in existing generation paths until G3 combines them, and their `targetSectionId` in `Layout_Details__c` will need ID remapping on clone/export-import.

---

## 1. `Type__c` on `Document_Template_Section__c`
- **Restricted picklist:** Yes (`<restricted>true</restricted>` in `force-app/main/default/objects/Document_Template_Section__c/fields/Type__c.field-meta.xml:10`).
- **Values:**
  - Active (`isActive` = true): `Context`, `Related Objects`, `Clause`, `Table`, `Header`, `Footer` (`Type__c.field-meta.xml:13-42`).
  - Inactive (`<isActive>false</isActive>`): `Custom`, `Inner Section` (`Type__c.field-meta.xml:43-54`).
- **Validation, triggers, flows:** There are no validation rules (`force-app/main/default/objects/Document_Template_Section__c/validationRules` does not exist) and no Apex triggers (`force-app/main/default/triggers` is empty) on `Document_Template_Section__c`. The three flows in `force-app/main/default/flows/` (`DxTemplates_Old_Record_Delete`, `Generate_Document_from_Template`, `Generate_PDF`) are not record-triggered flows on `Document_Template_Section__c`.
- **Org verification (`docs/handover/tasks/g2-scripts/1_check_section_type_and_insert.apex`):** Ran against `dxtemplates-canvas-30d`; `Type__c.getDescribe().isRestrictedPicklist()` returned `true` with the 6 active entries above, and inserting a throwaway `Context` section containing `<div style="position:relative; height:0;"><div style="position:absolute; ...">...</div></div>` succeeded (`INSERTED_SECTION_ID=a01h900000D1jQUAAZ`) and cleaned up cleanly.

---

## 2. The Three Generation Paths
None of the three paths filter `Context` sections by `Name`, `Sequence__c`, or `Section_Content__c`:
1. **Single-record / API / Preview path (`DisplayPDFController.getTemplateSectionsForRecord`, `DisplayPDFController.cls:747-770`):**
   - Queries all `Document_Template_Section__c` for `templateId` (`ORDER BY Sequence__c ASC`, line 749), runs `MergeFieldsClass.mergefieldsMethod` (line 763), and filters only by `Section_Visibility_Rule__c` (lines 765-768). A `Context` section with no visibility rule is always returned.
2. **Flow / Automation path (`documentAutomationController`, `documentAutomationController.cls:123-146, 221-243`):**
   - Calls `DisplayPDFController.getTemplateSectionsMulRecords(templateId, recordIds, null)` (lines 131, 228; which delegates single-record calls to `getTemplateSectionsForRecord` at `DisplayPDFController.cls:849-851`).
   - Loops through sections: `Header` and `Footer` go into `headerFooterSectionMap`, `Related Objects` goes through `ROsectionAutomationController`, and any other type (`singleDataSection.Type__c != 'Related Objects'`, lines 136-137 and 233-234) — including `Context` — has `Section_Content__c` concatenated directly into `documentContent`.
3. **Browser screen path (`dxtemplateSelectorCmp` / `dxShowSelectedTemplate`):**
   - `dxShowSelectedTemplate.js:74` calls `DisplayPDFController.getTemplateSections` (`DisplayPDFController.cls:773-822`), which queries all sections `ORDER BY Sequence__c ASC` (line 776) and runs `MergeFieldsClass.mergefieldsMethod` (line 814).
   - `dxShowSelectedTemplate.js:111-131` checks `tempSec.DxCPQ__Type__c == 'Context' || 'Table' || 'Clause'`, evaluates `DxCPQ__Section_Visibility_Rule__c` client-side, and injects `tempSec.DxCPQ__Section_Content__c` via `elementDiv.innerHTML = obj.content` (`dxShowSelectedTemplate.js:259`).

---

## 3. Classes That Copy, Move, or Save Section Fields
- **`SaveDocumentTemplate.cloneDocumentTemplate` (`SaveDocumentTemplate.cls:56, 98-118`):** **Yes, loses data.** Line 56 SOQL does not select `Layout_Details__c`, and lines 99-117 manually copy fields onto `docSec` without copying `Layout_Details__c`.
- **`CloneTemplateSection` (`SaveDocumentTemplatesection.cls:285-312`):** **No (if passed on `Recorddetails`), Yes (if loaded via `SaveDocumentTemplatesection` queries).** `CloneTemplateSection` calls `safe.doInsert(Recorddetails)` directly, so it preserves `Layout_Details__c` if present on the SObject; however, `getAllDocumentTemplateSections` (line 6) and `gettemplatesectiondata` (line 253) do not query `Layout_Details__c`.
- **`TemplateMigration` (`TemplateMigration.cls:17-18, 50-52, 247`):** **Yes, loses data.** `SECTION_FIELDS` (lines 17-18) and the `exportData` SOQL (lines 50-52) omit `Layout_Details__c`, so it is neither exported nor retained through `only(source, SECTION_FIELDS)` on import (line 247).
- **`ImportExportData` (`ImportExportData.cls:55, 133-148`):** **Yes, loses data on export.** `getAllDocumentTemplatesData()` (line 55) omits `Layout_Details__c` from its SOQL. `createImportedTemplateSections()` (lines 133-148) deserializes `Document_Template_Section__c` directly and would preserve it if present in the input JSON.
- **`SaveDocumentTemplatesection` (`SaveDocumentTemplatesection.cls:6, 60-158, 253`):** **Yes, on read and insert.** `getAllDocumentTemplateSections` (line 6) and `gettemplatesectiondata` (line 253) omit `Layout_Details__c`. In `saveDocumentTemplateSectionData`, updates (lines 60-94) leave unmentioned fields intact on the queried record, while inserts (lines 95-158) only copy explicitly listed fields.

---

## 4. Translations and Merge Fields (`MergeFieldsClass`)
- **Result:** `MergeFieldsClass.mergefieldsMethod` does **not** alter `style="..."` attributes or wrapper `<div>` structure on a pinned `Context` section; it only substitutes `&lt;&lt;...&gt;&gt;` translation tokens (`MergeFieldsClass.cls:64-72`), `##Section##` tables (line 77), `%%token%%` values (line 79), and `{!Object.Field}` merge fields (lines 111-156).
- **Org verification (`docs/handover/tasks/g2-scripts/2_test_merge_fields_and_generation.apex`):** Inserted a throwaway `Account` (`ZZ_G2_Acme`) and `Document_Template__c` with `first`, `every`, and `section`-style `Context` sections containing `{!Account.Name}` inside positioned `<div>`s, then ran both `MergeFieldsClass.mergefieldsMethod` and `DisplayPDFController.getTemplateSectionsForRecord`. All assertions passed (`ALL_ASSERTIONS_PASSED=true`): `{!Account.Name}` merged to `ZZ_G2_Acme` while `style="position:relative; height:0;"`, `style="position:absolute; left:10mm; top:20mm; width:50mm;"`, and `style="position:fixed; left:100mm; margin-left:38px; top:0mm; width:40mm;"` remained intact.

---

## 5. Packaging & Permission Sets
- **New field on a managed-package object:** Adding an optional `LongTextArea` field (`Layout_Details__c`, length `32768`, `visibleLines` `3`) to `Document_Template_Section__c` under `force-app/main/default/objects/Document_Template_Section__c/fields/` is upgrade-safe in a 2GP managed package (`namespace: DxCPQ` in `sfdx-project.json:3`). No existing packaging config blocks it. (Note: `Layout_Details__c` must live in `force-app/` rather than `canvas/` so packaged classes like `SaveDocumentTemplate` and `TemplateMigration` can reference it.)
- **Permission sets:**
  - `force-app/main/default/permissionsets/Dx_Template_Access.permissionset-meta.xml` (lines 190-273): add `<fieldPermissions>` for `Document_Template_Section__c.Layout_Details__c` with `<editable>true</editable>` and `<readable>true</readable>`.
  - `force-app/main/default/permissionsets/Dx_Template_User_Access.permissionset-meta.xml` (lines 190-273): add `<fieldPermissions>` for `Document_Template_Section__c.Layout_Details__c` with `<editable>false</editable>` and `<readable>true</readable>` (required for `WITH SECURITY_ENFORCED` / `WITH USER_MODE` queries during generation).
  - `canvas/main/default/permissionsets/DX_Canvas_PoC.permissionset-meta.xml`: add `<classAccesses>` for `DxcCanvasLayoutController` in Phase B.

---

## 6. Risks
1. **Section sequence numbers (`Sequence__c`):**
   - `Header` uses `-1` and `Footer` uses `99` (`DxcCanvasController_Test.cls:10-13`). A `first` page pin (`position:relative; height:0`) must appear before flowing body sections so `position:absolute` measures from page 1's text-area origin; if saved with a high `Sequence__c` (e.g. after a `New_Page__c` section), existing generation paths would anchor it on a later page.
   - `ORDER BY Sequence__c ASC` has no secondary sort key (`Id`), so duplicate `Sequence__c` values produce non-deterministic order. `saveItem` should assign unique, gap-free or well-ordered sequences (e.g., `first`/`every` pins at `0` or before flowing sections).
2. **Active lock (`IsActive__c` / `Previously_Active__c`):**
   - Once activated, templates are locked against edits. `DxcCanvasLayoutController.saveItem` and `deleteItem` must check `t.IsActive__c == true || t.Previously_Active__c == true` and throw an `AuraHandledException`, matching the existing editors.
3. **Visibility rules (`Section_Visibility_Rule__c`) & `section`-attached pins:**
   - If a pin with `attach: "section"` is stored as its own `Context` section pointing to `targetSectionId`, and the target section is hidden by `Section_Visibility_Rule__c`, the pin would still render unless it inherits/shares the rule or G3 suppresses/wraps it with the target section.
   - Until G3, existing generation paths render a `section`-attached pin as an independent section rather than wrapping the target section.
   - On clone (`SaveDocumentTemplate`) or export/import (`TemplateMigration`), `targetSectionId` inside `Layout_Details__c` JSON will point to the old section Id unless remapped to the cloned/imported section Id.

---

## Proposed Changes Table (for Phase B / Claude's Decision)

| Class / file | needs `Layout_Details__c`? | proposed one-line change |
|---|---|---|
| `SaveDocumentTemplate.cls` | Yes | Add `Layout_Details__c` to SOQL at line 56 and `docSec.Layout_Details__c = dts.Layout_Details__c;` at line 108 (plus optional `targetSectionId` remap after insert). |
| `SaveDocumentTemplatesection.cls` | Yes (read/insert) | Add `Layout_Details__c` to SOQL at lines 6 & 253 and copy `Recorddetails.Layout_Details__c` in `saveDocumentTemplateSectionData` (lines 84, 131). |
| `TemplateMigration.cls` | Yes | Add `'Layout_Details__c'` to `SECTION_FIELDS` (line 18) and to the `exportData` SOQL (line 52). |
| `ImportExportData.cls` | Yes (export) | Add `Layout_Details__c` to `getAllDocumentTemplatesData()` SOQL at line 55. |
| `DisplayPDFController.cls` | No (for G2) | Not needed for existing generation paths; only needed in G3 if runtime layout builder reads `Layout_Details__c`. |
| `documentAutomationController.cls` | No | Reads `Section_Content__c` only; prints `Context` sections unchanged. |
| `Dx_Template_Access.permissionset-meta.xml` | Yes | Add `<fieldPermissions>` for `Document_Template_Section__c.Layout_Details__c` (`editable: true`, `readable: true`). |
| `Dx_Template_User_Access.permissionset-meta.xml` | Yes | Add `<fieldPermissions>` for `Document_Template_Section__c.Layout_Details__c` (`editable: false`, `readable: true`). |
