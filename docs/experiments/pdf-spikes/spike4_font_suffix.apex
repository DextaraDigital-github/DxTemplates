// SPIKE 4: custom TrueType fonts in Blob.toPdf. Spike 1 failed with the same URL forms WITHOUT a file-name ending. The open-source package Portwood appends "?font.ttf" to the
// URL because the PDF library (iText) recognises a font by how the URL ends. This tests that, for a Salesforce File and for a static resource, with and without the -fs- properties.
// Needs: a File titled ZZSpikeFont (a .ttf, committed in an EARLIER transaction) and a static resource ZZSpikeFont with the same bytes. Result: Attachments on the Account + log lines.
Id acc = [SELECT Id FROM Account ORDER BY CreatedDate DESC LIMIT 1].Id;
String cv = [SELECT Id FROM ContentVersion WHERE Title = 'ZZSpikeFont' AND IsLatest = true ORDER BY CreatedDate DESC LIMIT 1].Id;
String stamp = String.valueOf([SELECT SystemModstamp FROM StaticResource WHERE Name = 'ZZSpikeFont' LIMIT 1].SystemModstamp.getTime());
String fs = ' -fs-pdf-font-embed: embed; -fs-pdf-font-encoding: Identity-H;';
String file = '/sfc/servlet.shepherd/version/download/' + cv;
List<List<String>> variants = new List<List<String>>{
    new List<String>{ 'a file, no ending (spike 1 form)', file, fs },
    new List<String>{ 'b file + ?font.ttf', file + '?font.ttf', fs },
    new List<String>{ 'c file + ?font.ttf, no -fs- properties', file + '?font.ttf', '' },
    new List<String>{ 'd static resource + ?font.ttf', '/resource/ZZSpikeFont?font.ttf', fs },
    new List<String>{ 'e static resource with timestamp + ?font.ttf', '/resource/' + stamp + '/ZZSpikeFont?font.ttf', fs },
    new List<String>{ 'f static resource, no ending', '/resource/ZZSpikeFont', fs }
};
List<Attachment> out = new List<Attachment>();
for (List<String> v : variants) {
    String html = '<html><head><style>@page { size: A4; margin: 40px; } @font-face { font-family: "ZZFont"; src: url("' + v[1] + '");' + v[2] + ' } p.zz { font-family: "ZZFont"; font-size: 22px; } p.base { font-family: Courier; font-size: 14px; }</style></head>'
        + '<body><p class="zz">Custom font: The quick brown fox 0123456789 éàü Ω Привет</p><p class="base">Reference line in Courier</p></body></html>';
    try {
        Blob pdf = Blob.toPdf(html);
        String hex = EncodingUtil.convertToHex(pdf);
        Boolean embedded = hex.contains('4c696265726174696f6e53616e73');   // "LiberationSans" (the font's name inside the PDF)
        System.debug('SPIKE4 ' + v[0] + ' : embedded=' + embedded + ' bytes=' + pdf.size());
        out.add(new Attachment(Name = 'spike4 ' + v[0].left(1) + '.pdf', ParentId = acc, Body = pdf));
    } catch (Exception e) { System.debug('SPIKE4 ' + v[0] + ' : FAILED ' + e.getMessage()); }
}
insert out;
