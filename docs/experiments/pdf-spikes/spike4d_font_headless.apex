// SPIKE 4d: custom fonts where the product really renders: (r) Blob.toPdf inside a Queueable (headless generation), regular and bold faces from static resources;
// (s) the Visualforce PDF engine (page zzFontSpikeVf, deploy to a test org only). Results are Attachments on the newest Account.
public class RenderJob implements Queueable {
    Id acc;
    public RenderJob(Id acc) { this.acc = acc; }
    public void execute(QueueableContext c) {
        String fs = '-fs-pdf-font-embed:embed;-fs-pdf-font-encoding:Identity-H;';
        String html = '<html><head><style>@page { size: A4; margin: 40px; }'
            + ' @font-face{font-family:"Liberation Sans";src:url("/resource/ZZSpikeFont?font.ttf");' + fs + '}'
            + ' @font-face{font-family:"Liberation Sans";font-weight:bold;src:url("/resource/ZZSpikeFontBold?font.ttf");' + fs + '}'
            + ' p.zz { font-family: "Liberation Sans"; font-size: 22px; }</style></head><body><p class="zz">Custom font: The quick brown fox 0123456789</p><p class="zz"><b>Bold custom font 0123456789</b></p></body></html>';
        insert new Attachment(Name = 'spike4 r.pdf', ParentId = acc, Body = Blob.toPdf(html));
    }
}
Id acc = [SELECT Id FROM Account ORDER BY CreatedDate DESC LIMIT 1].Id;
PageReference vf = new PageReference('/apex/zzFontSpikeVf');
Blob vfPdf = vf.getContentAsPDF();
insert new Attachment(Name = 'spike4 s.pdf', ParentId = acc, Body = vfPdf);
System.debug('SPIKE4D vf bytes=' + vfPdf.size() + ' embedded=' + EncodingUtil.convertToHex(vfPdf).contains('4c696265726174696f6e53616e73'));
System.enqueueJob(new RenderJob(acc));
System.debug('SPIKE4D queued');
