// Invokes headless PDF generation through the Flow 'ZZ_Generate_PDF_Flow' (which calls DxCPQ__DxGeneratePdfAction)
// on 'ZZ Alpha Project' using 'ZZ Heavy Project Template'.
// Run in its own anonymous Apex transaction to keep SOQL/CPU budgets dedicated to the heavy template.

ZZ_Project__c project = [SELECT Id, Name FROM ZZ_Project__c WHERE Name = 'ZZ Alpha Project' LIMIT 1];
DxCPQ__Document_Template__c projTpl = [
    SELECT Id, Name FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Heavy Project Template' LIMIT 1
];
FlowDefinitionView fv = [
    SELECT ApiName, NamespacePrefix
    FROM FlowDefinitionView
    WHERE ApiName = 'ZZ_Generate_PDF_Flow' AND IsActive = true
    LIMIT 1
];

Map<String, Object> flowInputs = new Map<String, Object>{
    'recordId' => String.valueOf(project.Id),
    'templateId' => String.valueOf(projTpl.Id),
    'documentName' => 'ZZ Heavy Project Flow Output',
    'docOrientation' => 'Portrait',
    'docSize' => 'A4',
    'multiplePdf' => false
};

Flow.Interview flowRun = String.isBlank(fv.NamespacePrefix)
    ? Flow.Interview.createInterview('', fv.ApiName, flowInputs)
    : Flow.Interview.createInterview(fv.NamespacePrefix, fv.ApiName, flowInputs);
flowRun.start();

Boolean ok = (Boolean) flowRun.getVariableValue('isSuccess');
String msg = (String) flowRun.getVariableValue('message');
System.debug('ZZ_Generate_PDF_Flow result: isSuccess=' + ok + ', message=' + msg);
System.assertEquals(true, ok, 'Expected Flow PDF generation to succeed: ' + msg);
