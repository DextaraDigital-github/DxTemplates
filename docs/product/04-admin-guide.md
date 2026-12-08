# DxTemplates: Administrator Guide

For Salesforce administrators who install and configure DxTemplates. To build templates and PDFs, see the [User Guide](05-user-guide.md).

## 1. Before you start

* You need System Administrator access. Test in a sandbox first.
* PDFs are made inside your Salesforce org. Your data is not sent to an outside service.
* Templates can be built for Account, Opportunity, Lead, Case, Quote, Contract, Order, Asset and Knowledge. Quote, Order and Knowledge must be enabled in your org if you want to use them.

## 2. Install

1. Open the installation link: **[installation link: to be added]** (package version **[version: to be added]**).
2. Choose who gets the package and select **Install**.
3. Wait for the confirmation e-mail.

> [Screenshot A-01: package installation page]

On the first installation DxTemplates also adds sample templates and clauses and schedules a monthly cleanup job named **Attachments Clearence**.

## 3. Give users access

Go to **Setup → Permission Sets**, open a set and select **Manage Assignments**.

| Permission set (API name) | Give it to |
|---|---|
| `Dx_Template_Access` | People who build and manage templates |
| `Dx_Template_User_Access` | People who only generate PDFs |
| `Dx_Template_Portal_Access` | Experience Cloud (portal) users |

Users also need access to the records and fields that the templates print. A field a user cannot read cannot be merged.

If the DxTemplates tabs are not visible, add them to your app under **Setup → App Manager**.

> [Screenshot A-02: assigning a permission set]

## 4. Add the PDF Generator to record pages

1. Open a record, then **Setup (gear) → Edit Page**.
2. Drag **DXTemplates PDF Generator** onto the page.
3. Optional settings:

| Setting | Value |
|---|---|
| Template Name | Name of an active template to preselect (case sensitive) |
| Page Size | A4, A3, A5, B4, B5, Letter, Legal or Ledger. Anything else means A4 |
| Page Orientation | The setting's help reads "Potrait or Landscape" |

4. Save and activate the page. Repeat for each object.

The component can also be used on app and home pages and as a quick action.

> [Screenshot A-03: the component in Lightning App Builder]

## 5. Configure

All settings are under **Setup → Custom Metadata Types → Manage Records**.

### 5.1 Document language
1. Create a text or picklist field on the object (for example Account) holding a language code such as `fr` or `de` that matches the languages used in your translations.
2. In **Document Translation**, add or edit a record: **Object API Name** (for example `Account`) and **Field API Name** (your field).

The package includes a record for Account that names a field `DxCPQ__Document_Language__c`; that field is not part of the package, so point the record at your own field. Records without a language use the language of the person generating the PDF.

### 5.2 PDF engine for automated PDFs
**DXTemplates_PdfEngine → Default → Use Direct Engine.** Off by default. When on, PDFs made by Flow or Apex use a faster engine and fall back to the standard one if it fails. PDFs generated from the record page are not affected.

### 5.3 Help links
**DxTemplates_PDFLink** holds the address opened by each "Need Help?" icon.

## 6. Automate with Flow

Two actions are available, with the same inputs:

| Action | Use it when |
|---|---|
| **Generate PDF Document (returns the result)** | Recommended for new flows: the flow learns whether it worked |
| **Generate PDF Document through Flow.** | Existing flows; it returns nothing |

| Input (all required) | Example |
|---|---|
| recordId | One record id, or several separated by commas |
| templateId | Id of an active template |
| documentName | `Quote summary` (no `.pdf`) |
| docSize | `A4` |
| docOrientation | `Portrait` |
| multiplePdf | With several records: True = one PDF each, False = one combined PDF |

The newer action also returns:

| Output | Meaning |
|---|---|
| Success | True when the document was built and the PDF is being made |
| Message | Why no PDF is made; empty on success |

Add a **Decision** element on **Success** and handle the False branch, for example by notifying someone with the Message. A failure does not raise a flow fault. Success does not prove the PDF was saved: a problem in the background step is written to Transaction Logs. With one PDF per record, Success is False if any record failed, even though the other PDFs are made.

The PDF is produced in the background a moment after the flow runs. One PDF per record is attached to that record. A combined PDF is saved as a file and handed to your follow-up class (section 8).

