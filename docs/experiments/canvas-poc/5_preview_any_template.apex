// Canvas PoC check without a browser: makes the PDF of ANY template through the canvas server code, with the blocks in the template's own order and no pins,
// and keeps it as an Attachment on the Account. Two runs (saving the document and printing it cannot happen in one transaction):
//   1. documentId = null  -> prints "TEMPLATEDOC <id>"
//   2. put that id into documentId and run again -> prints "TEMPLATEPDF <attachment id>"; download it and read its text.
String templateName = 'ZZ Canvas Edit Test';
String accountName = 'Datamatics';
String documentId = null;
Account account = [SELECT Id FROM Account WHERE Name = :accountName LIMIT 1];
if (documentId == null) {
    Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = :templateName LIMIT 1].Id;
    DxCPQ.DxcCanvasController.CanvasData data = DxCPQ.DxcCanvasController.getCanvas(templateId);
    List<Object> blocks = new List<Object>();
    for (DxCPQ.DxcCanvasController.SectionInfo s : data.sections) {
        if (s.type == 'Header' || s.type == 'Footer') { continue; }
        blocks.add(new Map<String, Object>{ 'key' => s.id, 'sectionId' => s.id, 'text' => null, 'newPage' => false });
    }
    String payload = JSON.serialize(new Map<String, Object>{ 'blocks' => blocks, 'pinned' => new List<Object>() });
    System.debug('TEMPLATEDOC ' + DxCPQ.DxcCanvasController.createPreview(templateId, account.Id, payload));
} else {
    Blob pdf = EncodingUtil.base64Decode(DxCPQ.DxcCanvasController.renderPreview(documentId));
    Attachment a = new Attachment(Name = 'canvas-template-preview.pdf', ParentId = account.Id, Body = pdf);
    insert a;
    System.debug('TEMPLATEPDF ' + a.Id + ' bytes=' + pdf.size());
}
