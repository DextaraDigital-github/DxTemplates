// Invokes headless PDF generation from Apex using DxCPQ.DxGeneratePdfAction (with DxCPQ.documentAutomationController.recordParameters)
// on 'ZZ Opp 001' with 'ZZ Heavy Opportunity Template' (Letter Landscape).
// Run in its own anonymous Apex transaction to keep SOQL/CPU budgets dedicated to the heavy template.

Opportunity opp = [SELECT Id, Name FROM Opportunity WHERE Name = 'ZZ Opp 001' LIMIT 1];
DxCPQ__Document_Template__c oppTpl = [
    SELECT Id, Name FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Heavy Opportunity Template' LIMIT 1
];

DxCPQ.documentAutomationController.recordParameters params = new DxCPQ.documentAutomationController.recordParameters();
params.recordId = opp.Id;
params.templateId = oppTpl.Id;
params.documentName = 'ZZ Heavy Opportunity Output';
params.docOrientation = 'Landscape';
params.docSize = 'Letter';
params.multiplePdf = false;

List<DxCPQ.DxGeneratePdfAction.Result> results = DxCPQ.DxGeneratePdfAction.generate(
    new List<DxCPQ.documentAutomationController.recordParameters>{ params }
);
System.debug('DxGeneratePdfAction result: isSuccess=' + results[0].isSuccess + ', message=' + results[0].message);
System.assertEquals(true, results[0].isSuccess, 'Expected headless generation to queue cleanly: ' + results[0].message);
