# DxTemplates Managed Package Test Fixtures (`DxCPQ`)

Self-contained metadata and anonymous Apex fixtures for testing **DxTemplates** (namespace `DxCPQ`) in **both** the `DxCPQ` packaging org and an un-namespaced subscriber org with the managed package installed.

Every package reference uses `DxCPQ.` (Apex classes) and `DxCPQ__` (custom objects and fields), and all seeded data/templates use names starting with `ZZ ` so reruns and cleanup never touch existing org data.

---

## Contents

### 1. Source-format metadata (`testing/fixtures/force-app/main/default`)

| Component | API Name | Purpose |
|---|---|---|
| Apex class | `ZZ_PlaceholderHandler` | Implements `DxCPQ.DXHandlerInterface`. Returns scalars (`%%ZZGreeting%%`, `%%ZZTotal%%`, `%%ZZSpecialChars%%`, `%%ZZRichBadge%%`), nested maps (`%%ZZMeta.*%%`), and lists (`%%ZZLineItems.*%%`, `%%ZZMilestones.*%%`) for `Account`, `Opportunity`, and `ZZ_Project__c`. |
| Autolaunched Flow | `ZZ_Placeholder_Flow` | Supplies JSON placeholders in `genericData` (accepts `recordIdVal`) for Flow-backed templates (`%%FlowGreeting%%`, `%%FlowMeta.*%%`, `%%FlowItems.*%%`). |
| Autolaunched Flow | `ZZ_Generate_PDF_Flow` | Invokes `DxCPQ__DxGeneratePdfAction` (`DxCPQ.DxGeneratePdfAction`) with `recordId`, `templateId`, `documentName`, `docOrientation`, `docSize`, and `multiplePdf`, returning `isSuccess` and `message`. |
| Custom Object | `ZZ_Project__c` | Parent custom object with Lookup (`Account__c`), Picklists (`Status__c`, `Priority__c`, `Document_Language__c`), Currency (`Budget__c`, `Actual_Cost__c`), Percent (`Completion_Pct__c`), Number (`Team_Size__c`), Date (`Start_Date__c`), DateTime (`Kickoff_At__c`), Checkbox (`Is_Billable__c`), Multi-select Picklist (`Tags__c`), Text (`Project_Code__c`), Long Text (`Summary__c`), Rich Text (`Executive_Notes__c`), Email (`Contact_Email__c`), and URL (`Project_Url__c`). |
| Custom Object | `ZZ_Task__c` | Child custom object (`ZZ_Tasks__r` via `Project__c` Lookup) with Picklists (`Phase__c`, `Status__c`), Number (`Estimated_Hours__c`, `Sequence__c`), Currency (`Estimated_Cost__c`), Percent (`Progress__c`), Date (`Due_Date__c`), DateTime (`Completed_At__c`), Checkbox (`Is_Milestone__c`), and Long Text (`Notes__c`). |
| Permission Set | `ZZ_Test_Fixtures_Access` | Grants access to `ZZ_PlaceholderHandler`, `ZZ_Project__c`, and `ZZ_Task__c` (no `DxCPQ__` references so it deploys cleanly in both packaging and subscriber orgs). |

### 2. Anonymous Apex scripts (`testing/fixtures/scripts`)

All scripts are **idempotent** (safe to rerun) and scoped to `ZZ ...` records:

| Script | What it creates |
|---|---|
| `01_seed_data.apex` | 10 `ZZ Product` records + Standard Pricebook entries; 3 Accounts (`ZZ Acme Corp`, `ZZ Beta Holdings`, `ZZ Gamma Global`); 120 Contacts; 120 Opportunities + 140 `OpportunityLineItem`s; 5 `ZZ_Project__c` records; 220 `ZZ_Task__c` children; and `DxCPQ__Dx_Language_Field__c` mapping `ZZ_Project__c` to `Document_Language__c`. |
| `02_seed_assets_and_clauses.apex` | 5 PNG `ContentVersion` images at distinct resolutions (`32x32`, `160x80`, `320x180`, `640x360`, `300x300` watermark) and 6 `ZZ Clause ...` `DxCPQ__Document_Clause__c` records. |
| `03_seed_heavy_account_template.apex` | `ZZ Heavy Account Template` (64 sections on `Account`: Header with first-page header & pin, Footer with page numbers, 22 Context, 8 Clause, 18 Table including 120-row static, Apex `%%ZZLineItems.*%%`, 2-level `##...##` nested tables, and 7 `dxTableV1` tables with row/col filters + all 7 `dxChartV1` types, 12 Related Objects, `All Pages - Image` watermark, `en_US`/`fr`/`de`/`es` translations) + `ZZ Flow Account Template` wired to `ZZ_Placeholder_Flow`. |
| `04_seed_heavy_opportunity_template.apex` | `ZZ Heavy Opportunity Template` (65 sections on `Opportunity`: Letter Landscape, `All Pages Except First Page - Image` watermark, Apex + Flow placeholders, `OpportunityLineItem` dynamic & RO tables, row/col filters, nested tables, 7 chart types, multi-res images, translations). |
| `05_seed_heavy_project_template.apex` | `ZZ Heavy Project Template` (65 sections on `ZZ_Project__c`: `Only First Page - Image` watermark, `displayOn: "notFirst"` header, all `ZZ_Project__c` field types, `ZZ_Tasks__r` dynamic & RO tables, row/col filters, nested tables, 7 chart types, multi-res images, French/German/Spanish translations). |
| `06_run_headless_account.apex` | Invokes `DxCPQ.documentAutomationController.generateDocument` (single-record PDF on `ZZ Acme Corp` + multi-record combined File across all 3 `ZZ` Accounts). |
| `07_run_headless_opportunity_action.apex` | Invokes `DxCPQ.DxGeneratePdfAction.generate` with `DxCPQ.documentAutomationController.recordParameters` (Letter Landscape) on `ZZ Opp 001`. |
| `08_run_headless_project_flow.apex` | Invokes the `ZZ_Generate_PDF_Flow` Flow on `ZZ Alpha Project` (`ZZ Heavy Project Template`). |
| `99_cleanup_zz_fixtures.apex` | Deletes all `ZZ ...` data, templates, sections, rules, clauses, translations, files, attachments, and the `ZZ_Project__c` language-field row. |

