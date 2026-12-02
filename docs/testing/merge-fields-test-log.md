# Merge fields test log (canvas dev org, 2026-12-02)

Method: server side, the same code the PDF uses. `docs/experiments/canvas-poc/6_merge_fields_check.apex` makes a preview document with text blocks that hold merge fields (`DxCPQ.DxcCanvasController.createPreview`), then the merged `Document_Body__c` / `Document_Content__c` is read. Record: Account "Datamatics" (Industry Technology, AnnualRevenue 125000000, Phone, 4200 employees, owner "User User", city Pune). Throwaway template "ZZ Canvas Edit Test".

## Results
| ID | What | Result |
|---|---|---|
| MF1 | `{!Account.Name}`, `Industry`, `Phone`, `NumberOfEmployees`, `Website`, `BillingCity` in a text block | Pass (values as stored) |
| MF2 | Related field `{!Account.Owner.Name}` | Pass ("User User") |
| MF3 | The same field twice in one text | Pass |
| MF4 | Header cell `HDR {!Account.Name} / {!Account.Owner.Name} / {!Account.Industry}` (stored `Document_Content__c`) | Pass |
| MF5 | Footer cell `FTR {!Account.Name} / {!Account.BillingCity}` | Pass (a Footer section had to be added to the template first) |
| MF6 | Table cell `Submitted by {!Account.Name} ({!Account.Owner.Name})` in a Table section | Pass |
| MF7 | Currency field `{!Account.AnnualRevenue}` | **Gap**: prints `125000000` (no currency symbol, no thousands separators, no decimals) |
| MF8 | Datetime field `{!Account.CreatedDate}` | **Gap**: prints `2026-12-01T18:25:09.000+0000` (raw ISO text), no locale or format |
| MF9 | Unknown field `{!Account.NoSuchField__c}`, other object `{!Contact.LastName}`, lowercase `{!account.name}`, spaces `{! Account.Name }` | Left as literal text in the document (the reader sees the braces). The lowercase object name is not resolved |
| MF10 | HTML typed in a canvas text block (`<b>{!Account.Name}</b>`) | Escaped (`&lt;b&gt;`): canvas text blocks are plain text, by design |
| MF11 | Caught exceptions logged for every merge: `DxCPQ__Document_Language__c` does not exist on Account (known RL-3); every unknown field also raises a caught query error | Known / noted |

## Round 2: parents and grandparents (standard lookups), same day
Script `docs/experiments/canvas-poc/7_merge_parent_chain.apex` builds its own chain ZZ Grand Co, ZZ Parent Co, ZZ Child Co (standard Parent link) and an Opportunity on the child, then merges text blocks.
| ID | What | Result |
|---|---|---|
| MP1 | Account: `Parent.Name`, `Parent.Parent.Name`, `Parent.Parent.Industry`, `Parent.Phone`, `Parent.Parent.Owner.Name` (four levels), `Parent.Owner.Profile.Name` | Pass |
| MP2 | Four levels up where nothing exists (`Parent.Parent.Parent.Name`) | Pass: empty text, no error |
| MP3 | Opportunity: own fields, `Account.Name`, `Account.Parent.Name`, `Account.Parent.Parent.Name`, `Account.Parent.Parent.Phone`, `Owner.Name`, `Account.Owner.Profile.Name` | Pass |
| MP4 | Opportunity `Amount` and `CloseDate` | Printed raw (`12345.67`, `2027-01-01`): same formatting gap as MF7 and MF8 |
| MP5 | Account `Owner.Manager.Name`, `Owner.UserRole.Name` | Empty because the test user has no manager and no role (data, not a failure) |
| MP6 | Custom fields and custom lookups (a custom field, a custom parent and a custom grandparent, mixed with standard ones) | **Not tested yet.** Two throwaway fields were deployed on Account (`docs/tools/org-seed/zzmerge`: ZZ_Custom__c and a self lookup ZZ_Parent__c) but a deployed field has no field level security, so no user or Apex can see it; granting it needs a permission set, which is a security change that needs the owner's OK |
| MP7 | Limits found: a template can only be related to Opportunity, Account, Case, Lead or Quote (restricted list), so merge tests on a custom object are not possible; the canvas preview needs a template with at least one section (it uses the first section as the anchor of the merge) | Noted |

## Round 3: a custom object as the main record
The owner pointed out that `Related To Type` accepts any object API name (an admin adds the value; it also works for managed package objects). The picklist value `DxCPQ__Document__c` (and `Contact`) was added in the dev org only (a deploy from a temp copy, not in the repo). Script: `docs/experiments/canvas-poc/8_merge_custom_object.apex` (template ZZ Merge Doc, record a Document__c whose template ZZ Canvas Lock Test has itself as parent).
| ID | What | Result |
|---|---|---|
| MC1 | Custom field on the record `{!DxCPQ__Document__c.DxCPQ__Document_Body__c}` | Pass |
| MC2 | Custom lookup parent `...DxCPQ__Document_Template__r.Name` and a custom field of the parent (`Related_To_Type__c`, `Description__c`) | Pass |
| MC3 | Custom parent to standard (`DxCPQ__Document_Template__r.Owner.Name`), standard lookup `CreatedBy.Name` | Pass |
| MC4 | **Custom grandparent through two custom lookups** (`DxCPQ__Document_Template__r.DxCPQ__Parent_Template__r.Name`, its custom field `Related_To_Type__c`, and its `Owner.Profile.Name`) | **Defect RL-11**: stays as literal `{!...}` text. Not caused by an invalid field in the same text (retested without it). The standard chain `Account.Parent.Parent.Owner.Name` (also two hops of the same lookup) works, so it is specific to this path |

## Not tried yet
- The merge field picker in the browser: Context editor, table cell ("Add Merge Field"), header and footer editors (insert at the caret, double insert bug C-D4 was fixed earlier, U-C5 inserts at the end only).
- Merge fields in Related Objects section headings, in clauses, in pinned items and text blocks in the real PDF (pins and text blocks are covered by Apex tests of the canvas).
- A null value (empty field), a value with `&`, `<` or quotes, a very long value, multi-line text area, checkbox (true/false text), picklist label vs API value, percent, formulas, lookup to a deleted record, a merge field on a parent of a parent (`{!Opportunity.Account.Owner.Name}`).
- Translations of merge text (RL-3, RL-4 open).
