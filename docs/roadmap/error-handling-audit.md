# Error handling and logging: audit and plan

For the product owner and developers. Audit of 2026-12-08, branch `feature/document-engine-foundation`. **Nothing has been changed**; the build plan at the end needs
approval. Line numbers are as of this date.

## Summary

Most code catches errors. The problem is what happens next: the log is often lost or hard to read, the user is often told nothing, and some failures still
produce a PDF.

| Measure | Count |
|---|---|
| Apex `catch` blocks (packaged and canvas classes) | about 115 |
| Packaged `@AuraEnabled` methods with no `try` (nothing logged if they fail) | about 29 |
| Apex catches that log and then return `null` (the screen sees a normal answer) | about 18 |
| Places that log and then re-throw, so **the log row is rolled back** | 6 |
| Canvas Apex classes that write to `TransactionLog__c` | 0 |
| Component files checked / imperative Apex calls | 64 / 149 |
| Component catches that only write to the console (the user sees nothing) | about 100 |
| Components with an `errorCallback` | 0 |
| `console.log` / `info` / `debug` calls left in components | 188 |
| Log calls from components, all of which record no usable error text for Apex failures | 17 |

Counts marked "about" come from a script scan with spot checks.

## Findings

### Critical: the customer gets a wrong result or support gets nothing

