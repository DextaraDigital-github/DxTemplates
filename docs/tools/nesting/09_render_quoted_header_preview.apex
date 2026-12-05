// Render the realistic Header/Footer case. A render exception is the expected finding if raw table
// attributes have made the Header/Footer JSON invalid; do not disguise that as a successful PDF.
Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Nest Other' LIMIT 1].Id;
DxCPQ__Document__c document = [
    SELECT Id FROM DxCPQ__Document__c
    WHERE DxCPQ__Document_Template__c = :templateId
    ORDER BY CreatedDate DESC LIMIT 1
];
Account account = [SELECT Id FROM Account WHERE Name = 'Datamatics' LIMIT 1];
try {
    Blob pdf = EncodingUtil.base64Decode(DxCPQ.DxcCanvasController.renderPreview(document.Id));
    Attachment attachment = new Attachment(
        Name = 'ZZ Nest Quoted Bands ' + document.Id + '.pdf',
        ParentId = account.Id,
        Body = pdf,
        ContentType = 'application/pdf'
    );
    insert attachment;
    System.debug('ZZ_NEST_QUOTED_ATTACHMENT ' + attachment.Id + ' bytes=' + pdf.size());
} catch (Exception ex) {
    System.debug('ZZ_NEST_QUOTED_RENDER_FAILED ' + ex.getTypeName() + ': ' + ex.getMessage());
    throw new IllegalArgumentException('Quoted Header/Footer table failed to render: ' + ex.getMessage());
}
