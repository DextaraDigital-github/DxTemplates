/**
 * @description Right-to-left text (Arabic, Hebrew, Persian, Urdu) for the PDF engine. The engine joins and orders the letters of one
 *              word correctly, but it lays a line out from left to right, so the words of a sentence come out in reverse. This class
 *              puts the words of a short text in the order the engine needs, so that the line reads right to left. Runs of Latin
 *              text and numbers inside the sentence stay in their own order.
 *
 *              Limit: only text that fits on one line can be put right. A text longer than MAX_TEXT characters is left as it is (a
 *              wrapped paragraph would read in the wrong line order anyway).
 */
public with sharing class DxRtlText {
    public static final Integer MAX_TEXT = 120;

    /** True when the text has a letter of an Arabic or Hebrew block. */
    public static Boolean hasRtl(String text) {
        if (text == null) { return false; }
        for (Integer i = 0; i < text.length(); i++) {
            if (isRtlChar(text.charAt(i))) { return true; }
        }
        return false;
    }

    private static Boolean isRtlChar(Integer c) {
        return (c >= 1424 && c <= 2303) || (c >= 64285 && c <= 65023) || (c >= 65136 && c <= 65279);
    }

    private static final Set<String> BLOCK_TAGS = new Set<String>{ 'p', 'div', 'td', 'th', 'tr', 'li', 'ul', 'ol', 'table', 'tbody', 'thead', 'tfoot',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'hr', 'blockquote', 'section', 'article', 'header', 'footer', 'pre' };
    private static final Set<String> VOID_TAGS = new Set<String>{ 'br', 'hr', 'img', 'input', 'meta', 'link', 'col' };

    /**
     * The html with each line of right-to-left text put in visual order. A line is the text between two block tags (p, div, td, br ...).
     * Inside a line the pieces (text and inline tags such as b, span) change places, and the text of each piece is reordered.
     */
    public static String reorder(String html) {
        if (html == null || !hasRtl(html)) { return html; }
        List<String> parts = new List<String>();
        Integer position = 0;
        Integer length = html.length();
        Integer lineStart = 0;
        while (position < length) {
            Integer tagStart = html.indexOf('<', position);
            if (tagStart < 0) { break; }
            Integer tagEnd = html.indexOf('>', tagStart);
            if (tagEnd < 0) { break; }
            if (BLOCK_TAGS.contains(tagName(html.substring(tagStart, tagEnd + 1)))) {
                parts.add(reorderLine(html.substring(lineStart, tagStart)));
                parts.add(html.substring(tagStart, tagEnd + 1));
                lineStart = tagEnd + 1;
            }
            position = tagEnd + 1;
        }
        parts.add(reorderLine(html.substring(lineStart)));
        return String.join(parts, '');
    }

    private static String tagName(String tag) {
        String name = tag.substring(1, tag.length() - 1).trim();
        if (name.startsWith('/')) { name = name.substring(1); }
        Integer stop = name.length();
        for (Integer i = 0; i < name.length(); i++) {
            String ch = name.substring(i, i + 1);
            if (ch == ' ' || ch == '/' || ch == '\n' || ch == '\t') { stop = i; break; }
        }
        return name.substring(0, stop).toLowerCase();
    }

    // The pieces of one line: text, or an inline element with everything inside it. The pieces are put in reverse order.
    private static String reorderLine(String line) {
        if (!hasRtl(line) || line.length() > MAX_TEXT * 8) { return line; }
        if (line.replaceAll('<[^>]*>', '').trim().length() > MAX_TEXT) { return line; }
        List<String> pieces = new List<String>();
        Integer position = 0;
        Integer length = line.length();
        while (position < length) {
            if (line.charAt(position) != 60) {   // text up to the next tag
                Integer next = line.indexOf('<', position);
                Integer stop = next < 0 ? length : next;
                pieces.add(reorderText(line.substring(position, stop)));
                position = stop;
                continue;
            }
            Integer tagEnd = line.indexOf('>', position);
            if (tagEnd < 0) { pieces.add(line.substring(position)); break; }
            String tag = line.substring(position, tagEnd + 1);
            String name = tagName(tag);
            if (tag.startsWith('</') || tag.endsWith('/>') || VOID_TAGS.contains(name)) {
                pieces.add(tag);
                position = tagEnd + 1;
                continue;
            }
            // the matching closing tag of this element
            Integer depth = 1;
            Integer scan = tagEnd + 1;
            Integer closeStart = -1;
            Integer closeEnd = -1;
            while (scan < length) {
                Integer nextTag = line.indexOf('<', scan);
                if (nextTag < 0) { break; }
                Integer nextTagEnd = line.indexOf('>', nextTag);
                if (nextTagEnd < 0) { break; }
                String nextTagText = line.substring(nextTag, nextTagEnd + 1);
                if (tagName(nextTagText) == name) {
                    if (nextTagText.startsWith('</')) { depth--; } else if (!nextTagText.endsWith('/>')) { depth++; }
                    if (depth == 0) { closeStart = nextTag; closeEnd = nextTagEnd; break; }
                }
                scan = nextTagEnd + 1;
            }
            if (closeStart < 0) { pieces.add(line.substring(position)); break; }
            pieces.add(tag + reorderLine(line.substring(tagEnd + 1, closeStart)) + line.substring(closeStart, closeEnd + 1));
            position = closeEnd + 1;
        }
        List<String> mirrored = new List<String>();
        for (Integer i = pieces.size() - 1; i >= 0; i--) { mirrored.add(pieces[i]); }
        return String.join(mirrored, '');
    }

    // one text between two tags
    @TestVisible
    private static String reorderText(String text) {
        if (!hasRtl(text) || text.trim().length() > MAX_TEXT) { return text; }
        String lead = text.substring(0, text.length() - text.replaceAll('^\\s+', '').length());
        String trail = text.substring(text.replaceAll('\\s+$', '').length());
        List<String> words = text.trim().split('\\s+');
        // R = has right-to-left letters, L = other letters or digits, N = punctuation only
        List<String> kind = new List<String>();
        for (String word : words) { kind.add(hasRtl(word) ? 'R' : (hasLetterOrDigit(word) ? 'L' : 'N')); }
        // punctuation between two words of the same kind belongs to them
        for (Integer i = 1; i < words.size() - 1; i++) {
            if (kind[i] == 'N' && kind[i - 1] == kind[i + 1] && kind[i - 1] != 'N') { kind[i] = kind[i - 1]; }
        }
        List<List<String>> runs = new List<List<String>>();
        List<String> runKind = new List<String>();
        for (Integer i = 0; i < words.size(); i++) {
            if (!runs.isEmpty() && kind[i] != 'N' && runKind[runKind.size() - 1] == kind[i]) {
                runs[runs.size() - 1].add(words[i]);
            } else {
                runs.add(new List<String>{ words[i] });
                runKind.add(kind[i]);
            }
        }
        List<String> visual = new List<String>();
        for (Integer r = runs.size() - 1; r >= 0; r--) {
            List<String> run = runs[r];
            if (runKind[r] == 'R') {
                for (Integer w = run.size() - 1; w >= 0; w--) { visual.add(run[w]); }
            } else {
                visual.addAll(run);
            }
        }
        // the piece is mirrored, so are the spaces around it
        return trail + String.join(visual, ' ') + lead;
    }

    private static Boolean hasLetterOrDigit(String word) {
        return Pattern.compile('.*[\\p{L}\\p{N}].*').matcher(word).matches();
    }
}