| # | Where | What happens | Fix |
|---|---|---|---|
| E1 | [DisplayPDFController.cls:904](../../force-app/main/default/classes/DisplayPDFController.cls#L904), 961, 1129, 1143, 1160; [PdfDisplay.cls:64](../../force-app/main/default/classes/PdfDisplay.cls#L64) | `createLog` then `throw new AuraHandledException`. The uncaught throw rolls back the transaction, including the log row. Saving the PDF can fail and **no log exists** (standard platform behaviour; not reproduced here) | Log in a way that survives rollback (see Standard, Apex) |
| E2 | [ROsectionAutomationController.cls:282](../../force-app/main/default/classes/ROsectionAutomationController.cls#L282), [DisplayRelatedObjects.cls:256](../../force-app/main/default/classes/DisplayRelatedObjects.cls#L256), [DisplayPDFController.cls:734](../../force-app/main/default/classes/DisplayPDFController.cls#L734) | An error while building a related list or the page is logged and swallowed. **A PDF is still made, with content missing**, and may be attached or emailed. Seen in this test round: a related list printed no rows (F35) | Mark the run as failed and do not attach or send; or print a visible "this section could not be generated" note |
| E3 | [documentAutomationController.cls:15](../../force-app/main/default/classes/documentAutomationController.cls#L15) (Flow action), 59–118 (Apex API) | The Flow action returns nothing and every error is caught. **Flow reports success when no PDF is made.** Missing template id or record ids simply do nothing | Give callers a result or a fault (owner decision 2) |
| E4 | [sendEmailAutomation.cls:176](../../force-app/main/default/classes/sendEmailAutomation.cls#L176) | The background job catches normal errors, but a limit error (CPU, heap, query count) cannot be caught: **no PDF and no log**, only a row in Setup > Apex Jobs (bulk findings F4–F6) | Attach a Transaction Finalizer to the job; it runs even after a limit error and can log |
| E5 | [LogHandler.cls:24](../../force-app/main/default/classes/LogHandler.cls#L24) and 47 | When `LogData` is over 131072 characters the code truncates the **other** variable. This throws, so the log is lost and the logger raises a new error | Truncate each field by itself; make the two methods one |
| E6 | [LogHandler.cls:30](../../force-app/main/default/classes/LogHandler.cls#L30), 55 | The logger throws if it cannot save. Inside a `catch`, this replaces the real error with a logging error | The logger must never throw |
| E7 | 17 `createLog` calls in 7 components, e.g. [templateContentDetails.js:431](../../force-app/main/default/lwc/templateContentDetails/templateContentDetails.js#L431) | They record `error.message || 'Unknown error message'` and `error.toString()`. Apex errors carry the text in `error.body.message`, so the row reads **"Unknown error message" / "[object Object]"** | Use the shared reader below for both console and log |

### High: the user is not told, or support cannot trace it

| # | Where | What happens | Fix |
|---|---|---|---|
| E8 | [templateHeader.js:432](../../force-app/main/default/lwc/templateHeader/templateHeader.js#L432), [templateFooter.js:291](../../force-app/main/default/lwc/templateFooter/templateFooter.js#L291) | Saving a header or footer fails: only a console line | Error toast plus console detail |
| E9 | [templateTableDetails.js:301](../../force-app/main/default/lwc/templateTableDetails/templateTableDetails.js#L301), 358, 434, 1205; [templateContentDetails.js:267](../../force-app/main/default/lwc/templateContentDetails/templateContentDetails.js#L267) | Saving or resetting a visibility rule, or deleting a section, fails without a message | Same |
| E10 | The other console-only catches: templateDesignerCMP (19), templateRelatedObjects (15), templateTableDetails (14), templateContentDetails (12), dxTemplateSetup (10), dxcWatermark (8), others | Lists stay empty, spinners stop, nothing explains why. Messages such as `'error'` do not name the component or action | Route all through the helper; toast for anything the user asked for |
| E11 | About 18 Apex catches that return `null`, e.g. [SaveDocumentTemplatesection.cls:185](../../force-app/main/default/classes/SaveDocumentTemplatesection.cls#L185), [SaveDocumentTemplate.cls:47](../../force-app/main/default/classes/SaveDocumentTemplate.cls#L47), [RelatedObjectsClass.cls:28](../../force-app/main/default/classes/RelatedObjectsClass.cls#L28) | The screen cannot know why it failed; users see "Please check the latest Transaction Log" or nothing | Throw an `AuraHandledException` with a plain message and a log reference (after E1 is solved) |
| E12 | [SaveDocumentTemplatesection.cls:306](../../force-app/main/default/classes/SaveDocumentTemplatesection.cls#L306) `CloneTemplateSection` | Empty `catch`: a failed section copy leaves no trace | Log and report |
| E13 | [Safely.cls:33](../../force-app/main/default/classes/Safely.cls#L33) `doInsert` | Without create permission it returns an empty list, which callers read as success: nothing saved, nothing logged | Throw a "no permission to create X" error |
| E14 | About 29 `@AuraEnabled` methods with no `try` (SaveDocumentTemplate 6, SaveDocumentTemplatesection 5, LanguageTranslatorClass 5, RelatedObjectsClass 4, others) | No log row at all. What an installed (managed) package shows the user for these needs checking | Wrap in the standard pattern |
| E15 | Canvas classes (`DxcCanvasController`, `DxcCanvasLayoutController`) and [TemplateMigration.cls:104](../../force-app/main/default/classes/TemplateMigration.cls#L104) | Good messages to the user, but **no log row** | Add the log call before packaging |
| E16 | Canvas components | Most show a good toast but write **nothing to the console**, so support has only the toast text | Helper call beside each toast |

### Medium and low

| # | Where | What happens | Fix |
|---|---|---|---|
| E17 | Apex log calls | Argument order is `(record, class, LogMessage, LogData, type)`, but callers pass context and stack first and the error message second, so the **error text sits in `LogData__c`**. Exception type is not recorded | New method with named inputs |
| E18 | Apex log calls | `RecordId__c` is almost always empty (6 of 27 rows in the test org), although the ids are known and written into free text. Several rows say only "MergeFieldsClass Error" (14 of the 27) | Always pass the id and `Class.method` |
| E19 | [LanguageTranslatorClass.cls:179](../../force-app/main/default/classes/LanguageTranslatorClass.cls#L179), 202; [ScreenshotController.cls:26](../../force-app/main/default/classes/ScreenshotController.cls#L26); [TemplatePictureSharing.cls:18](../../force-app/main/default/classes/TemplatePictureSharing.cls#L18); [AttachmentDeletionBatch.cls:25](../../force-app/main/default/classes/AttachmentDeletionBatch.cls#L25) | `System.debug` is the only handling: nothing to see in a customer org | Log |
| E20 | [imageResizeCMP.js:108](../../force-app/main/default/lwc/imageResizeCMP/imageResizeCMP.js#L108), 355, 512, 597, 647; [templateRelatedObjects.js:477](../../force-app/main/default/lwc/templateRelatedObjects/templateRelatedObjects.js#L477) | Apex calls with no `catch` | Add one |
| E21 | [dxcTemplateNew.js:18](../../canvas/main/default/lwc/dxcTemplateNew/dxcTemplateNew.js#L18) | Wired call with no error branch: an empty list and no reason | Handle `error` |
| E22 | [hiddenComponent.js:11](../../force-app/main/default/lwc/hiddenComponent/hiddenComponent.js#L11) and other debug output among the 188 `console.log` calls | Document content and internal data printed in the customer's browser console; real errors are buried | Remove debug logging |
| E23 | All components | No `errorCallback`: a rendering error in one editor shows Salesforce's generic error box with no component context | Add to the top containers (designer, canvas, Generate PDF) |
| E24 | `TransactionLog__c` | Nothing ever deletes rows; storage grows | Optional cleanup job (owner decision 3) |
| E25 | [LogHandler.cls:41](../../force-app/main/default/classes/LogHandler.cls#L41) | `createLog` is callable from the browser by any user with the package permission, with any text | Keep, but cap lengths and fix the type to "UI" |

Fine as they are: the fallbacks for unreadable saved JSON (empty or "ignore" catches in `DisplayPDFController`, `TemplateMigration`, the canvas), the PDF engine
fallback in [PdfEngine.cls:37](../../force-app/main/default/classes/PdfEngine.cls#L37), which logs correctly after rendering, and the import/export rollback messages.
All three permission sets grant create on the log object and its fields.

## Proposed standard

### Components: one helper, `c/dxError`

```js
// c/dxError
export function reason(error) {
    const body = error && error.body;
    return (body && (body.message || (body.pageErrors && body.pageErrors[0] && body.pageErrors[0].message))) || (error && error.message) || String(error);
}

export function logError(component, action, error, ids = {}) {
    const body = (error && error.body) || {};
    const detail = {
        message: reason(error),
        type: body.exceptionType || (error && error.name),
        status: error && error.status,
        stack: body.stackTrace || (error && error.stack),
        ids,                          // record ids and object names only: never field values or document content
        at: new Date().toISOString()
    };
    // text, not an object: it survives copy and paste into a support ticket
    console.error(`[DxTemplates] ${component} | ${action} failed: ${detail.message}\n${JSON.stringify(detail, null, 2)}`);
    return detail.message;           // for the toast
}
```

```js
.catch(error => this.showToast('The header was not saved', logError('templateHeader', 'save header', error, { templateId: this.recordId }), 'error'));
```

What support would see (F12 > Console, filter `DxTemplates`):

```
[DxTemplates] templateHeader | save header failed: Insufficient access on cross-reference entity
{
  "message": "Insufficient access on cross-reference entity",
  "type": "System.DmlException",
  "status": 500,
  "stack": "Class.DxCPQ.SaveDocumentTemplatesection.saveData: line 281, column 1",
  "ids": { "templateId": "a01..." },
  "at": "2026-12-08T15:24:01.000Z"
}
```

In an installed package Salesforce may hide the stack from the customer; the message, action and ids remain.

Rules: every Apex call has a `catch`; every `catch` either calls `logError` or has a one-line comment saying why silence is right; a toast for anything the
user asked for; no `console.log` in shipped code (a lint rule, `no-console` allowing `error` and `warn`, keeps it so).

### Apex: one pattern

```java
// LogHandler: one method, never throws, truncates each field, records type and stack
LogHandler.error('SaveDocumentTemplatesection.saveData', recordId, ex, 'optional context: ids only');

// in an @AuraEnabled method
} catch (Exception ex) {
    LogHandler.error('Class.method', recordId, ex, null);
    throw LogHandler.toUser('The section could not be saved.', ex);   // AuraHandledException with message set
}
```

To keep the row when the method then throws (E1), `LogHandler.error` publishes a platform event set to **publish immediately**, and a small trigger writes the
`TransactionLog__c` row. This needs one new platform event in the package. It should be proven first, including from the PDF page. The alternative, returning
an error object instead of throwing, changes the signature of many methods.

`LogData__c` holds the message, `LogMessage__c` the type, stack and context, `RecordId__c` the record, `Process_Name__c` `Class.method`. Existing
`createLog` stays for compatibility.

## Build plan

Small steps, each with tests, deploy and commit. Effort is working sessions of about half a day.

| Step | Content | Findings | Effort |
|---|---|---|---|
| 1 | Fix the logger: truncation, never throws, `error(...)` method; fix the empty catch | E5, E6, E12, E17, E18 | 0.5 |
| 2 | Log survives rollback (platform event), then switch the six log-then-throw places | E1 | 1 |
| 3 | PDF generation: no silent or half-made PDFs; job finalizer | E2, E4 (E3 after decision 2) | 1–1.5 |
| 4 | `c/dxError` helper; header, footer, rules, delete and image paths first; fix the component log calls | E7–E9, E20, E21 | 1 |
| 5 | Canvas: helper beside every toast, log rows in the canvas classes | E15, E16 | 0.5 |
| 6 | Classic components: remaining catches, remove debug output, lint rule, `errorCallback` | E10, E22, E23 | 1–1.5 |
| 7 | Apex entry points: `try` and the standard message, replace `return null` where the screen can handle an error | E11, E13, E14, E19 | 1.5 |

Steps 1 to 4 give most of the value. Step 7 changes what many screens receive on failure, so it needs the most testing.

## Decisions for the owner

1. **Platform event for logging** (a new item in the package): yes or no? Without it, some failures cannot be logged.
2. **Flow and Apex callers:** should a failed generation raise a fault (existing customer flows would then take their fault path or fail where today they
   continue), or should we add a new action that returns success and a message and leave the current one as it is? Recommended: the new action; a released
   package cannot change the existing method's signature.
3. **Half-made documents** (E2): stop the whole PDF, or make it with a visible note? Recommended: stop it for automation and email, show the note on screen.
4. Should old log rows be deleted automatically, and after how long?

## Not covered

- No failure was provoked in the org or the browser; behaviour is read from the code and platform rules, except the log rows and F35 mentioned above.
- Test classes, the Visualforce page markup, static resources and Flow definitions were not audited.
- Component counts come from a text scan; only the samples named were read line by line.
- `DxcCanvasLayoutController` and `DxcChartPocFlow` were checked only for catch blocks and log calls.
- What a subscriber org shows for unhandled errors from the installed package was not tested.

## Owner decisions, 2026-12-08

| Question | Decision |
|---|---|
| Platform event so logs survive a rollback | **Not now. Open item for future scope.** Do not add one |
| How Flow learns that a PDF failed | New action returning success and a message; existing action unchanged |
| Part of a document fails | Stop it for automation and email; show a visible note on screen |
| Old log rows | Delete automatically after an age the customer chooses; default 90 days |

Build steps 1 to 4, starting after the current UI test round.

Without a platform event, a log survives only if the failing transaction is not rolled back or the row is written by a later one. So: the new Flow action and other
entry points that can return a failure do so instead of throwing; components record a failed Apex call with a second call; background jobs use a transaction finalizer.
Failures that must throw in a global method will still leave no row.
