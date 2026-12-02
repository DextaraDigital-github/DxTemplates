# How to Capture Golden Table Fixtures from `dxtemplates-canvas-30d`

Run these commands from the repository root to query real `Table` sections from the dev org and save them into `canvas/main/default/lwc/dxcTableEditor/__tests__/fixtures/`.

## 1. Query "ZZ Canvas Edit Test" (Submitted By, Project Timeline, Budget)

```powershell
sf data query -o dxtemplates-canvas-30d --json -q "SELECT Id, Name, DxCPQ__Sequence__c, DxCPQ__New_Page__c, DxCPQ__Section_Content__c, DxCPQ__Section_Details__c FROM DxCPQ__Document_Template_Section__c WHERE DxCPQ__Document_Template__r.Name = 'ZZ Canvas Edit Test' AND DxCPQ__Type__c = 'Table' ORDER BY DxCPQ__Sequence__c" > canvas/main/default/lwc/dxcTableEditor/__tests__/fixtures/zz-canvas-edit-test.json
```

## 2. Query "Grant Proposal" Table Sections

```powershell
sf data query -o dxtemplates-canvas-30d --json -q "SELECT Id, Name, DxCPQ__Sequence__c, DxCPQ__New_Page__c, DxCPQ__Section_Content__c, DxCPQ__Section_Details__c FROM DxCPQ__Document_Template_Section__c WHERE DxCPQ__Document_Template__r.Name = 'Grant Proposal' AND DxCPQ__Type__c = 'Table' ORDER BY DxCPQ__Sequence__c" > canvas/main/default/lwc/dxcTableEditor/__tests__/fixtures/grant-proposal.json
```

## 3. Discover Other Table Sections with Merges, Headers, and Borders

```powershell
sf data query -o dxtemplates-canvas-30d --json -q "SELECT Id, Name, DxCPQ__Document_Template__r.Name, DxCPQ__Sequence__c, DxCPQ__New_Page__c, DxCPQ__Section_Content__c, DxCPQ__Section_Details__c FROM DxCPQ__Document_Template_Section__c WHERE DxCPQ__Type__c = 'Table' ORDER BY DxCPQ__Document_Template__r.Name, DxCPQ__Sequence__c" > canvas/main/default/lwc/dxcTableEditor/__tests__/fixtures/all-org-tables.json
```

Look in `all-org-tables.json` for records whose `DxCPQ__Section_Content__c` contains `colspan`, `rowspan`, `<thead>`, and `border:` and extract individual `{ contentHtml, detailsJson }` fixtures if needed.
