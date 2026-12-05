// Create the PDF document record for the realistic quoted-attribute Header/Footer test.
String templateName = 'ZZ Nest Other';
Account account = [SELECT Id FROM Account WHERE Name = 'Datamatics' LIMIT 1];
Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = :templateName LIMIT 1].Id;
DxCPQ.DxcCanvasController.CanvasData data = DxCPQ.DxcCanvasController.getCanvas(templateId);
List<Object> blocks = new List<Object>();
for (DxCPQ.DxcCanvasController.SectionInfo section : data.sections) {
    if (section.type == 'Header' || section.type == 'Footer') { continue; }
    blocks.add(new Map<String, Object>{
        'key' => section.id,
        'sectionId' => section.id,
        'text' => null,
        'newPage' => section.newPage
    });
}
String payload = JSON.serialize(new Map<String, Object>{ 'blocks' => blocks, 'pinned' => new List<Object>() });
System.debug('ZZ_NEST_QUOTED_DOCUMENT ' + DxCPQ.DxcCanvasController.createPreview(templateId, account.Id, payload));
