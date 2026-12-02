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

## Not tried yet
- The merge field picker in the browser: Context editor, table cell ("Add Merge Field"), header and footer editors (insert at the caret, double insert bug C-D4 was fixed earlier, U-C5 inserts at the end only).
- Merge fields in Related Objects section headings, in clauses, in pinned items and text blocks in the real PDF (pins and text blocks are covered by Apex tests of the canvas).
- A null value (empty field), a value with `&`, `<` or quotes, a very long value, multi-line text area, checkbox (true/false text), picklist label vs API value, percent, formulas, lookup to a deleted record, a merge field on a parent of a parent (`{!Opportunity.Account.Owner.Name}`).
- Translations of merge text (RL-3, RL-4 open).
