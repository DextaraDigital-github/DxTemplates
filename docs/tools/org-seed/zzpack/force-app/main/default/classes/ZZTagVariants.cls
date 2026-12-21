// Experiment (tagged-PDF release update): prints one stored document through Blob.toPdf several times, each time with extra CSS added to the page,
// so table CSS variants can be compared on the old and on the new (tagged) PDF engine without redeploying the page.
public with sharing class ZZTagVariants {
    public static String htmlFor(String documentId, String size, String orientation) {
        PageReference page = new PageReference('/apex/DxCPQ__renderAsPdfLWC');
        page.getParameters().put('documentId', documentId);
        page.getParameters().put('selectedPageSize', size);
        page.getParameters().put('selectedPageOrientation', orientation);
        page.getParameters().put('engine', 'html');
        return normalize(page.getContent().toString());
    }

    // names[i] / css[i]: the variant label and the CSS appended after the page's own CSS (blank = the page as it is).
    public static void run(String documentId, Id parentId, String tag, List<String> names, List<String> css) {
        String html = htmlFor(documentId, 'A4', 'Portrait');
        for (Integer i = 0; i < names.size(); i++) {
            String c = String.isBlank(css[i]) ? css[i] : fonts(css[i]);
            String h = (String.isNotBlank(c) && c.startsWith('HTML:')) ? html.replace('<body>', '<body>' + c.substring(5)) : String.isBlank(c) ? html : html.replace('</style></head>', ' ' + c + ' </style></head>');
            insert new Attachment(ParentId = parentId, Name = 'ZZV ' + tag + ' ' + names[i] + '.pdf', Body = Blob.toPdf(h));
        }
    }

    // {{NOTO}} and {{THAI}} in a variant's CSS become the base64 text of the currency fonts (files ZZFontNoto / ZZFontThai uploaded to the org).
    private static String fonts(String css) {
        for (ContentVersion cv : [SELECT Title, VersionData FROM ContentVersion WHERE Title IN ('ZZFontNoto', 'ZZFontThai') AND IsLatest = true]) {
            css = css.replace(cv.Title == 'ZZFontNoto' ? '{{NOTO}}' : '{{THAI}}', EncodingUtil.base64Encode(cv.VersionData));
        }
        return css;
    }

    // Same rebuild as PdfEngine.normalizeForToPdf (copied: that one is private).
    private static String normalize(String html) {
        List<String> styles = new List<String>();
        String rest = takeOut(takeOut(html, 'script', null), 'style', styles);
        for (String tag : new List<String>{ '<!doctype', '<head', '</head', '<meta', '<link' }) { rest = dropTags(rest, tag); }
        return '<html><head><style>' + String.join(styles, ' ') + '</style></head><body>' + rest + '</body></html>';
    }
    private static String takeOut(String html, String tag, List<String> kept) {
        String low = html.toLowerCase(); String open = '<' + tag; String close = '</' + tag + '>';
        List<String> parts = new List<String>(); Integer pos = 0;
        while (true) {
            Integer start = low.indexOf(open, pos); if (start < 0) { break; }
            Integer gt = low.indexOf('>', start);
            Integer closeAt = gt < 0 ? -1 : low.indexOf(close, gt); if (closeAt < 0) { break; }
            parts.add(html.substring(pos, start));
            if (kept != null) { kept.add(html.substring(gt + 1, closeAt)); }
            pos = closeAt + close.length();
        }
        parts.add(html.substring(pos)); return String.join(parts, '');
    }
    private static String dropTags(String html, String prefix) {
        String low = html.toLowerCase(); List<String> parts = new List<String>(); Integer pos = 0;
        while (true) {
            Integer start = low.indexOf(prefix, pos); if (start < 0) { break; }
            Integer after = start + prefix.length();
            String next = low.substring(after, Math.min(low.length(), after + 1));
            if (next != '>' && next != '/' && !next.isWhitespace()) { parts.add(html.substring(pos, after)); pos = after; continue; }
            Integer gt = low.indexOf('>', start); if (gt < 0) { break; }
            parts.add(html.substring(pos, start)); pos = gt + 1;
        }
        parts.add(html.substring(pos)); return String.join(parts, '');
    }
}
