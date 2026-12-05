// Step 1: use the canvas server preview pipeline on the actual ZZ Nest Test template and Datamatics.
// The persisted-section newPage values are passed through as the canvas flow does; the controller only
// applies that flag to unsaved text blocks, which this matrix intentionally does not create.
String templateName = 'ZZ Nest Test';
Account account = [SELECT Id FROM Account WHERE Name = 'Datamatics' LIMIT 1];
Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = :templateName LIMIT 1].Id;
DxCPQ.DxcCanvasController.CanvasData data = DxCPQ.DxcCanvasController.getCanvas(templateId);
List<Object> blocks = new List<Object>();
List<Object> pinned = new List<Object>();
for (DxCPQ.DxcCanvasController.SectionInfo section : data.sections) {
    if (section.type == 'Header' || section.type == 'Footer') { continue; }
    blocks.add(new Map<String, Object>{
        'key' => section.id,
        'sectionId' => section.id,
        'text' => null,
        'newPage' => section.newPage
    });
    if (section.name == 'ZZ Nest Pinned Child') {
        pinned.add(new Map<String, Object>{
            'attach' => 'section',
            'blockKey' => section.id,
            'xMm' => 20,
            'yMm' => 1,
            'widthMm' => 40,
            'heightMm' => 8,
            'text' => 'NEST_PIN_SHOULD_BE_SKIPPED',
            'imageId' => null
        });
    }
}
String payload = JSON.serialize(new Map<String, Object>{ 'blocks' => blocks, 'pinned' => pinned });
System.debug('ZZ_NEST_DOCUMENT ' + DxCPQ.DxcCanvasController.createPreview(templateId, account.Id, payload));
