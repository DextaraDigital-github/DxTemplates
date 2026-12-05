// Render the ZZ Dyn Test preview in its own transaction and keep the PDF as an Attachment on its throwaway Account.
Id templateId = [
    SELECT Id FROM DxCPQ__Document_Template__c
    WHERE Name = 'ZZ Dyn Test' AND DxCPQ__Description__c = 'ZZ Dyn disposable dynamic rows PDF verification'
    LIMIT 1
].Id;
DxCPQ__Document__c document = [
    SELECT Id FROM DxCPQ__Document__c
    WHERE DxCPQ__Document_Template__c = :templateId
    ORDER BY CreatedDate DESC LIMIT 1
];
Account parent = [SELECT Id FROM Account WHERE Name = 'ZZ Dyn Test' AND CreatedById = :UserInfo.getUserId() LIMIT 1];
Blob pdf = EncodingUtil.base64Decode(DxCPQ.DxcCanvasController.renderPreview(document.Id));
Attachment attachment = new Attachment(
    Name = 'ZZ Dyn Test ' + document.Id + '.pdf',
    ParentId = parent.Id,
    Body = pdf,
    ContentType = 'application/pdf'
);
insert attachment;
System.debug('ZZ_DYN_ATTACHMENT ' + attachment.Id + ' bytes=' + pdf.size());