Important limits:
* Give the action one request at a time. A flow that runs for many records at once (for example a record-triggered flow during a data load) produces no PDF.
* Up to 50 records per call. Templates with repeating table rows may fail above about 30.
* A successful flow does not guarantee a PDF. Check **Transaction Logs**.
* If a related list cannot be built, no PDF is made, so that nothing incomplete is saved or sent.

> [Screenshot A-04: the action in Flow Builder]

## 7. Automate with Apex

```apex
DxCPQ.documentAutomationController.generateDocument(
    templateId, new List<String>{ recordId }, 'Quote summary');
```

The PDF is produced in the background. This method does **not** attach it to the record: it saves it as a new file and passes it to your follow-up class (section 8). To attach PDFs to records, use the Flow action. Always pass a document name (without one the file is called `null.pdf`). Test in a sandbox first.

## 8. Run your own code after an automated PDF (optional)

For example to e-mail the PDF. DxTemplates sends no e-mail itself.

1. Write an Apex class that implements `DxCPQ.DXHandlerInterface`:

```apex
public with sharing class AfterPdf implements DxCPQ.DXHandlerInterface {
    public Map<String, Object> execute(Map<String, Object> input) {
        Id attachmentId = (Id) input.get('attachmentId');
        // your follow-up work
        return new Map<String, Object>();
    }
}
```

The input also carries `recordId`, `attachmentName` and `documentId`.

2. In **DXTemplates_HandlerClass**, create a record with **Label** `HandlerClass` and your class name in **HandlerClassName**.

## 9. Supply extra data to a template (optional)

Choose one of these in the template's properties.

**Apex class:** implements `DxCPQ.DXHandlerInterface`. It receives `templateId` and `recordId` and returns names and values.

**Flow:** autolaunched and active, with
* a text input variable `recordIdVal`,
* a text output variable `genericData` containing a JSON object, for example `{"productName":"Pro plan"}`.

Designers type `%%productName%%` in the template. A list of items fills one table row each with `%%items.name%%`.

## 10. Experience Cloud users

1. Assign `Dx_Template_Portal_Access`.
2. Share the templates, rules, clauses and translations with the portal users (their default access is Private).
3. In Experience Builder, add **DXTemplates PDF Generator** to the record page. Keep Record Id `{!recordId}` and Object API Name `{!objectApiName}`. Publish.
4. Activate templates **after** this version is installed, so their pictures are shared. Reactivate a template if you change a picture in one of its clauses or translations.

Note: activating a template makes the pictures it prints visible to all users, including portal users.

Current limits: portal users can generate and preview; saving to the record fails if they cannot edit that record. Tested with Customer Community Plus on an Aura site only.

## 11. Move templates between orgs

On the template list use **Export** in the source org and **Import** in the target org. Import creates new versions and never overwrites. Create any custom fields, record types, picklist values, Apex classes and flows the templates rely on first. Activate the imported template yourself.

> [Screenshot A-05: Export and Import dialogs]

## 12. Maintenance and troubleshooting

* **Transaction Logs** tab: errors and information. **Process Name** says where it happened and **Record Id** which record, when known; **Log Data** and **Log Message** hold the error text and technical details. Not every failure leaves a row. Old rows are not deleted automatically.
* For support about a screen error: open the browser's developer tools (F12), go to **Console**, filter on `DxTemplates` and copy the lines.
* **Attachments Clearence** job: on the last day of each month it removes the files of the 500 oldest generation records. It does not check their age. Remove or reschedule it under **Setup → Scheduled Jobs** if you want to keep them.

| Problem | Check |
|---|---|
| No template is offered on a record | Template is active and its object matches the record |
| Merge field prints blank | The user can read the field; the record has a value |
| Language not applied | Section 5.1 |
| Flow succeeded, no PDF | One request per call, record limits, Transaction Logs (for example "The PDF job stopped before it finished") |
| New Flow action returns False | Read the Message output and Transaction Logs |
| PDF shows "This section could not be generated" | A related list failed on screen: check its object, fields and filter, the user's access, and Transaction Logs |
| Pictures missing for portal users | Reactivate the template |
| New screens not showing after an upgrade | Reload the page with Ctrl+F5 |

## 13. Support

Contact **[support contact: to be added]**.
