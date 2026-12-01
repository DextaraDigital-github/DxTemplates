// SPIKE 4b: the exact CSS shape Portwood generates (DocGenFontService.faceCss + inline binding), plus other candidates for the difference: family name = the font's own name,
// absolute org URL, and a file linked to a record. Same File as spike 4.
Id acc = [SELECT Id FROM Account ORDER BY CreatedDate DESC LIMIT 1].Id;
ContentVersion v = [SELECT Id, ContentDocumentId FROM ContentVersion WHERE Title = 'ZZSpikeFont' AND IsLatest = true ORDER BY CreatedDate DESC LIMIT 1];
if ([SELECT COUNT() FROM ContentDocumentLink WHERE ContentDocumentId = :v.ContentDocumentId AND LinkedEntityId = :acc] == 0) {
    insert new ContentDocumentLink(ContentDocumentId = v.ContentDocumentId, LinkedEntityId = acc, ShareType = 'V');
    System.debug('SPIKE4B linked the file to the account; run again to test with the link committed');
}
String rel = '/sfc/servlet.shepherd/version/download/' + v.Id + '?font.ttf';
String abso = URL.getOrgDomainUrl().toExternalForm() + rel;
List<List<String>> variants = new List<List<String>>{
    new List<String>{ 'g portwood shape, relative', rel, 'ZZFont' },
    new List<String>{ 'h portwood shape, absolute org URL', abso, 'ZZFont' },
    new List<String>{ 'j portwood shape, family = own name', rel, 'Liberation Sans' }
};
List<Attachment> out = new List<Attachment>();
for (List<String> x : variants) {
    String face = '@font-face{font-family:"' + x[2] + '";src:url("' + x[1] + '");font-weight:400;font-style:normal;-fs-pdf-font-embed:embed;-fs-pdf-font-encoding:Identity-H;}';
    String html = '<html><head><style>@page { size: A4; margin: 40px; }</style><style>' + face + '</style></head><body>'
        + '<p style="font-family:\'' + x[2] + '\' !important;font-weight:400 !important;font-style:normal !important;font-size:22px;">Custom font: The quick brown fox 0123456789</p>'
        + '<p style="font-family:Courier;">Reference line in Courier</p></body></html>';
    try {
        Blob pdf = Blob.toPdf(html);
        String hex = EncodingUtil.convertToHex(pdf);
        System.debug('SPIKE4B ' + x[0] + ' : embedded=' + hex.contains('4c696265726174696f6e53616e73') + ' bytes=' + pdf.size());
        out.add(new Attachment(Name = 'spike4 ' + x[0].left(1) + '.pdf', ParentId = acc, Body = pdf));
    } catch (Exception e) { System.debug('SPIKE4B ' + x[0] + ' : FAILED ' + e.getMessage()); }
}
insert out;
