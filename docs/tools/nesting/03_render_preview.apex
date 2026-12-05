// Step 2: render the saved preview in its own Apex transaction and save a throwaway Attachment on Datamatics.
Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Nest Test' LIMIT 1].Id;
DxCPQ__Document__c document = [
    SELECT Id FROM DxCPQ__Document__c
    WHERE DxCPQ__Document_Template__c = :templateId
    ORDER BY CreatedDate DESC LIMIT 1
];
Account account = [SELECT Id FROM Account WHERE Name = 'Datamatics' LIMIT 1];
Blob pdf = EncodingUtil.base64Decode(DxCPQ.DxcCanvasController.renderPreview(document.Id));
Attachment attachment = new Attachment(
    Name = 'ZZ Nest Test ' + document.Id + '.pdf',
    ParentId = account.Id,
    Body = pdf,
    ContentType = 'application/pdf'
);
insert attachment;
System.debug('ZZ_NEST_ATTACHMENT ' + attachment.Id + ' bytes=' + pdf.size());
