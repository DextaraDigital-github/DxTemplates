// Isolate the New_Page__c checks: three small saved sections and text markers fit on one page
// unless the saved-section flag is applied. The embedded Table also has New_Page__c=true.
Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Nest Test' LIMIT 1].Id;
Account account = [SELECT Id FROM Account WHERE Name = 'Datamatics' LIMIT 1];
DxCPQ.DxcCanvasController.CanvasData data = DxCPQ.DxcCanvasController.getCanvas(templateId);
List<Object> blocks = new List<Object>{
    new Map<String, Object>{ 'key' => 'pageflag-before', 'sectionId' => null, 'text' => 'NEST_PAGEFLAG_BEFORE', 'newPage' => false }
};
for (DxCPQ.DxcCanvasController.SectionInfo section : data.sections) {
    if (section.name == 'ZZ Nest New Page Host' || section.name == 'ZZ Nest New Page Embed Host') {
        blocks.add(new Map<String, Object>{
            'key' => section.id,
            'sectionId' => section.id,
            'text' => null,
            'newPage' => section.newPage
        });
        blocks.add(new Map<String, Object>{
            'key' => 'pageflag-after-' + section.sequence,
            'sectionId' => null,
            'text' => 'NEST_PAGEFLAG_AFTER_' + section.sequence,
            'newPage' => false
        });
    }
}
String payload = JSON.serialize(new Map<String, Object>{ 'blocks' => blocks, 'pinned' => new List<Object>() });
System.debug('ZZ_NEST_PAGE_DOCUMENT ' + DxCPQ.DxcCanvasController.createPreview(templateId, account.Id, payload));
