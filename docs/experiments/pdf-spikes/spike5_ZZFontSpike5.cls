// SPIKE 5 (throwaway, test org only): renders PDFs with custom fonts from inside a (namespaced-org) class. Fonts are Files titled ZZF5_* or the static resources ZZF5Reg / ZZF5Bold.
public with sharing class ZZFontSpike5 {
    public static final String FS = '-fs-pdf-font-embed:embed;-fs-pdf-font-encoding:Identity-H;';
    public static Map<String, Id> ids() {
        Map<String, Id> m = new Map<String, Id>();
        for (ContentVersion cv : [SELECT Id, Title FROM ContentVersion WHERE Title LIKE 'ZZF5%' AND IsLatest = true]) { if (cv.Title.startsWith('ZZF5_')) { m.put(cv.Title.replace('ZZF5_', ''), cv.Id); } }
        return m;
    }
    public static String fileUrl(Id cvId) { return '/sfc/servlet.shepherd/version/download/' + cvId + '?font.ttf'; }
    public static String face(String fam, String weight, String style, String url) {
        return '@font-face{font-family:"' + fam + '";font-weight:' + weight + ';font-style:' + style + ';src:url("' + url + '");' + FS + '}';
    }
    public static String page(String css, String body) {
        return '<html><head><style>@page{size:A4;margin:40px;} body{font-family:"Liberation Sans";font-size:18px;} ' + css + '</style></head><body>' + body + '</body></html>';
    }
    // returns a one-line result. save = store the PDF as ContentVersion ZZF5_pdf_<label> for offline inspection
    public static String render(String label, String css, String body, Boolean save) {
        String html = page(css, body);
        Long t0 = System.currentTimeMillis(); Integer cpu0 = Limits.getCpuTime(); Integer heap0 = Limits.getHeapSize();
        String err = '';
        Blob pdf;
        try { pdf = Blob.toPdf(html); } catch (Exception e) { err = ' ERROR ' + e.getTypeName() + ': ' + e.getMessage(); }
        Integer cpu = Limits.getCpuTime() - cpu0; Long wall = System.currentTimeMillis() - t0;
        Integer heapAfter = Limits.getHeapSize();
        String r = 'SPIKE5 ' + label + ' cpuMs=' + cpu + ' wallMs=' + wall + ' heapBefore=' + heap0 + ' heapAfter=' + heapAfter + ' maxHeap=' + Limits.getLimitHeapSize();
        if (pdf != null) {
            r += ' bytes=' + pdf.size();
            if (pdf.size() < 400000) { r += ' FontFile2=' + (EncodingUtil.convertToHex(pdf).split('466f6e7446696c6532').size() - 1); }
            if (save) { insert new ContentVersion(Title = 'ZZF5_pdf_' + label, PathOnClient = 'zzf5_' + label + '.pdf', VersionData = pdf); }
        }
        return r + err;
    }
    public class Job implements Queueable {
        String label; String css; String body;
        public Job(String label, String css, String body) { this.label = label; this.css = css; this.body = body; }
        public void execute(QueueableContext c) {
            insert new ContentVersion(Title = 'ZZF5_log_' + label, PathOnClient = 'log.txt', VersionData = Blob.valueOf('ASYNC ' + render(label, css, body, true)));
        }
    }
}
