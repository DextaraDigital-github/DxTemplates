// SPIKE 4c: which conditions are really needed? CSS family = the font's own internal name ("Liberation Sans"). Varies: URL ending, -fs- properties, File or static resource,
// quoted/unquoted use, non-Latin text, and the same render inside a Queueable (headless generation). Same File / static resource as spike 4.
Id acc = [SELECT Id FROM Account ORDER BY CreatedDate DESC LIMIT 1].Id;
String cv = [SELECT Id FROM ContentVersion WHERE Title = 'ZZSpikeFont' AND IsLatest = true ORDER BY CreatedDate DESC LIMIT 1].Id;
String stamp = String.valueOf([SELECT SystemModstamp FROM StaticResource WHERE Name = 'ZZSpikeFont' LIMIT 1].SystemModstamp.getTime());
String file = '/sfc/servlet.shepherd/version/download/' + cv;
String fs = '-fs-pdf-font-embed:embed;-fs-pdf-font-encoding:Identity-H;';
String page(String url, String props, String text) {
    return '<html><head><style>@page { size: A4; margin: 40px; } @font-face{font-family:"Liberation Sans";src:url("' + url + '");' + props + '} p.zz { font-family: "Liberation Sans"; font-size: 22px; }</style></head>'
        + '<body><p class="zz">' + text + '</p><p style="font-family:Courier;">Reference line in Courier</p></body></html>';
}
Boolean embedded(Blob pdf) { return EncodingUtil.convertToHex(pdf).contains('4c696265726174696f6e53616e73'); }
String latin = 'The quick brown fox 0123456789';
String other = 'Greek Ω αβγ, Cyrillic Привет, accents éàüñ, euro €';
List<List<String>> variants = new List<List<String>>{
    new List<String>{ 'k file + ?font.ttf + fs', file + '?font.ttf', fs, latin },
    new List<String>{ 'l file, no ending, + fs', file, fs, latin },
    new List<String>{ 'm file + ?font.ttf, no fs', file + '?font.ttf', '', latin },
    new List<String>{ 'n static resource + ?font.ttf + fs', '/resource/ZZSpikeFont?font.ttf', fs, latin },
    new List<String>{ 'o static resource (timestamp) + ?font.ttf + fs', '/resource/' + stamp + '/ZZSpikeFont?font.ttf', fs, latin },
    new List<String>{ 'p static resource, no ending, + fs', '/resource/ZZSpikeFont', fs, latin },
    new List<String>{ 'q file, non-Latin text', file + '?font.ttf', fs, other }
};
List<Attachment> out = new List<Attachment>();
for (List<String> x : variants) {
    try {
        Blob pdf = Blob.toPdf(page(x[1], x[2], x[3]));
        System.debug('SPIKE4C ' + x[0] + ' : embedded=' + embedded(pdf) + ' bytes=' + pdf.size());
        out.add(new Attachment(Name = 'spike4 ' + x[0].left(1) + '.pdf', ParentId = acc, Body = pdf));
    } catch (Exception e) { System.debug('SPIKE4C ' + x[0] + ' : FAILED ' + e.getMessage()); }
}
insert out;