> **Note on section types:** `DxCPQ__Document_Template_Section__c.DxCPQ__Type__c` is a restricted picklist with 6 active values (`Header`, `Footer`, `Context`, `Clause`, `Table`, `Related Objects`) and 2 inactive legacy values (`Custom`, `Inner Section`). The scripts exercise all 6 active types plus canvas `DxCPQ__Layout_Details__c` items (`space`, `pinned`) on `Context` sections.

---

## How to Run

### 1. Deploy fixture metadata

From the repo root (targeting either a packaging/namespaced scratch org or a subscriber org with `DxCPQ` installed):

```bash
sf project deploy start --source-dir testing/fixtures/force-app --target-org <org-alias> --wait 15
```

Or from `testing/fixtures`:

```bash
sf project deploy start --target-org <org-alias> --wait 15
```

### 2. Assign permission sets

- **Packaging / namespaced scratch org:**
  ```bash
  sf org assign permset --name Dx_Template_Access --name ZZ_Test_Fixtures_Access --target-org <org-alias>
  ```
- **Subscriber org (with `DxCPQ` managed package installed):**
  ```bash
  sf org assign permset --name DxCPQ__Dx_Template_Access --name ZZ_Test_Fixtures_Access --target-org <org-alias>
  ```

### 3. Add `ZZ_Project__c` to `DxCPQ__Related_To_Type__c` (required before script `05`)

`DxCPQ__Document_Template__c.DxCPQ__Related_To_Type__c` is a **restricted picklist** that ships only with standard objects (`Opportunity`, `Account`, `Case`, `Lead`, `Quote`, `Knowledge__kav`). Before running `05_seed_heavy_project_template.apex`:

1. Open **Setup → Object Manager → Document Template → Fields & Relationships → Related To Type**.
2. Under **Values**, click **New**, add `ZZ_Project__c`, and save.

(`05_seed_heavy_project_template.apex` checks `Schema.PicklistEntry` up front and fails fast with a clear message if `ZZ_Project__c` has not been added yet.)

### 4. Seed data, assets, and heavy templates

Run in order (each script runs in its own anonymous Apex transaction to stay well within SOQL, DML, Heap, and CPU limits):

```bash
sf apex run --file testing/fixtures/scripts/01_seed_data.apex --target-org <org-alias>
sf apex run --file testing/fixtures/scripts/02_seed_assets_and_clauses.apex --target-org <org-alias>
sf apex run --file testing/fixtures/scripts/03_seed_heavy_account_template.apex --target-org <org-alias>
sf apex run --file testing/fixtures/scripts/04_seed_heavy_opportunity_template.apex --target-org <org-alias>
sf apex run --file testing/fixtures/scripts/05_seed_heavy_project_template.apex --target-org <org-alias>
```

### 5. Run headless PDF generation

Run each generation script in its own transaction (each heavy template uses ~45–54 SOQL queries during synchronous document assembly before queueing `DxCPQ.sendEmailAutomation`):

```bash
sf apex run --file testing/fixtures/scripts/06_run_headless_account.apex --target-org <org-alias>
sf apex run --file testing/fixtures/scripts/07_run_headless_opportunity_action.apex --target-org <org-alias>
sf apex run --file testing/fixtures/scripts/08_run_headless_project_flow.apex --target-org <org-alias>
```

Then inspect generated `Attachment` / `ContentDocumentLink` records on `ZZ Acme Corp`, `ZZ Opp 001`, and `ZZ Alpha Project`, as well as `DxCPQ__TransactionLog__c` for any asynchronous `Queueable` errors.

### 6. Clean up (optional)

```bash
sf apex run --file testing/fixtures/scripts/99_cleanup_zz_fixtures.apex --target-org <org-alias>
```

---

## Subscriber Global Visibility Check

Verified against `force-app/main/default/classes/`:

- **Placeholder handler interface:** `DxCPQ.DXHandlerInterface` (`global interface`, `force-app/main/default/classes/DXHandlerInterface.cls`) is `global`, and `DisplayPDFController.runTemplateProcess` (`TypeLookup.forName`) resolves un-namespaced subscriber classes.
- **Headless Apex & Flow generation:** `DxCPQ.documentAutomationController` (`global with sharing class`, `global` `@InvocableMethod autoGenerateDocumentRecord`, `global` `generateDocument` overloads, and `global class recordParameters` with `global` `@InvocableVariable` fields in `force-app/main/default/classes/documentAutomationController.cls`) and `DxCPQ.DxGeneratePdfAction` (`global with sharing class`, `global class Result`, `global` `@InvocableMethod generate` in `force-app/main/default/classes/DxGeneratePdfAction.cls`) are all `global`.

## Notes from the first run
- `03_seed_heavy_account_template.apex` is over the anonymous Apex size limit as written. Strip leading whitespace, comment lines, blank lines and `System.debug` lines before running it.
- Before `05`, add `ZZ_Project__c` as a value of the template's Related To Type picklist (scratch orgs only).
## Note
In a namespaced scratch org the fixture's custom objects are DxCPQ__ZZ_*; script 05 stores the bare name, so field types are not resolved there. Valid as written in a subscriber org.
