// SPIKE 4 (test pack, not part of the package): custom fonts in Blob.toPdf during headless generation (a Queueable), regular and bold faces from static resources
// ZZSpikeFont / ZZSpikeFontBold. The two conditions: the URL ends with ?font.ttf and the CSS family is the font's own name. Result: Attachment 'spike4 r.pdf'.
public with sharing class ZZFontJob implements Queueable {
    private Id parentId;
    public ZZFontJob(Id parentId) { this.parentId = parentId; }
    public void execute(QueueableContext context) {
        String fs = '-fs-pdf-font-embed:embed;-fs-pdf-font-encoding:Identity-H;';
        String html = '<html><head><style>@page { size: A4; margin: 40px; }'
            + ' @font-face{font-family:"Liberation Sans";src:url("/resource/ZZSpikeFont?font.ttf");' + fs + '}'
            + ' @font-face{font-family:"Liberation Sans";font-weight:bold;src:url("/resource/ZZSpikeFontBold?font.ttf");' + fs + '}'
            + ' p.zz { font-family: "Liberation Sans"; font-size: 22px; }</style></head><body><p class="zz">Custom font: The quick brown fox 0123456789</p><p class="zz"><b>Bold custom font 0123456789</b></p></body></html>';
        insert new Attachment(Name = 'spike4 r.pdf', ParentId = parentId, Body = Blob.toPdf(html));
    }
}
