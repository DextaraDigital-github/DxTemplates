// Canvas spike: where does the PDF engine put left/top of a pinned box? Page margins are deliberately unusual (left 30mm, top 25mm) so the
// origin shows in the numbers. A: absolute with no positioned parent. B: fixed. C: absolute inside a zero-height relative box at the start of the body.
// Run: sf apex run --file ... -o <canvas dev org>, then download the Attachment and measure the text positions.
String box = 'left:50mm; width:40mm;';
String html = '<html><head><style>@page { size: A4; margin: 25mm 10mm 15mm 30mm; } body { margin: 0; } p { margin: 0; }</style></head><body>'
    + '<div style="position:relative; height:0;"><div style="position:absolute; ' + box + ' top:60mm;">CWRAPPED</div></div>'
    + '<div style="position:absolute; ' + box + ' top:20mm;">ABARE</div>'
    + '<div style="position:fixed; ' + box + ' top:40mm;">BFIXED</div>'
    + '<p>BODYSTART</p><div style="page-break-before:always;"><p>PAGETWO</p></div></body></html>';
Attachment a = new Attachment(Name = 'pin-origin.pdf', ParentId = [SELECT Id FROM Account WHERE Name = 'Datamatics' LIMIT 1].Id, Body = Blob.toPdf(html));
insert a;
System.debug('PINORIGIN ' + a.Id);
