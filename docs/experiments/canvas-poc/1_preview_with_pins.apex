// Canvas PoC check without a browser: calls the canvas server code the screen calls, for the "Grant Proposal" sample template (several pages), with a new text block and one
// pinned item of each kind. Step 1 creates the Document__c; step 2 (2_render.apex) renders it. Run: sf apex run --file ... -o <canvas dev org>
Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'Grant Proposal' LIMIT 1].Id;
Id accountId = [SELECT Id FROM Account WHERE Name = 'Datamatics' LIMIT 1].Id;
DxCPQ.DxcCanvasController.CanvasData data = DxCPQ.DxcCanvasController.getCanvas(templateId);
List<Object> blocks = new List<Object>();
Integer n = 0;
String lastKey;
for (DxCPQ.DxcCanvasController.SectionInfo s : data.sections) {
    if (s.type == 'Header' || s.type == 'Footer') { continue; }
    n++; lastKey = 'b' + n;
    blocks.add(new Map<String, Object>{ 'key' => lastKey, 'sectionId' => s.id, 'text' => null, 'newPage' => false });
}
blocks.add(new Map<String, Object>{ 'key' => 'new', 'sectionId' => null, 'text' => 'NEWTEXT for {!Account.Name}', 'newPage' => false });
String payload = JSON.serialize(new Map<String, Object>{ 'blocks' => blocks, 'pinned' => new List<Object>{
    new Map<String, Object>{ 'key' => 'p1', 'text' => 'PINFIRST', 'xMm' => 120, 'yMm' => 5, 'widthMm' => 40, 'attach' => 'first', 'blockKey' => null },
    new Map<String, Object>{ 'key' => 'p2', 'text' => 'PINEVERY', 'xMm' => 150, 'yMm' => 200, 'widthMm' => 35, 'attach' => 'every', 'blockKey' => null },
    new Map<String, Object>{ 'key' => 'p3', 'text' => 'PINBLOCK', 'xMm' => 100, 'yMm' => 2, 'widthMm' => 40, 'attach' => 'section', 'blockKey' => lastKey }
} });
Id documentId = DxCPQ.DxcCanvasController.createPreview(templateId, accountId, payload);
System.debug('CANVASDOC ' + documentId + ' blocks=' + blocks.size());
