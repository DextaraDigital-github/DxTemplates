// Canvas PoC check, step 2: renders the Document__c of step 1 through the canvas server code and keeps the PDF as an Attachment on the Account.
// Replace the id below with the one printed by step 1.
String documentId = 'a03h9000004nRAZAA2';
Blob pdf = EncodingUtil.base64Decode(DxCPQ.DxcCanvasController.renderPreview(documentId));
Attachment a = new Attachment(Name = 'canvas-preview.pdf', ParentId = [SELECT Id FROM Account WHERE Name = 'Datamatics' LIMIT 1].Id, Body = pdf);
insert a;
System.debug('CANVASPDF ' + a.Id + ' bytes=' + pdf.size());
