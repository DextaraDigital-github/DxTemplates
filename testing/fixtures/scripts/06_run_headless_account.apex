// Invokes headless PDF generation from Apex using DxCPQ.documentAutomationController.generateDocument:
//   1) Single-record PDF on 'ZZ Acme Corp' using 'ZZ Heavy Account Template' (Attachment on Account)
//   2) Multi-record combined PDF across 3 'ZZ ...' Accounts using 'ZZ Flow Account Template' (Salesforce File)
// Run in its own anonymous Apex transaction to keep SOQL/CPU budgets dedicated to the heavy template.

Account acme = [SELECT Id, Name FROM Account WHERE Name = 'ZZ Acme Corp' LIMIT 1];
List<Account> allAccounts = [SELECT Id, Name FROM Account WHERE Name IN ('ZZ Acme Corp', 'ZZ Beta Holdings', 'ZZ Gamma Global') ORDER BY Name];

DxCPQ__Document_Template__c heavyTpl = [
    SELECT Id, Name FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Heavy Account Template' LIMIT 1
];
DxCPQ__Document_Template__c flowTpl = [
    SELECT Id, Name FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Flow Account Template' LIMIT 1
];

// 1. Single-record headless generation (Apex API)
DxCPQ.documentAutomationController.generateDocument(
    heavyTpl.Id,
    new List<String>{ acme.Id },
    'ZZ Heavy Account Output'
);

// 2. Multi-record combined PDF (Flow placeholder template across 3 Accounts)
List<String> accIds = new List<String>();
for (Account a : allAccounts) {
    accIds.add(a.Id);
}
DxCPQ.documentAutomationController.generateDocument(
    flowTpl.Id,
    accIds,
    'ZZ Flow Combined Accounts'
);

System.debug('Queued Account headless PDF jobs (single + multi-record). Check Attachments/Files on ZZ Acme Corp and DxCPQ__TransactionLog__c.');
