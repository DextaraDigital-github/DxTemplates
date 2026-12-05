// Save the canvas preview document; render it in a separate transaction with 03_render_preview.apex.
DxCPQ__Document_Template__c template = [
    SELECT Id FROM DxCPQ__Document_Template__c
    WHERE Name = 'ZZ Dyn Test' AND DxCPQ__Description__c = 'ZZ Dyn disposable dynamic rows PDF verification'
    LIMIT 1
];
Account parent = [SELECT Id FROM Account WHERE Name = 'ZZ Dyn Test' AND CreatedById = :UserInfo.getUserId() LIMIT 1];
DxCPQ.DxcCanvasController.CanvasData data = DxCPQ.DxcCanvasController.getCanvas(template.Id);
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
System.debug('ZZ_DYN_DOCUMENT ' + DxCPQ.DxcCanvasController.createPreview(template.Id, parent.Id, payload));
