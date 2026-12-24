/* The DisplayPDFController class orchestrates 
 * PDF generation from templates, manages attachments
 * to records like Quotes, and handles content versions. 
 * With error handling and logging, it 
 * ensures smooth operations. Its integration with Aura components 
 * streamlines PDF management, offering a robust solution for 
 * generating, managing, and displaying PDF documents within 
 * Salesforce applications while maintaining data integrity and user experience.
 */


/**
 * @description Represents the DisplayPDFController class, which is a global class with sharing.
 *              This class provides functionality related to displaying PDF files.
 */
global with sharing class DisplayPDFController 
{
    /**
     * @description Instance of the Safely class for safe operations.
     */
    public static Safely safe = new Safely();
    
     public String sampleStyle {get; set;}
     public String marginHeightValue {get; set;}
     public String marginFirstHeightValue {get; set;}
     
    /**
     * @description URL of the image to be displayed.
     */
    public String imageURL {get; set;}
    
    /**
     * @description Flag indicating whether to display all pages.
     */
    public String showAllPages {get; set;}
    
    /**
     * @description Flag indicating whether to use default CSS styles.
     */
    public Boolean defaultCSS {get; set;}

    /**
     * @description    True when the document has text that the standard PDF font cannot print (Cyrillic, Greek, Arabic,
     *                 Chinese, Japanese, ...): the page then prints the whole document in Arial Unicode MS, the font the
     *                 Visualforce PDF engine has for those scripts. Without it such text is missing from the PDF.
     */
    private Set<String> usedCurrencyFonts = new Set<String>();
    private String customFontCssCache;

    public String getCustomFontCss() {
        if (customFontCssCache == null) {
            try {
                String allHtml = String.join(new List<String>{
                    displayText, leftheadertext, centerheadertext, rightheadertext,
                    leftfirstheadertext, centerfirstheadertext, rightfirstheadertext,
                    leftfootertext, centerfootertext, rightfootertext
                }, ' ');
                customFontCssCache = DxFontFaces.buildCss(allHtml);
                if (customFontCssCache == null) {
                    customFontCssCache = '';
                }
            } catch (Exception ex) {
                LogHandler.error('DisplayPDFController.getCustomFontCss', null, ex, null);
                customFontCssCache = '';
            }
        }
        return customFontCssCache;
    }

    public Boolean getUseUnicodeFont() {
        return needsUnicodeFont(String.join(new List<String>{ displayText, leftheadertext, centerheadertext, rightheadertext,
            leftfirstheadertext, centerfirstheadertext, rightfirstheadertext, leftfootertext, centerfootertext, rightfootertext }, ' '));
    }

    public Boolean getUseNotoSansCurrency() {
        return usedCurrencyFonts.contains(FONT_NOTO_SANS);
    }

    public Boolean getUseNotoSansThaiCurrency() {
        return usedCurrencyFonts.contains(FONT_NOTO_SANS_THAI);
    }

    public Boolean getUseNotoSansKhmerCurrency() {
        return usedCurrencyFonts.contains(FONT_NOTO_SANS_KHMER);
    }

    public Boolean getUseNotoSansArabicCurrency() {
        return usedCurrencyFonts.contains(FONT_NOTO_SANS_ARABIC);
    }

    public Boolean getUseNotoSansBengaliCurrency() {
        return usedCurrencyFonts.contains(FONT_NOTO_SANS_BENGALI);
    }

    public Boolean getUseNotoSansArmenianCurrency() {
        return usedCurrencyFonts.contains(FONT_NOTO_SANS_ARMENIAN);
    }

    private static final Set<Integer> WINDOWS_1252_EXTRAS = new Set<Integer>{ 8364, 8218, 402, 8222, 8230, 8224, 8225, 710,
        8240, 352, 8249, 338, 381, 8216, 8217, 8220, 8221, 8226, 8211, 8212, 732, 8482, 353, 8250,
        339, 382, 376 };

    /**
     * @description    Chinese and Japanese text has no spaces, and the PDF engine only breaks a line at a space (a zero width
     *                 space is not accepted), so a long paragraph stayed on one line and the part beyond the page edge was
     *                 lost. A space is put between two adjacent characters of those scripts, inside a span that the page
     *                 styles with a 1px font (class cs), so that the engine can break the line anywhere in the run and the
     *                 text still looks closed. HTML tags and attributes are not touched.
     * @param          html  text or HTML of the document
     * @return         String the same text with break opportunities
     */
    @TestVisible
    private static String addCjkLineBreaks(String html) {
        if (html == null) {
            return null;
        }
        // The text is copied in pieces, cut where a break goes: a list with one number per character used up the heap of a long
        // document (25 MB for 1.8 MB of text).
        List<String> pieces = new List<String>();
        Integer pieceStart = 0;
        Boolean inTag = false;
        Integer previous = 0;
        Integer length = html.length();
        for (Integer i = 0; i < length; i++) {
            Integer code = html.charAt(i);
            if (code == 60) {
                inTag = true;
            } else if (code == 62) {
                inTag = false;
            }
            if (code >= 12288 && !inTag && isCjk(code) && isCjk(previous)) {
                pieces.add(html.substring(pieceStart, i));
                pieces.add(CJK_BREAK);
                pieceStart = i;
            }
            previous = inTag ? 0 : code;
        }
        if (pieces.isEmpty()) { return html; }
        pieces.add(html.substring(pieceStart));
        return String.join(pieces, '');
    }

    private static final String CJK_BREAK = '<span class="cs"> </span>';

    private static Boolean isCjk(Integer code) {
        return (code >= 12288 && code <= 12543)       // CJK punctuation, Hiragana, Katakana
            || (code >= 13312 && code <= 19903)       // CJK extension A
            || (code >= 19968 && code <= 40959)       // CJK ideographs
            || (code >= 65280 && code <= 65519);      // full width forms
    }

    // Characters that print nothing: byte order mark (FEFF), zero width space / non-joiner / joiner (200B-200D), left/right marks (200E, 200F),
    // word joiner (2060). The rich-text editor leaves <span class="ql-cursor">FEFF</span> in saved content; counting it as "non-Latin text" switched
    // whole documents to Arial Unicode MS on the server route (found by docs/experiments/build-parity). Real scripts that use these marks contain
    // letters of their own, which still switch the font.
    private static final Set<Integer> INVISIBLE_CHARACTERS = new Set<Integer>{ 65279, 8203, 8204, 8205, 8206, 8207, 8288 };

    private static final String FONT_NOTO_SANS = 'Noto Sans';
    private static final String FONT_NOTO_SANS_THAI = 'Noto Sans Thai';
    private static final String FONT_NOTO_SANS_KHMER = 'Noto Sans Khmer';
    private static final String FONT_NOTO_SANS_ARABIC = 'Noto Sans Arabic';
    private static final String FONT_NOTO_SANS_BENGALI = 'Noto Sans Bengali';
    private static final String FONT_NOTO_SANS_ARMENIAN = 'Noto Sans Armenian';
    private static final Map<Integer, String> CURRENCY_FONT_BY_CODE = buildCurrencyFontMap();
    private static final String UNICODE_SPAN_OPEN = '<span style="font-family: \'Arial Unicode MS\';">';
    private static final String UNICODE_SPAN_CLOSE = '</span>';

    private static Map<Integer, String> buildCurrencyFontMap() {
        Map<Integer, String> fontByCode = new Map<Integer, String>();
        // Currency Symbols block U+20A0..U+20C0, excluding Euro U+20AC (8364) which built-in PDF fonts support.
        for (Integer cp = 8352; cp <= 8384; cp++) {
            if (cp != 8364) {
                fontByCode.put(cp, FONT_NOTO_SANS);
            }
        }
        fontByCode.put(3647, FONT_NOTO_SANS_THAI);     // U+0E3F Thai Baht
        fontByCode.put(6107, FONT_NOTO_SANS_KHMER);    // U+17DB Khmer Currency Symbol Riel
        fontByCode.put(1547, FONT_NOTO_SANS_ARABIC);   // U+060B Afghani Sign
        fontByCode.put(65020, FONT_NOTO_SANS_ARABIC);  // U+FDFC Rial Sign
        fontByCode.put(2546, FONT_NOTO_SANS_BENGALI);  // U+09F2 Bengali Rupee Mark
        fontByCode.put(2547, FONT_NOTO_SANS_BENGALI);  // U+09F3 Bengali Rupee Sign
        fontByCode.put(1423, FONT_NOTO_SANS_ARMENIAN); // U+058F Armenian Dram Sign
        return fontByCode;
    }

    private static Boolean needsUnicodeChar(Integer code) {
        return code > 255 && !WINDOWS_1252_EXTRAS.contains(code) && !INVISIBLE_CHARACTERS.contains(code);
    }

    /**
     * @description    Whether the text has a character outside Western European Latin (Latin-1 and the Windows-1252 punctuation).
     * @param          text  text of the document
     * @return         Boolean true when the Unicode font is needed
     */
    @TestVisible
    private static Boolean needsUnicodeFont(String text) {
        if (text == null) {
            return false;
        }
        for (Integer i = 0; i < text.length(); i++) {
            if (needsUnicodeChar(text.charAt(i))) {
                return true;
            }
        }
        return false;
    }

    /**
     * @description    Wraps only contiguous runs of characters that require Arial Unicode MS (such as CJK, Cyrillic,
     *                 Arabic, Greek, or Devanagari) in inline-styled spans so surrounding text, tables, headers, and
     *                 footers keep their own font family, bold, and italic styling. HTML tags and attributes are untouched.
     * @param          html  HTML fragment from body, table, header, or footer
     * @return         String with only non-Western-Latin character runs wrapped
     */
    @TestVisible
    private static String wrapUnicodeRuns(String html) {
        return wrapUnicodeRuns(html, null);
    }

    private static String wrapUnicodeRuns(String html, Set<String> usedCurrencyFonts) {
        if (String.isBlank(html)) {
            return html;
        }
        List<String> pieces = new List<String>();
        Integer length = html.length();
        Integer plainStart = 0;
        Integer runStart = -1;
        Boolean inTag = false;
        for (Integer i = 0; i < length; i++) {
            Integer code = html.charAt(i);
            if (inTag) {
                if (code == 62) { // '>'
                    inTag = false;
                }
                continue;
            }
            if (code == 60) { // '<'
                if (runStart >= 0) {
                    pieces.add(UNICODE_SPAN_OPEN);
                    pieces.add(html.substring(runStart, i));
                    pieces.add(UNICODE_SPAN_CLOSE);
                    runStart = -1;
                    plainStart = i;
                }
                inTag = true;
                continue;
            }
            String currencyFont = CURRENCY_FONT_BY_CODE.get(code);
            if (currencyFont != null) {
                if (runStart >= 0) {
                    pieces.add(UNICODE_SPAN_OPEN);
                    pieces.add(html.substring(runStart, i));
                    pieces.add(UNICODE_SPAN_CLOSE);
                    runStart = -1;
                } else if (i > plainStart) {
                    pieces.add(html.substring(plainStart, i));
                }
                pieces.add('<span style="font-family: \'' + currencyFont + '\';">');
                pieces.add(html.substring(i, i + 1));
                pieces.add(UNICODE_SPAN_CLOSE);
                plainStart = i + 1;
                if (usedCurrencyFonts != null) {
                    usedCurrencyFonts.add(currencyFont);
                }
                continue;
            }
            Boolean needs = needsUnicodeChar(code);
            if (needs && runStart < 0) {
                if (i > plainStart) {
                    pieces.add(html.substring(plainStart, i));
                }
                runStart = i;
            } else if (!needs && runStart >= 0) {
                pieces.add(UNICODE_SPAN_OPEN);
                pieces.add(html.substring(runStart, i));
                pieces.add(UNICODE_SPAN_CLOSE);
                runStart = -1;
                plainStart = i;
            }
        }
        if (runStart >= 0) {
            pieces.add(UNICODE_SPAN_OPEN);
            pieces.add(html.substring(runStart));
            pieces.add(UNICODE_SPAN_CLOSE);
            return String.join(pieces, '');
        }
        if (pieces.isEmpty()) {
            return html;
        }
        if (plainStart < length) {
            pieces.add(html.substring(plainStart));
        }
        return String.join(pieces, '');
    }
    
    /**
     * @description Text to be displayed on the page.
     */
    public String displayText {get; set;}
    
    /**
     * @description Flag indicating whether to display page sequence.
     */
    public Boolean displaypagesequence {get; set;}
    
    /**
     * @description Number of header sections.
     */
    public Integer headersectionsCount {get; set;}
    
    /**
     * @description Number of first header sections.
     */
    public Integer headerfirstsectionsCount {get; set;}
    
    /**
     * @description Number of footer sections.
     */
    public Integer footersectionsCount {get; set;}
    
    /**
     * @description Text for the left side of the header.
     */
    public String leftheadertext {get; set;}
    public String leftheaderstyle {get; set;}
    public String headerHeight {get; set;}
    
    /**
     * @description Text for the center of the header.
     */
    public String centerheadertext {get; set;}
    
    /**
     * @description Text for the right side of the header.
     */
    public String rightheadertext {get; set;}
    
    /**
     * @description Text for the first left side of the header.
     */
    public String leftfirstheadertext {get; set;}
    
    /**
     * @description Text for the first center of the header.
     */
    public String centerfirstheadertext {get; set;}
    
    /**
     * @description Text for the first right side of the header.
     */
    public String rightfirstheadertext {get; set;}
    
    /**
     * @description Text for the left side of the footer.
     */
    public String leftfootertext {get; set;}
    
    /**
     * @description Text for the center of the footer.
     */
    public String centerfootertext {get; set;}
    
    /**
     * @description Text for the right side of the footer.
     */
    public String rightfootertext {get; set;}
    
    /**
     * @description Size of the page.
     */
    public static String pageSize {get;set;}
    /**
     * @description Array containing characters to be decoded in HTML entities.
     */
    private static final String[] html_DECODED  = new String[]{ '&', '<', '>', '"', '\''};
    /**
     * @description Array containing corresponding HTML encoded values.
     */
	private static final String[] html_ENCODED  = new String[]{ '&amp;', '&lt;', '&gt;', '&quot;', '&#39;' };
    
    public static String selectedPageSize {get;set;}
    public static String selectedSize {get;set;}
    public static String selectedPageOrientation {get;set;}
    public static Boolean isLandscape {get;set;}
    public static Boolean isNoHeader {get;set;}
    public static String headerRelative {get;set;}
    public static String headerFirstRelative {get;set;}
    public static String headerAbsolute {get;set;}
    public static String headerFirstAbsolute {get;set;}
    public Map<String,String> styleList {get; set;} 
    public Map<String,String> sanitizedHeaderJSON {get; set;}
    public Map<String,String> marPadList {get; set;}

    // The page renderAsPdfLWC makes a PDF by default. With the parameter engine=html it returns its HTML instead (renderAs is left empty,
    // the table stylesheet is written inline): that HTML is what the direct PDF engine (PdfEngine, Blob.toPdf) turns into a PDF.
    public static Boolean isHtmlRequested(Map<String, String> pageParameters) {
        return pageParameters != null && pageParameters.get('engine') == 'html';
    }
    public Boolean htmlMode { get { return isHtmlRequested(ApexPages.currentPage().getParameters()); } }
    public String pageRenderAs { get { return htmlMode ? null : 'pdf'; } }
    // true when the tagged PDF engine is the one in use: the page then keeps table rows together (see PdfEngineProbe)
    public Boolean taggedEngine { get { return PdfEngineProbe.isTagged(); } }
    public String inlineRteCss { get { return htmlMode ? PdfEngine.rteTableCss() : ''; } }

    private static final Pattern SRC_ATTR_PATTERN = Pattern.compile('(?i)\\ssrc\\s*=\\s*(["\'])(.*?)\\1');
    private static final Pattern STYLE_ATTR_PATTERN = Pattern.compile('(?i)\\bstyle\\s*=\\s*(["\'])(.*?)\\1');
    private static final Pattern DEFAULT_MAX_HEIGHT_PATTERN = Pattern.compile('(?i)\\bmax-height\\s*:\\s*100%');
    private static final Pattern DEFAULT_IMG_DECL_PATTERN = Pattern.compile('(?i)^(max-height\\s*:\\s*100%|max-width\\s*:\\s*100%|width\\s*:\\s*80%)$');

    /**
     * @description Computes the usable image height in px for a header or footer band by subtracting its top and
     *              bottom paddings from its height, floored at 10px.
     */
    public static String bandImageHeight(Map<String, Object> band) {
        if (band == null) {
            return null;
        }
        Integer h = parsePx(band.get('height'));
        if (h == null) {
            return null;
        }
        Integer padTop = parsePx(band.get('paddingtop'));
        Integer padBottom = parsePx(band.get('paddingbottom'));
        Integer usable = Math.max(10, h - (padTop == null ? 0 : padTop) - (padBottom == null ? 0 : padBottom));
        return String.valueOf(usable) + 'px';
    }

    private static Integer parsePx(Object raw) {
        if (raw == null) {
            return null;
        }
        Matcher parts = LENGTH_PATTERN.matcher(String.valueOf(raw));
        if (!parts.matches()) {
            return null;
        }
        String unit = parts.group(2) == null ? 'px' : parts.group(2).toLowerCase();
        return (Decimal.valueOf(parts.group(1)) * PX_PER_UNIT.get(unit)).intValue();
    }

    private static final Pattern LENGTH_PATTERN = Pattern.compile('(?i)^\\s*(-?\\d+(?:\\.\\d+)?)\\s*(px|mm|cm|inch|in|%)?\\s*$');
    // CSS pixels per unit; a percentage is taken of the height of an A4 page
    private static final Map<String, Decimal> PX_PER_UNIT = new Map<String, Decimal>{
        'px' => 1, 'mm' => 3.7795275, 'cm' => 37.795275, 'in' => 96, 'inch' => 96, '%' => 11.23
    };

    // a header height in any unit as whole pixels (the layout adds to it); anything unreadable is returned as it is
    @TestVisible
    private static String asPx(String length) {
        Integer px = parsePx(length);
        return px == null ? length : px + 'px';
    }

    // CSS calls an inch "in"; the page settings saved "inch", which the PDF ignored
    @TestVisible
    private static String cssUnits(String properties) {
        return properties.replaceAll('(\\d)inch\\b', '$1in');
    }

    // Table cells and text stored by the editor use markup the PDF engines do not draw: <font color="..."> keeps the text black, and a
    // text-decoration on the cell (underline, line-through) draws no line. Both are rewritten to markup that prints: a <span style="color:...">,
    // and <u> / <s> inside the cell.
    @TestVisible
    private static String normalizeTextStyles(String html) {
        if (String.isBlank(html)) { return html; }
        String low = html.toLowerCase();
        if (!low.contains('<font') && !low.contains('text-decoration')) { return html; }
        String out = html;
        if (low.contains('<font')) {
            out = replaceFontTags(out);
        }
        if (low.contains('text-decoration')) {
            out = wrapDecoratedCells(out);
        }
        return out;
    }

    private static String replaceFontTags(String html) {
        String low = html.toLowerCase();
        List<String> parts = new List<String>();
        Integer pos = 0;
        while (true) {
            Integer start = low.indexOf('<font', pos);
            if (start < 0) { break; }
            Integer after = start + 5;
            String next = low.substring(after, after + 1);
            Integer gt = low.indexOf('>', start);
            if (gt < 0) { break; }
            if (next != '>' && !next.isWhitespace()) {
                parts.add(html.substring(pos, after));
                pos = after;
                continue;
            }
            String tag = html.substring(start, gt + 1);
            List<String> style = new List<String>();
            Matcher color = Pattern.compile('(?i)\\scolor\\s*=\\s*["\']?\\s*([#\\w(),. %]+?)\\s*["\'>]').matcher(tag);
            if (color.find()) { style.add('color:' + color.group(1)); }
            Matcher face = Pattern.compile('(?i)\\sface\\s*=\\s*"([^"]+)"').matcher(tag);
            if (face.find()) { style.add('font-family:' + face.group(1)); }
            parts.add(html.substring(pos, start));
            parts.add(style.isEmpty() ? '<span>' : '<span style="' + String.join(style, ';') + '">');
            pos = gt + 1;
        }
        parts.add(html.substring(pos));
        return String.join(parts, '').replaceAll('(?i)</font>', '</span>');
    }

    private static String wrapDecoratedCells(String html) {
        String low = html.toLowerCase();
        List<String> parts = new List<String>();
        Integer pos = 0;
        Integer cursor = 0;
        while (true) {
            Integer deco = low.indexOf('text-decoration', cursor);
            if (deco < 0) { break; }
            Integer tagStart = low.lastIndexOf('<', deco);
            Integer tagEnd = low.indexOf('>', deco);
            if (tagStart < pos || tagEnd < 0) { cursor = deco + 15; continue; }
            String name = low.substring(tagStart, Math.min(tagStart + 3, low.length()));
            if (name != '<td' && name != '<th') { cursor = deco + 15; continue; }
            Integer valueEnd = low.indexOf(';', deco);
            Integer quote = low.indexOf('"', deco);
            Integer stop = valueEnd < 0 || (quote >= 0 && quote < valueEnd) ? quote : valueEnd;
            String value = stop < 0 ? '' : low.substring(deco, stop);
            String closeTag = '</' + name.substring(1) + '>';
            Integer closeAt = low.indexOf(closeTag, tagEnd);
            Boolean underline = value.contains('underline');
            Boolean strike = value.contains('line-through');
            if (closeAt < 0 || (!underline && !strike)) { cursor = tagEnd; continue; }
            String cellHtml = html.substring(tagEnd + 1, closeAt);
            if (underline) { cellHtml = '<u>' + cellHtml + '</u>'; }
            if (strike) { cellHtml = '<s>' + cellHtml + '</s>'; }
            parts.add(html.substring(pos, tagEnd + 1));
            parts.add(cellHtml);
            pos = closeAt;
            cursor = closeAt;
        }
        parts.add(html.substring(pos));
        return String.join(parts, '');
    }
    // the chosen line spacing of the page body (nothing when it was never chosen)
    @TestVisible
    private static String withLineSpacing(String body, Object spacing) {
        String value = String.valueOf(spacing);
        return spacing == null || !Pattern.matches('\\d+(\\.\\d+)?', value) ? body : '<div style="line-height:' + value + ';">' + body + '</div>';
    }

    /**
     * @description Fits editor-default images (those with max-height:100%) to the band height so Blob.toPdf
     *              and the canvas draw them without stretching or clipping, leaving custom-styled images untouched.
     */
    public static String fitBandImages(String html, String bandHeight) {
        if (String.isBlank(html) || !html.toLowerCase().contains('<img')) {
            return html;
        }
        Integer targetPx = parsePx(bandHeight);
        if (targetPx == null) {
            return html;
        }
        Integer heightPx = Math.max(10, targetPx);

        List<String> pieces = splitImgTags(html);
        for (Integer i = 1; i < pieces.size(); i += 2) {
            pieces[i] = fitSingleImgTag(pieces[i], heightPx);
        }
        return String.join(pieces, '');
    }

    // Cuts html into [text, img tag, text, img tag, ..., text]: the tags are at the odd positions. Plain string search, because a
    // regular expression run over a whole document aborts with "Regex too complicated" when the document is large.
    private static List<String> splitImgTags(String html) {
        List<String> pieces = new List<String>();
        Integer done = 0;
        Integer start = html.indexOfIgnoreCase('<img');
        while (start >= 0) {
            Integer after = start + 4;
            String next = html.substring(after, Math.min(html.length(), after + 1));
            Integer close = html.indexOf('>', after);
            if (close < 0) { break; }
            if (next == '>' || next == '/' || next.isWhitespace()) {
                pieces.add(html.substring(done, start));
                pieces.add(html.substring(start, close + 1));
                done = close + 1;
                after = done;
            }
            start = html.indexOfIgnoreCase('<img', after);
        }
        pieces.add(html.substring(done));
        return pieces;
    }

    private static String fitSingleImgTag(String tag, Integer heightPx) {
        Matcher styleMatcher = STYLE_ATTR_PATTERN.matcher(tag);
        if (!styleMatcher.find()) {
            return tag;
        }
        String quote = styleMatcher.group(1);
        String styleBody = styleMatcher.group(2);
        if (!DEFAULT_MAX_HEIGHT_PATTERN.matcher(styleBody).find()) {
            return tag;
        }
        List<String> kept = new List<String>{ 'height:' + heightPx + 'px', 'width:auto' };
        for (String decl : styleBody.split(';')) {
            String trimmed = decl.trim();
            if (String.isBlank(trimmed) || DEFAULT_IMG_DECL_PATTERN.matcher(trimmed).matches()) {
                continue;
            }
            kept.add(trimmed);
        }
        String newStyle = 'style=' + quote + String.join(kept, '; ') + ';' + quote;
        return tag.substring(0, styleMatcher.start()) + newStyle + tag.substring(styleMatcher.end());
    }

    /**
     * @description Makes repeated Salesforce image URLs unique across HTML parts by appending a dxi query parameter
     *              on the second and later uses so Blob.toPdf does not reuse the first occurrence's cached dimensions.
     * @param htmlParts Ordered list of HTML fragments (e.g., headers, first-page headers, footers, body).
     * @return List<String> New list with the same length and indices, with repeated internal image URLs disambiguated.
     */
    public static List<String> makeRepeatedImageUrlsUnique(List<String> htmlParts) {
        if (htmlParts == null) {
            return null;
        }
        Map<String, Integer> seenCounts = new Map<String, Integer>();
        List<String> result = new List<String>();
        for (String part : htmlParts) {
            if (String.isBlank(part) || !part.toLowerCase().contains('<img')) {
                result.add(part);
                continue;
            }
            result.add(rewriteRepeatedImgSrcs(part, seenCounts));
        }
        return result;
    }

    private static String rewriteRepeatedImgSrcs(String html, Map<String, Integer> seenCounts) {
        List<String> pieces = splitImgTags(html);
        for (Integer i = 1; i < pieces.size(); i += 2) {
            pieces[i] = rewriteSingleImgSrc(pieces[i], seenCounts);
        }
        return String.join(pieces, '');
    }

    private static String rewriteSingleImgSrc(String tag, Map<String, Integer> seenCounts) {
        Matcher srcMatcher = SRC_ATTR_PATTERN.matcher(tag);
        if (!srcMatcher.find()) {
            return tag;
        }
        String rawUrl = srcMatcher.group(2);
        String trimmedUrl = rawUrl == null ? '' : rawUrl.trim();
        if (!isInternalImageUrl(trimmedUrl)) {
            return tag;
        }
        String canonicalUrl = stripDxiParam(trimmedUrl);
        Integer count = seenCounts.containsKey(canonicalUrl) ? seenCounts.get(canonicalUrl) + 1 : 1;
        seenCounts.put(canonicalUrl, count);
        if (count == 1) {
            return tag;
        }
        String uniqueUrl = canonicalUrl + (canonicalUrl.contains('?') ? '&' : '?') + 'dxi=' + count;
        return tag.substring(0, srcMatcher.start(2)) + uniqueUrl + tag.substring(srcMatcher.end(2));
    }

    private static Boolean isInternalImageUrl(String url) {
        return url.startsWith('/sfc/servlet.shepherd/')
            || url.startsWith('/servlet/servlet.FileDownload')
            || url.startsWith('/servlet/servlet.ImageServer');
    }

    private static String stripDxiParam(String url) {
        Integer qIdx = url.indexOf('?');
        if (qIdx < 0) {
            return url;
        }
        String base = url.substring(0, qIdx);
        String query = url.substring(qIdx + 1);
        List<String> kept = new List<String>();
        for (String param : query.split('&')) {
            if (String.isBlank(param) || param == 'dxi' || param.startsWith('dxi=')) {
                continue;
            }
            kept.add(param);
        }
        return kept.isEmpty() ? base : base + '?' + String.join(kept, '&');
    }


    /**
    * @description Constructor for the DisplayPDFController class.
    *              This constructor initializes a new instance of the DisplayPDFController class.
    */
    public DisplayPDFController() {
        // a page may not write to the database while it is being built: a log written here would stop the PDF (uncatchable)
        LogHandler.writesBlocked = true;
        try {
            styleList = new Map<String,String>();
            headerRelative = null;
            headerAbsolute = null;
            headerFirstRelative = null;
            headerFirstAbsolute = null;
            isNoHeader = null;
            selectedPageSize = null;
            selectedPageOrientation = null;
            selectedSize = null;
            isLandscape = null;
            showAllPages =  'All Pages';
            displaypagesequence = false;
            Document__c docrec = new Document__c();
            String inputparam = ApexPages.currentPage().getParameters().get('documentid');
            inputparam = String.escapeSingleQuotes(inputparam);
            if (inputparam.length()>20){
                List<String> inputparamlist = inputparam.split(','); 
                List<Document__c> docList= [SELECT Id, Document_Body__c, Document_Content__c, Document_Template__r.Watermark_Data__c, Document_Template__r.PDF_Page_Properties__c,Sequence__c      
                                  			FROM Document__c WHERE Id IN :inputparamlist WITH SECURITY_ENFORCED ORDER BY Sequence__c ];
                String contentData='';
                for (Document__c eachDocList: docList){
                    contentData += eachDocList.Document_Body__c;
                }
                docrec.Document_Body__c = contentData;
                docrec.Document_Content__c = docList[0].Document_Content__c;
                docrec.Document_Template__r = new Document_Template__c();
                docrec.Document_Template__r.PDF_Page_Properties__c = docList[0].Document_Template__r.PDF_Page_Properties__c;
                docrec.Document_Template__r.Watermark_Data__c = docList[0].Document_Template__r.Watermark_Data__c;
            }
            else if (inputparam != null){
                List<Document__c> docList= [SELECT Id, Document_Body__c, Document_Content__c, Document_Template__r.Watermark_Data__c, Document_Template__r.PDF_Page_Properties__c,Sequence__c      
                                  			FROM Document__c WHERE External_Id__c =: inputparam OR Id =: inputparam WITH SECURITY_ENFORCED ORDER BY Sequence__c ];
                String contentData='';
                for (Document__c eachDocList: docList){
                    contentData = eachDocList.Document_Body__c != null ? contentData + eachDocList.Document_Body__c : contentData;
                }
                docrec.Document_Body__c = contentData;
                docrec.Document_Content__c = docList[0].Document_Content__c;
                docrec.Document_Template__r = new Document_Template__c();
                docrec.Document_Template__r.PDF_Page_Properties__c = docList[0].Document_Template__r.PDF_Page_Properties__c;
                docrec.Document_Template__r.Watermark_Data__c = docList[0].Document_Template__r.Watermark_Data__c;
            }
            
            else {
            docrec = [SELECT Id, Document_Body__c, Document_Content__c, Document_Template__r.Watermark_Data__c, Document_Template__r.PDF_Page_Properties__c      
                                  FROM Document__c 
                                  WHERE Id = :inputparam WITH SECURITY_ENFORCED];
            }
            // the PDF engine lays words out left to right: right-to-left text (Arabic, Hebrew) is put in visual order first
            docrec.Document_Body__c = DxRtlText.reorder(docrec.Document_Body__c);
            docrec.Document_Content__c = DxRtlText.reorder(docrec.Document_Content__c);
            //System.debug('docrec -->'+ docrec);
            // a template without saved Page Properties (never opened in the designer) uses the designer's defaults
            String savedProperties = docrec.Document_Template__r.PDF_Page_Properties__c;
            savedProperties = String.isBlank(savedProperties) ? savedProperties : cssUnits(savedProperties);
            Map<String, Object> m =  (Map<String, Object>) JSON.deserializeUntyped(String.isBlank(savedProperties) ? DefaultPageProperties.JSON_TEXT : savedProperties);
            Map<String,Object> m1 = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('pagePropCSS')));
            Map<String,Object> pageProperries = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('pageMargins'))); 
            Map<String,Object> footerMapJSON = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('footerJSONVal')));
            Map<String,Object> headerMapJSON = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('headerJSONVal')));
            Map<String,Object> headerPropertiesLst = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('headerProperties')));
            Map<String, Object> normalHeaders = (Map<String, Object>) headerPropertiesLst.get('normalHeaders');
            Map<String, Object> firstPageHeaders = (Map<String, Object>) headerPropertiesLst.get('firstPageHeaders');
            Map<String,Object> footerPropertiesLst = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('footerProperties')));
            String height = asPx((String) normalHeaders.get('height'));
            String firstPageHeight = asPx((String) firstPageHeaders.get('height'));
            String normalBandHeight = bandImageHeight(normalHeaders);
            String firstBandHeight = bandImageHeight(firstPageHeaders);
            String footerBandHeight = bandImageHeight(footerPropertiesLst);

            Map<String, String> headerPropertiesMap = new Map<String, String>();
            styleList.put('header_left',  (String)headerMapJSON.get('header_left'));
            styleList.put('header_center',  (String)headerMapJSON.get('header_center'));
            styleList.put('header_right',  (String)headerMapJSON.get('header_right'));
            styleList.put('first_header_left',  (String)headerMapJSON.get('first_header_left'));
            styleList.put('first_header_center',  (String)headerMapJSON.get('first_header_center'));
            styleList.put('first_header_right',  (String)headerMapJSON.get('first_header_right'));
            styleList.put('header_right_landscape',  (String)headerMapJSON.get('header_left_landscape'));
            styleList.put('header_center_landscape',  (String)headerMapJSON.get('header_center_landscape'));
            styleList.put('header_left_landscape',  (String)headerMapJSON.get('header_right_landscape'));
            styleList.put('first_header_left_landscape',  (String)headerMapJSON.get('first_header_left_landscape'));
            styleList.put('first_header_center_landscape',  (String)headerMapJSON.get('first_header_center_landscape'));
            styleList.put('first_header_right_landscape',  (String)headerMapJSON.get('first_header_right_landscape'));
            styleList.put('footer_right',  (String)footerMapJSON.get('footer_right'));
            styleList.put('footer_center',  (String)footerMapJSON.get('footer_center'));
            styleList.put('footer_left',  (String)footerMapJSON.get('footer_left'));
            
            sanitizedHeaderJSON = DisplayPDFController.getSanitizedHeaderJSON(styleList);
            Map<String, String> pageSetup = resolvePageSetup(
                ApexPages.currentPage().getParameters().get('selectedPageSize'),
                ApexPages.currentPage().getParameters().get('selectedPageOrientation'),
                savedProperties
            );
            selectedPageSize = pageSetup.get('size');
            selectedPageOrientation = pageSetup.get('orientation');
            selectedSize = pageSizeCss(selectedPageSize, selectedPageOrientation);
            isLandscape = selectedPageOrientation == 'Landscape';

            DxTemplates_VF_Style__mdt[] stylesLst = [select Id, Label, MasterLabel,DeveloperName,  CSS_Style_List__c from DxTemplates_VF_Style__mdt with USER_MODE];
            for(DxTemplates_VF_Style__mdt style: stylesLst){
                styleList.put(style.label, style.CSS_Style_List__c);
            }
            if (docrec.Document_Template__r.Watermark_Data__c != null) {
                String inputStr =  docrec.Document_Template__r.Watermark_Data__c;
                String contentVersionID;
                String pageOption;
                
                List<Object> jsonObjectList = (List<Object>) JSON.deserializeUntyped(inputStr);
                
                for (Object obj : jsonObjectList) {
                    Map<String, Object> jsonObject = (Map<String, Object>) obj;
                    if (jsonObject.get('isPrimary') != null && (Boolean) jsonObject.get('isPrimary')) {
                        contentVersionID = (String) jsonObject.get('contentVersionID');
                        pageOption = (String) jsonObject.get('pageOption');
                        pageOption = pageOption.substring(0, pageOption.indexOf(' - '));
                    }
                }
				showAllPages = pageOption;
                deFaultCSS = false;
                // relative, like every other picture: the org address cannot be reached by a portal user
                imageURL = '/sfc/servlet.shepherd/version/renditionDownload?rendition=ORIGINAL_Png&versionId=' + contentVersionID;
            }
            else{
                showAllPages = 'All Pages';
                defaultCSS = true;  
            } 
            if(inputparam != null){
                displayText = String.escapeSingleQuotes(docrec.Document_Body__c).replace('\\', '');
                displayText = addCjkLineBreaks(displayText);       
            } else {
                displayText = 'ID not found ' + inputparam;
            }
            String headerDisplayMode = 'all';
            if(docrec.Document_Content__c != null){
                Map<String, Object> mapjson = (Map<String, Object>) JSON.deserializeUntyped(docrec.Document_Content__c);  
                isNoHeader = mapjson.containsKey('header')?false:true;
                if(mapjson.containsKey('header')){
                    List<Object> headerListObject = new List<Object>();
                    Map<String, Object> headerMap = (Map<String, Object>) mapjson.get('header');
                    headerDisplayMode = headerModeFromMap(headerMap);
                    headersectionsCount = Integer.valueOf(headerMap.get('sectionsCount'));
                    headerfirstsectionsCount = Integer.valueOf(headerMap.get('sectionsFirstCount'));
                    joinBandColumns(sanitizedHeaderJSON, 'header', headersectionsCount);
                    joinBandColumns(sanitizedHeaderJSON, 'first_header', headerfirstsectionsCount);
                    headerListObject = (List<Object>) headerMap.get('sectionsContent'); 

                    if(!headerListObject.isEmpty()){
                        Boolean hasUniqueFirstHeader = headerfirstsectionsCount != null && headerfirstsectionsCount > 0;
                        String firstHeaderBandHeight = hasUniqueFirstHeader ? firstBandHeight : normalBandHeight;
                        for(Object objrec : headerListObject){
                            Map<String, Object> wrec = (Map<String, Object>) objrec;  
                            if(wrec.get('indexvar') == 0){
                                leftheadertext = fitBandImages((String) wrec.get('value'), normalBandHeight);
                            } else if(wrec.get('indexvar') == 1){
                                centerheadertext = fitBandImages((String) wrec.get('value'), normalBandHeight);
                            } else if(wrec.get('indexvar') == 2){
                                rightheadertext = fitBandImages((String) wrec.get('value'), normalBandHeight);
                            } else if(wrec.get('indexvar') == 3){
                                leftfirstheadertext = fitBandImages((String) wrec.get('value'), firstHeaderBandHeight);
                            } else if(wrec.get('indexvar') == 4){
                                centerfirstheadertext = fitBandImages((String) wrec.get('value'), firstHeaderBandHeight);
                            } else if(wrec.get('indexvar') == 5){
                                rightfirstheadertext = fitBandImages((String) wrec.get('value'), firstHeaderBandHeight);
                            }
                        }
                        // Header pins belong to the header variant shown on page 1: first-page cells when Unique First Page Header is ticked, otherwise normal cells.
                        List<Object> headerPins = (List<Object>) headerMap.get('pins');
                        if (headerPins != null && !headerPins.isEmpty()) {
                            String styleSuffix = isLandscape ? '_landscape' : '';
                            if (hasUniqueFirstHeader) {
                                List<String> firstCells = new List<String>{ leftfirstheadertext, centerfirstheadertext, rightfirstheadertext };
                                appendBandPins(firstCells, headerfirstsectionsCount, headerPins, new List<String>{
                                    sanitizedHeaderJSON.get('first_header_left' + styleSuffix),
                                    sanitizedHeaderJSON.get('first_header_center' + styleSuffix),
                                    sanitizedHeaderJSON.get('first_header_right' + styleSuffix)
                                });
                                leftfirstheadertext = firstCells[0];
                                centerfirstheadertext = firstCells[1];
                                rightfirstheadertext = firstCells[2];
                            } else if (headersectionsCount != null && headersectionsCount > 0) {
                                List<String> normalCells = new List<String>{ leftheadertext, centerheadertext, rightheadertext };
                                appendBandPins(normalCells, headersectionsCount, headerPins, new List<String>{
                                    sanitizedHeaderJSON.get('header_left' + styleSuffix),
                                    sanitizedHeaderJSON.get('header_center' + styleSuffix),
                                    sanitizedHeaderJSON.get('header_right' + styleSuffix)
                                });
                                leftheadertext = normalCells[0];
                                centerheadertext = normalCells[1];
                                rightheadertext = normalCells[2];
                            }
                        }
                        if (headerfirstsectionsCount == null && headerDisplayMode != 'notFirst'){
                            leftfirstheadertext = leftheadertext;
                            centerfirstheadertext = centerheadertext;
                            rightfirstheadertext = rightheadertext;
                        }
                    }
                }
                if(mapjson.containsKey('footer')){
                    List<Object> footerListObject = new List<Object>();
                    Map<String, Object> footerMap = (Map<String, Object>) mapjson.get('footer');
                    footersectionsCount = Integer.valueOf(footerMap.get('sectionsCount'));
                    joinBandColumns(sanitizedHeaderJSON, 'footer', footersectionsCount);
                    displaypagesequence = (Boolean) footerMap.get('displaypagesequence');
                    footerListObject = (List<Object>) footerMap.get('sectionsContent');
                   
                    if(!footerListObject.isEmpty()){
                        for(Object objrec : footerListObject){
                            Map<String, Object> wrec = (Map<String, Object>) objrec;  
                            if(wrec.get('indexvar') == 0){
                                leftfootertext = fitBandImages((String) wrec.get('value'), footerBandHeight);
                            } else if(wrec.get('indexvar') == 1){
                                centerfootertext = fitBandImages((String) wrec.get('value'), footerBandHeight);
                            } else if(wrec.get('indexvar') == 2){
                                rightfootertext = fitBandImages((String) wrec.get('value'), footerBandHeight);
                            }
                        }
                        List<Object> footerPins = (List<Object>) footerMap.get('pins');
                        if (footerPins != null && !footerPins.isEmpty() && footersectionsCount != null && footersectionsCount > 0) {
                            List<String> footerCells = new List<String>{ leftfootertext, centerfootertext, rightfootertext };
                            appendBandPins(footerCells, footersectionsCount, footerPins, new List<String>{
                                sanitizedHeaderJSON.get('footer_left'),
                                sanitizedHeaderJSON.get('footer_center'),
                                sanitizedHeaderJSON.get('footer_right')
                            });
                            leftfootertext = footerCells[0];
                            centerfootertext = footerCells[1];
                            rightfootertext = footerCells[2];
                        }
                    }
                }
            }
            // (a document without header and footer content keeps its body; this branch used to replace the body with "ID not found")
            Integer heightVal = Integer.valueOf(height.replace('px', ''));
            if(isLandscape == true) {
                //values for firstPage Header
                if(headerfirstsectionsCount != null){
                    headerFirstRelative = 'position:relative; width:100%;overflow:hidden;height:' + firstPageHeight +';';
                    headerFirstAbsolute = 'position:absolute; width:100%;overflow:hidden;height: '+ firstPageHeight+';';
                }
                //values for normal Headers
                //headerRelative = 'position:relative; width:100%;overflow:hidden;height:' +  (Integer.valueOf(height.replace('px', '')) + 80) + 'px;';
                //headerAbsolute = 'position:absolute; width:100%;overflow:hidden; height : '+  (Integer.valueOf(height.replace('px', '')) + 80) + 'px;';

                headerRelative = 'position:relative; width:100%;overflow:hidden; height:' + height + ';';
                headerAbsolute = 'position:absolute; width:100%;overflow:hidden; height: '+ height + ';';

                //marginHeightValue = (Integer.valueOf(height.replace('px', '')) + 80) + 'px';
                //marginFirstHeightValue = (Integer.valueOf(firstPageHeight.replace('px', '')) + 80) + 'px';

                marginHeightValue =  (Integer.valueOf(height.replace('px', '')) + 35) + 'px';
            }
            else {
                 //values for firstPage Header
                if(headerfirstsectionsCount != null){
                    headerFirstRelative = 'position:relative; width:100%;overflow:hidden;height:' + firstPageHeight +';';
                    headerFirstAbsolute = 'position:absolute; width:100%;overflow:hidden;height: '+ firstPageHeight+';';
                }
                //headerRelative = 'position:relative; width:100%;overflow:hidden;height: '+ (Integer.valueOf(height.replace('px', '')) + 30) + 'px;';
                //headerAbsolute = 'position:absolute; width:100%;overflow:hidden;height: '+ (Integer.valueOf(height.replace('px', '')) + 30) + 'px;';

                headerRelative = 'position:relative; width:100%;overflow:hidden;height:' + height + ';';
                headerAbsolute = 'position:absolute; width:100%;overflow:hidden; height : '+ height + ';';

                //marginHeightValue =  (Integer.valueOf(height.replace('px', '')) + 60) + 'px';
                //marginFirstHeightValue = (Integer.valueOf(firstPageHeight.replace('px', '')) + 40) + 'px';

                marginHeightValue =  (Integer.valueOf(height.replace('px', '')) + 30) + 'px'; //height;
            }
            //marginHeightValue =  (Integer.valueOf(height.replace('px', '')) + 10) + 'px';
            // Page 1 uses the normal header band unless a unique first-page header is enabled; keep its top margin aligned with the band shown.
            marginFirstHeightValue = headerfirstsectionsCount != null ? firstPageHeight : height;
            applyHeaderMode(headerDisplayMode, (String) pageProperries.get('margin-top'), height);
            // Flying Saucer caches images by URL and reuses the first occurrence's size; give repeated internal
            // image URLs a unique dxi query parameter so each band or body occurrence renders at its own dimensions.
            List<String> uniqueHtmlParts = makeRepeatedImageUrlsUnique(new List<String>{
                leftheadertext, centerheadertext, rightheadertext,
                leftfirstheadertext, centerfirstheadertext, rightfirstheadertext,
                leftfootertext, centerfootertext, rightfootertext,
                displayText
            });
            leftheadertext = wrapUnicodeRuns(uniqueHtmlParts[0], usedCurrencyFonts);
            centerheadertext = wrapUnicodeRuns(uniqueHtmlParts[1], usedCurrencyFonts);
            rightheadertext = wrapUnicodeRuns(uniqueHtmlParts[2], usedCurrencyFonts);
            leftfirstheadertext = wrapUnicodeRuns(uniqueHtmlParts[3], usedCurrencyFonts);
            centerfirstheadertext = wrapUnicodeRuns(uniqueHtmlParts[4], usedCurrencyFonts);
            rightfirstheadertext = wrapUnicodeRuns(uniqueHtmlParts[5], usedCurrencyFonts);
            leftfootertext = wrapUnicodeRuns(uniqueHtmlParts[6], usedCurrencyFonts);
            centerfootertext = wrapUnicodeRuns(uniqueHtmlParts[7], usedCurrencyFonts);
            rightfootertext = wrapUnicodeRuns(uniqueHtmlParts[8], usedCurrencyFonts);
            Integer printableWidthPx = computePrintableWidthPx(selectedPageSize, selectedPageOrientation, pageProperries);
            String fittedBody = fitTablesToPageWidth(uniqueHtmlParts[9], printableWidthPx);
            fittedBody = addTableLongWordBreaks(fittedBody);
            fittedBody = normalizeTextStyles(fittedBody);
            displayText = wrapUnicodeRuns(withLineSpacing(fittedBody, pageProperries.get('line-spacing')), usedCurrencyFonts);
            if (marPadList == null) {
                marPadList = new Map<String, String>();
            }
            marPadList.put('Margin-top', (String)pageProperries.get('margin-top'));
            marPadList.put('Margin-bottom', (String)pageProperries.get('margin-bottom'));
            marPadList.put('Margin-left', (String)pageProperries.get('margin-left'));
            marPadList.put('Margin-right', (String)pageProperries.get('margin-right'));
            marPadList.put('First-Page-Margin-top', (String)pageProperries.get('margin-top'));
            marPadList.put('First-Page-Margin-bottom', (String)pageProperries.get('margin-bottom'));
            marPadList.put('First-Page-Margin-left', (String)pageProperries.get('margin-left'));
            marPadList.put('First-Page-Margin-right', (String)pageProperries.get('margin-right'));
        } catch(Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.DisplayPDFController() - Constructor','Template Id-  '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
        }
        LogHandler.writesBlocked = false;
    }

    //Added by Vivek - Start
        
        /**
     * @description Encodes the input string by replacing specific characters with their corresponding HTML encoded values.
     * @param input The input string to be encoded.
     * @param fromArr Array containing characters to be replaced.
     * @param toArr Array containing corresponding HTML encoded values.
     * @return The encoded string.
     */
    private String encode(String input, String[] fromArr, String[] toArr) {
        if (input == null || input.length() == 0){ return input; }

		for (Integer i = 0; i < fromArr.size(); ++i) {
			input = input.replace(fromArr[i], toArr[i]);
		}
		
		return input; 
	}
    /**
     * @description Encodes the input string using SFDC HTML encoding.
     * @param input The input string to be encoded.
     * @return The encoded string.
     */
    public String SFDC_HTMLENCODE(String input) {
		return encode(input, html_DECODED, html_ENCODED);
	}
    //Added by Vivek- End
    
    /**
     * @description    Generates a document record and inserts it into Salesforce
     * @param          templateId       ID of the document template
     * @param          quoteId          ID of the associated quote
     * @param          pdfbody          Body content of the PDF document
     * @param          pdfheaderfooter  Header and footer content of the PDF document
     * @return         ID               ID of the inserted document record
     */
  /* changes done by reethika Parameter templatedId changed to documentId and document record Insertion
   logic changed to document updation logic*/
    @AuraEnabled
    public static string generateDocument(ID documentId, String quoteId, String pdfbody, String pdfheaderfooter){
        try{
            List<Document__c> doctobeinserted=new List<Document__c>();
            
            Document__c docrec=new Document__c();
            docrec.Document_Content__c=pdfheaderfooter;
            Integer bodyLength = 100000;
            Integer totalDocNumber = (pdfbody.length()/bodyLength) +1;
            List<Document__c> docList = new List<Document__c>();
            Integer startBody=0;
            Integer endBody = 0;
            for (integer i=0; i<totalDocNumber; i++){
                Document__c sectionContentRecord = new Document__c();
                endBody = startBody + bodyLength;
                endBody = endBody>pdfbody.length() ? pdfbody.length() : endBody;
                String contentChunk = pdfbody.substring(startBody, endBody);
                sectionContentRecord.Sequence__c = i;
                sectionContentRecord.Document_Body__c = contentChunk;
                sectionContentRecord.DxCPQ__External_Id__c = documentId;
            	//sectionContentRecord.Document_Template__c = templateId;
            	//sectionContentRecord.Document_Content__c = String.valueof(headerFooterSectionMap).replace('\"header\"=','\"header\":').replace('\"footer\"=','\"footer\":');
                docList.add(sectionContentRecord);
                startBody = endBody;
            }
            
            //docrec.Document_Body__c=pdfbody;
            //docrec.Document_Template__c=templateId;
            docrec.Object_Id__c=quoteId;
            docrec.Id=documentId;
            docrec.DxCPQ__Sequence__c = -1;
            doctobeinserted.add(docrec);
            Savepoint sp = Database.setSavepoint();
            List<Database.SaveResult> sResult = safe.doUpdate(doctobeinserted);
            List<String> errorList = Safely.safeClassExceptionHandlerInsert(sResult);
            if(errorList.size()>0) {
                Database.rollback(sp);
                throw new SafeClassException(String.join( errorList, ', ' ));
            }
            
            List<Database.SaveResult> sResult1 = safe.doInsert(docList);
            List<String> errorList1 = Safely.safeClassExceptionHandlerInsert(sResult1);
            
            if(errorList1.size()>0) {
                Database.rollback(sp);
                throw new SafeClassException(String.join( errorList1, ', ' ));
            }
            List <Id> insertedDocumentIds = new List<Id> ();
            for(Integer i=0;i<sResult1.size();i++) {
                if(sResult1.get(i).isSuccess()) {
                    if(sResult1.get(i).getId() != null) {
                        System.debug('sResult1- '+sResult1.get(i).getId());
                        insertedDocumentIds.add(sResult1.get(i).getId());
                    }
                } else if (!sResult1.get(i).isSuccess()) {
                    Database.Error error = sResult1.get(i).getErrors().get(0);
                    String failedDML = error.getMessage();
                    insertedDocumentIds[i] = null;
                    throw new SafeClassException(String.join( new List<String> {failedDML}, ', '));
                }
            }
            return documentId;
        } catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.generateDocument()','document Id- '+documentId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            return null;
        }     
    }
    
    /**
     * @description    Generates a PDF attachment for a given document ID and quote ID
     * @param          documentid  ID of the document for which the PDF is generated
     * @param          quoteId     Quote ID used for naming the PDF attachment
     * @return         ID          ID of the generated PDF attachment
     */
    @AuraEnabled
    public static string generatePDFAttachment(ID documentid, String quoteId, String pageProperties){
        try{
            Pagereference pg = Page.renderAsPdfLWC;
            pg.getParameters().put('documentid', documentid);

            if(pageProperties != null){
                Map<String, Object> jsonDataMap = (Map<String, Object>) JSON.deserializeUntyped(pageProperties);
				selectedPageSize = (String)jsonDataMap.get('pageSize');
                selectedPageOrientation = (String)jsonDataMap.get('pageOrientation');
                selectedSize = pageSizeCss(selectedPageSize, selectedPageOrientation);
                pg.getParameters().put('selectedPageSize', selectedPageSize);
                pg.getParameters().put('selectedPageOrientation', selectedPageOrientation);
            }
            Id insertedattachmentId;
            Attachment objAttachment = new Attachment();
            objAttachment.Name = quoteId+'.pdf';
            objAttachment.ParentId = documentid;
            
            if(!Test.isrunningTest()){
                objAttachment.Body = pg.getContentAsPDF(); 
            } else {
                objAttachment.Body = Blob.valueof('text');
            }
            
            objAttachment.IsPrivate = false;
            // The PDF holds its own copy of the chart images, so the temporary ones can go.
            PdfChartService.removeImages(documentid);
            List<Attachment> atttobeinserted=new List<Attachment>();
            atttobeinserted.add(objAttachment);
            Savepoint sp = Database.setSavepoint();
            List<Database.SaveResult> sResult = safe.doInsert(atttobeinserted);
            List<String> errorList = Safely.safeClassExceptionHandlerInsert(sResult);
            
            if(errorList.size()>0){
                Database.rollback(sp);
                throw new SafeClassException(String.join( errorList, ', ' ));
            }
            
            for(Integer i=0;i<sResult.size();i++){
                if (sResult.get(i).isSuccess()){
                    Id attachmentid=sResult.get(i).getId();
                    if(attachmentid!=null) {
                        insertedattachmentId = attachmentid;
                    }
                }else if (!sResult.get(i).isSuccess()){
                    Database.Error error = sResult.get(i).getErrors().get(0);
                    LogHandler.createLog((Id) null,'DisplayPDFController.generatePDFAttachment()','documentid ->  '+documentid+' '+'Database Error while saving the result --> ',String.valueof(error),'Exception');
                }            
            }
            
            return insertedattachmentId;   
        }
        catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.generatePDFAttachment()','documentid ->  '+documentid+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            throw new AuraHandledException(ex.getMessage());
        }        
    }
    
    /**
     * @description             Saves a PDF attachment to a Quote record.
     * @param     documentid    (ID) ID of the PDF document to be saved.
     * @param     quoteId       (String) ID of the Quote record to which the PDF will be attached.
     * @param     pdfMode       (String) Mode of the PDF operation.
     * @param     pdfName       (String) Name of the PDF file.
     * @return                  (String) ID of the inserted Attachment record.
     */
    @AuraEnabled
    public static string savePDFtoQuote(ID documentid, String quoteId, String pdfMode, String pdfName){ 
        try{ 
            Attachment arec = [SELECT Name, Body,id FROM Attachment WHERE id = :documentid WITH SECURITY_ENFORCED];
            Attachment objAttachment = New Attachment(Body = arec.Body); 
            objAttachment.name = pdfName+'.pdf';
            objAttachment.parentID = quoteId;
            
            List<Attachment> atttobedeleted=new List<Attachment>();
            atttobedeleted.add(arec);
            Savepoint sp = Database.setSavepoint();
            List<Database.DeleteResult> deleteResult = safe.doDelete(atttobedeleted);
            List<String> errorList = Safely.safeClassExceptionHandlerDelete(deleteResult);
            
            if(errorList.size()>0){
                Database.rollback(sp);
                throw new SafeClassException(String.join( errorList, ', ' ));
            }
            
            Id insertedattachmentId;
            List<Attachment> atttobeinserted=new List<Attachment>();
            atttobeinserted.add(objAttachment);
            List<Database.SaveResult> sResult = safe.doInsert(atttobeinserted);
            List<String> errorList1 = Safely.safeClassExceptionHandlerInsert(sResult);
            
            if(errorList1.size()>0){
                Database.rollback(sp);
                throw new SafeClassException(String.join( errorList1, ', ' ));
            }
            
            for(Integer i=0;i<sResult.size();i++){
                if (sResult.get(i).isSuccess()){
                    Id attachmentid=sResult.get(i).getId();
                    if(attachmentid!=null)
                    {
                        insertedattachmentId=attachmentid;
                    }
                }else if (!sResult.get(i).isSuccess()){
                    Database.Error error = sResult.get(i).getErrors().get(0);
                    LogHandler.createLog((Id) null,'DisplayPDFController.savePDFtoQuote()','documentid ->  '+documentid+' '+'Database Error while saving the result --> ',String.valueof(error),'Exception');
                }                
            }
            return String.Valueof(insertedattachmentId);
        } catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.savePDFtoQuote()','documentid ->  '+documentid+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            throw new AuraHandledException(ex.getMessage());
        }       
    }    
    
    /**
    * @description    Retrieves the sections of a document template by its ID. changes done by Reethika - Dynamically selected class is called using interface and map is returned from that class
                        Dynamically selected flow will be executed and the string returned from flow is deserailised to map and final map
                        is constructed . mergefieldsclass parameters got changed from size 3 to 4, an extra parameter of replaceData (datatype-Map)
                        is added.
    * @param          templateId   ID of the document template
    * @param          recordId     ID of the record related to the document template
    * @param          objectApiName   API name of the object related to the document template
    * @return         Map<String,Object>  List of document template sections
    */
    /**
    * @description Runs the Apex class and the Flow that a template names (its process) and returns their values, which fill the
    *              %%placeholders%% of the template. Shared by the Generate PDF screen and the generation that runs on the server.
    *              A class or flow that is gone (deleted, deactivated) is skipped and logged instead of stopping the generation.
    */
    public static Map<String,Object> runTemplateProcess(Id templateId, String recordId) {
        Map<String,Object> replaceData = new Map<String,Object>();
        List<Document_Template__c> templateData = [SELECT ClassId__c, FlowId__c FROM Document_Template__c WHERE Id = :templateId WITH SECURITY_ENFORCED];
        if (templateData.isEmpty()) { return replaceData; }
        if (!String.isEmpty(templateData[0].ClassId__c)) {
            List<ApexClass> classnames = [SELECT Name, NamespacePrefix FROM ApexClass WHERE Id = :templateData[0].ClassId__c WITH SECURITY_ENFORCED];
            Type handlerType = classnames.isEmpty() ? null : TypeLookup.forName(classnames[0].Name, classnames[0].NamespacePrefix);
            if (handlerType == null) {
                LogHandler.createLog((Id) null, 'DisplayPDFController.runTemplateProcess()', 'The Apex class of template ' + templateId + ' was not found.', 'The Apex class of the template is missing; its values are left out.', 'Information');
            } else {
                DXHandlerInterface api = (DXHandlerInterface) handlerType.newInstance();
                Map<String,Object> tempData = new Map<String,Object>{ 'templateId' => templateId, 'recordId' => recordId };
                Map<String,Object> fromClass = api.execute(tempData);
                if (fromClass != null) { replaceData.putAll(fromClass); }
            }
        }
        if (!String.isEmpty(templateData[0].FlowId__c)) {
            List<FlowDefinitionView> flownames = [SELECT Label, ApiName, NamespacePrefix, Id, DurableId FROM FlowDefinitionView WHERE ProcessType='AutoLaunchedFlow' AND IsActive=True AND DurableId=:templateData[0].FlowId__c WITH SECURITY_ENFORCED];
            if (flownames.isEmpty()) {
                LogHandler.createLog((Id) null, 'DisplayPDFController.runTemplateProcess()', 'The flow of template ' + templateId + ' is not active or not found.', 'The flow of the template is not active; its values are left out.', 'Information');
            } else {
                Flow.Interview myFlow = String.isBlank(flownames[0].NamespacePrefix)
                    ? Flow.Interview.createInterview('', flownames[0].ApiName, new Map<String,Object>{ 'recordIdVal' => recordId })
                    : Flow.Interview.createInterview(flownames[0].NamespacePrefix, flownames[0].ApiName, new Map<String,Object>{ 'recordIdVal' => recordId });
                myFlow.start();
                String data = (String) myFlow.getVariableValue('genericData');
                if (!String.isEmpty(data)) {
                    replaceData.putAll((Map<String, Object>) JSON.deserializeUntyped(data));
                }
            }
        }
        return replaceData;
    }

    /**
    * @description The sections of ONE record ready to print, for generation without the browser (Flow action, API, chained Queueable):
    *              what the Generate PDF screen shows. Values of the template's class and flow, translations, embedded tables and merge
    *              fields are applied, and a section whose visibility rule is not met for the record is left out.
    */
    public static List<Document_Template_Section__c> getTemplateSectionsForRecord(Id templateId, Id recordId) {
        String objectApiName = recordId.getSObjectType().getDescribe().getName();
        List<Document_Template_Section__c> sections = [SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c, New_Page__c, Sequence__c, Section_Visibility_Rule__c FROM Document_Template_Section__c WHERE Document_Template__c = :templateId WITH SECURITY_ENFORCED ORDER BY Sequence__c ASC];
        Map<Id, String> ruleOfSection = new Map<Id, String>();
        Set<Id> ruleIds = new Set<Id>();
        for (Document_Template_Section__c section : sections) {
            if (section.Section_Visibility_Rule__c != null) { ruleOfSection.put(section.Id, section.Section_Visibility_Rule__c); ruleIds.add(section.Section_Visibility_Rule__c); }
        }
        Map<Id, Rule__c> rules = new Map<Id, Rule__c>([SELECT Id, Rule_Expression__c, (SELECT Name, Condition_Field__c, Operator__c, Value__c FROM Rule_Conditions__r) FROM Rule__c WHERE Id IN :ruleIds WITH SECURITY_ENFORCED]);
        Map<String, Object> record = new Map<String, Object>();
        if (!ruleIds.isEmpty()) {
            String fields = String.join(new List<String>(Schema.getGlobalDescribe().get(objectApiName).getDescribe().fields.getMap().keySet()), ', ');
            List<SObject> records = Database.query('SELECT ' + fields + ' FROM ' + String.escapeSingleQuotes(objectApiName) + ' WHERE Id = :recordId');
            if (!records.isEmpty()) { record = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(records[0])); }
        }

        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(sections, recordId, runTemplateProcess(templateId, recordId));
        List<Document_Template_Section__c> visible = new List<Document_Template_Section__c>();
        for (Document_Template_Section__c section : merged) {
            Rule__c rule = rules.get(ruleOfSection.get(section.Id));
            if (rule == null || SectionVisibility.isVisible(rule.Rule_Expression__c, rule.Rule_Conditions__r, record)) { visible.add(section); }
        }
        return visible;
    }

    @AuraEnabled
    public static Map<String,Object> getTemplateSections(ID templateId, String recordId, String objectApiName){ 
        try{
            Map<String,Object> templatecontentsData=new Map<String,Object>();
            List<Document_Template_Section__c> selectedTemplateContents=[select id,name,Section_Content__c,Section_Details__c, Type__c, New_Page__c, Sequence__c, Section_Visibility_Rule__c from Document_Template_Section__c where Document_Template__c=:templateId WITH SECURITY_ENFORCED ORDER BY Sequence__c ASC];
            //code added by Tanmayee and Bhavya
            List<Id> sectionVisibilityId = new List<Id>();
            for(Document_Template_Section__c sec:selectedTemplateContents){
                sectionVisibilityId.add(sec.Section_Visibility_Rule__c);
            }
            List<Rule__c> rules = [select Id, Name, Evaluation_Object__c,External_Id__c, Rule_Description__c, Rule_Expression__c, Rule_Service__c,Rule_Type__c, Service__c,(Select Id,Rule__c,Name,ConditionIndex__c,Condition_Field__c,DataType__c,Evaluation_Object__c,Is_Cart_Item_Condition__c,Operator__c,Value__c from Rule_Conditions__r)  from Rule__c WHERE Id IN: sectionVisibilityId];
            String queryString = 'SELECT ';
            Map<String, Schema.SObjectField> fieldMap = Schema.getGlobalDescribe().get(objectApiName).getDescribe().fields.getMap();
            for (String fieldName : fieldMap.keySet()) {
                queryString += fieldName + ', ';
            }
            queryString = queryString.removeEnd(', ') + ' FROM ' + objectApiName + ' WHERE Id = :recordId';
            List<sObject> records = Database.query(queryString);
            templatecontentsData.put('Rules',rules);            
            templatecontentsData.put('record',records);
            //Code added by Tanmayee and Bhavya ends here
            List<Document_Template__c> templateData=[SELECT ClassId__c,FlowId__c FROM Document_Template__c WHERE id=:templateId WITH SECURITY_ENFORCED];
            Map<String,Object> replaceData = runTemplateProcess(templateId, recordId);
            Id docid;
            List<Document__c> doclist=new List<Document__c>();
            Document__c doc= new Document__c();
            doc.Document_Template__c=templateId;
            if(!string.isEmpty(templateData[0].FlowId__c) || !string.isEmpty(templateData[0].ClassId__c)){
                // Only a copy for reference: when the values do not fit in the field the document must still be created.
                String tokenCopy = JSON.serialize(replaceData);
                doc.Token_Data__c = tokenCopy.length() <= 131072 ? tokenCopy : JSON.serialize(new Map<String,Object>{ 'truncated' => true, 'size' => tokenCopy.length(), 'keys' => replaceData.keySet() });
            }

            Savepoint sp = Database.setSavepoint();
            Database.SaveResult result = Database.insert(doc, false);
            if (result.isSuccess()) {
                docid= result.getId();
            } else {
                for (Database.Error error : result.getErrors()) {
                    LogHandler.createLog((Id) null,'DisplayPDFController.getTemplateSections()','Template Id- '+templateId+' '+'Database Error while saving the result --> ',String.valueof(error),'Exception');
                }
            }
            selectedTemplateContents = MergeFieldsClass.mergefieldsMethod(selectedTemplateContents,recordId,replaceData);
            templatecontentsData.put('selectedTemplateContents',selectedTemplateContents);            
            templatecontentsData.put('documentId',docid);
            return templatecontentsData;
        } catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.getTemplateSections()','templateId ->  '+templateId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            return null;
        }  
    }
        //To fetch the template sections and the rules related to the template sections
    @AuraEnabled
    public static Map<String,Object> getSectionConditions(Id templateId,String recordId,String objectApiName){
        Map<String,Object> sectionsMap = new Map<String,Object>();
        List<Document_Template_Section__c> selectedTemplateContents=[select id,Section_Content__c, Type__c, New_Page__c, Sequence__c,Section_Visibility_Rule__c from Document_Template_Section__c where Document_Template__c=:templateId WITH SECURITY_ENFORCED ORDER BY Sequence__c ASC];
        List<Id> sectionVisibilityId = new List<Id>();
        for(Document_Template_Section__c sec:selectedTemplateContents){
            sectionVisibilityId.add(sec.Section_Visibility_Rule__c);
        }
        List<Rule__c> rules = [select Id, Name, Evaluation_Object__c,External_Id__c, Rule_Description__c,Rule_Expression__c, DxCPQ__Rule_Service__c, DxCPQ__Rule_Type__c, DxCPQ__Service__c,(Select Id,DxCPQ__Rule__c,Name,DxCPQ__ConditionIndex__c,DxCPQ__Condition_Field__c,DxCPQ__DataType__c,DxCPQ__Evaluation_Object__c,DxCPQ__Is_Cart_Item_Condition__c,DxCPQ__Operator__c,DxCPQ__Value__c from DxCPQ__Rule_Conditions__r)  from DxCPQ__Rule__c WHERE Id IN: sectionVisibilityId];
        String queryString = 'SELECT ';
        Map<String, Schema.SObjectField> fieldMap = Schema.getGlobalDescribe().get(objectApiName).getDescribe().fields.getMap();
        for (String fieldName : fieldMap.keySet()) {
            queryString += fieldName + ', ';
        }
        queryString = queryString.removeEnd(', ') + ' FROM ' + objectApiName + ' WHERE Id = :recordId';
        List<sObject> records = Database.query(queryString);
        sectionsMap.put('TempSections',selectedTemplateContents);
        sectionsMap.put('Rules',rules); 
        sectionsMap.put('record',records);
        return sectionsMap;
    }
    //getting the template sections for the Multiple recordIds
    @AuraEnabled
    public static List<Document_Template_Section__c> getTemplateSectionsMulRecords(ID templateId, List<String> recordIdLst, String objectApiName){ 
        try{
            if (recordIdLst != null && recordIdLst.size() == 1) {
                return getTemplateSectionsForRecord(templateId, (Id) recordIdLst[0]);
            }
            List<Document_Template_Section__c> selectedTemplateContents=[select id,Name,Section_Content__c,Section_Details__c, Type__c, New_Page__c, Sequence__c from Document_Template_Section__c where Document_Template__c=:templateId WITH SECURITY_ENFORCED ORDER BY Sequence__c ASC];
            selectedTemplateContents = MergeFieldsClass.mergefieldsMethodMultiple(selectedTemplateContents,recordIdLst);
            return selectedTemplateContents;
        } catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.getTemplateSections()','templateId ->  '+templateId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            throw new AuraHandledException(ex.getMessage());
        }  
    }
    
    //getting the template sections for the Multiple recordIds with multiple PDFs
    @AuraEnabled
    public static Map<Id,List<Document_Template_Section__c>> getTemplateSectionsMulRecordsPDFs(ID templateId, List<String> recordIdLst, String objectApiName){ 
        try{
            Map<Id,List<Document_Template_Section__c>> docsTempLstMap = new Map<Id,List<Document_Template_Section__c>>();
            List<Document_Template_Section__c> selectedTemplateContents=[select id,Name,Section_Content__c,Section_Details__c, Type__c, New_Page__c, Sequence__c from Document_Template_Section__c where Document_Template__c=:templateId WITH SECURITY_ENFORCED ORDER BY Sequence__c ASC];
            docsTempLstMap = MergeFieldsClass.mergefieldsMethodMultiplePdf(selectedTemplateContents,recordIdLst);
            return docsTempLstMap;
        } catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.getTemplateSections()','templateId ->  '+templateId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            throw new AuraHandledException(ex.getMessage());
        }  
    }
        
    /**
     * @description    Retrieves the PDF mode based on the provided wrapper data
     * @param          wrapperdata Map containing wrapper data with key-value pairs
     * @return         String PDF mode retrieved from the wrapper data
     */
    @AuraEnabled
    public static string pdfMode(Map<String,String> wrapperdata){
        try {
            String pageSize = wrapperdata.get('pdfModes1');
            DisplayPDFController.setName();
            return pageSize;
        } catch(Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.pdfMode()','Wrapper data - '+wrapperdata+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            throw new AuraHandledException(ex.getMessage());
        }
    }
    
    /**
     * @description    Retrieves a string containing the page size
     * @return         String A string containing the page size
     */
    @AuraEnabled
    public static string setName() {
        try {
            String pageSize = 'pageSize'; 
            return 'pageSize' + pageSize;
        } catch(Exception ex) {
            throw new AuraHandledException(ex.getMessage());
        }
    }
    
    /**
     * @description    Retrieves the object name associated with a PDF by its ID
     * @param          id  String ID of the PDF
     * @return         String Object name associated with the PDF
     */
    @AuraEnabled
    public static string pdfObjectName(string id){
        try {
            return 'ObjectName is Returned';
        } catch(Exception ex) {
            throw new AuraHandledException(ex.getMessage());
        }
    }
    
    /**
     * @description    Property to store PDF modes 
     */
    @AuraEnabled
    public String pdfModes1 { get; set; }
    
    /**
     * @description Custom exception class used for handling exceptions in SafeClass.
     */    
    public class SafeClassException extends Exception{}
    
    /**
     * @description Wrapper class for header and footer values
     */
    public class HeaderFooterWrapper {

		/**
         * @description Represents a value associated with a header or footer section.
         */
        public String value { get; set; } 
        
        /**
         * @description Represents the index variable associated with a header or footer section.
         */
        public String indexvar { get; set; } 
        
        /**
         * @description Constructor for the HeaderFooterWrapper class.
         * @param value The value associated with a header or footer section.
         * @param indexvar The index variable associated with a header or footer section.
         */
        public HeaderFooterWrapper(String value, String indexvar) {
            this.value = value;
            this.indexvar = indexvar;
        }
    }
     
    /**
     * @description    Saves content versions (text or image) to Salesforce as ContentVersion records
     * @param          title           Title of the content version
     * @param          base64DataList List of maps containing base64-encoded data and record types (text or image)
     * @param          templateId      Id of the document template where the content versions should be associated
     * @return         List<Map<String, String>> List of maps containing saved record types and their corresponding Ids
     */
    @AuraEnabled(cacheable=false)
    public static List<Map<String, String>> saveContentVersion(String title, List<Map<String, String>> base64DataList, String templateId, Boolean wtImage) {
        try {
            
            List<ContentVersion> contentVersionsToInsert = new List<ContentVersion>(); 
            List<Map<String, String>> savedIds = new List<Map<String, String>>();
            Set<Id> candidateDocIds = new Set<Id>();
            Set<String> watermarkTitles = wtImage
                ? new Set<String>{ 'Text', 'Image', 'OriginalImg' }
                : new Set<String>{ 'Text', 'Image' };
            String currentWatermarkJson = '';
            if (String.isNotBlank(templateId)) {
                List<Document_Template__c> currentTemplates = [
                    SELECT Id, Watermark_Data__c
                    FROM Document_Template__c
                    WHERE Id = :templateId
                    WITH USER_MODE
                    LIMIT 1
                ];
                if (!currentTemplates.isEmpty() && String.isNotBlank(currentTemplates[0].Watermark_Data__c)) {
                    currentWatermarkJson = currentTemplates[0].Watermark_Data__c;
                }
            }

            List<ContentVersion> publishedVersions = [
                SELECT Id, ContentDocumentId, Title
                FROM ContentVersion
                WHERE FirstPublishLocationId = :templateId
                WITH USER_MODE
            ];
            for (ContentVersion cv : publishedVersions) {
                if (!wtImage && cv.Title == 'OriginalImg') {
                    continue;
                }
                Boolean isWatermarkTitle = String.isNotBlank(cv.Title) && watermarkTitles.contains(cv.Title);
                Boolean isInCurrentWatermark = String.isNotBlank(currentWatermarkJson)
                    && (currentWatermarkJson.contains(String.valueOf(cv.Id))
                        || currentWatermarkJson.contains(String.valueOf(cv.Id).left(15)));
                if (isWatermarkTitle || isInCurrentWatermark) {
                    candidateDocIds.add(cv.ContentDocumentId);
                }
            }

            if (!candidateDocIds.isEmpty()) {
                excludeReferencedDocuments(templateId, publishedVersions, candidateDocIds);
            }

            if (!candidateDocIds.isEmpty()) {
                List<ContentDocument> cdlst = [SELECT Id FROM ContentDocument WHERE Id IN :candidateDocIds WITH USER_MODE];
                if (!cdlst.isEmpty()) {
                    delete cdlst;
                }
            }
            
            for(Map<String, String> dataUrl : base64DataList) {
                String recordType = dataUrl.keySet().iterator().next();
                String data = dataUrl.get(recordType);
                if(recordType.equalsIgnoreCase('Text') || recordType.equalsIgnoreCase('Image') || recordType.equalsIgnoreCase('OriginalImg')) {
                    ContentVersion contentVersion = new ContentVersion(
                        Title = dataUrl.get('title'),
                        VersionData = EncodingUtil.base64Decode(data),
                        PathOnClient = title + '.png',
                        FirstPublishLocationId = templateId
                    );
                    
                    contentVersionsToInsert.add(contentVersion);
                }
            }
            if (Schema.sObjectType.ContentVersion.isCreateable()) {
                insert contentVersionsToInsert;
                for(ContentVersion contentVersion : contentVersionsToInsert) {
                    Map<String, String> savedId = new Map<String, String>();
                    savedId.put(contentVersion.Title, contentVersion.Id);
                    savedIds.add(savedId);
                }
                return savedIds;
            }else{
                LogHandler.createLog((Id) null,'DisplayPDFController.saveContentVersion()','Insufficient permissions to create ContentVersion records. ','Insufficient permissions to create ContentVersion records.', 'Insufficient permissions');
                return null;
            }        
       
    } catch(Exception ex) {
        LogHandler.createLog((Id) null,'DisplayPDFController.saveContentVersion()','Failed to create the Contentversion records '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Failed to create the Contentversion records');  
        return null;
            }
    }

    /**
     * @description Removes from candidateDocIds any ContentDocument referenced by sections, clauses,
     *              translations, or another template's watermark so saving a watermark only deletes stale
     *              watermark files of this template.
     */
    private static void excludeReferencedDocuments(
        String templateId,
        List<ContentVersion> publishedVersions,
        Set<Id> candidateDocIds
    ) {
        Map<Id, Set<String>> tokensByDocId = new Map<Id, Set<String>>();
        for (ContentVersion cv : [
            SELECT Id, ContentDocumentId
            FROM ContentVersion
            WHERE ContentDocumentId IN :candidateDocIds
            WITH USER_MODE
        ]) {
            Set<String> tokens = tokensByDocId.get(cv.ContentDocumentId);
            if (tokens == null) {
                tokens = new Set<String>();
                tokensByDocId.put(cv.ContentDocumentId, tokens);
            }
            String cvId = String.valueOf(cv.Id);
            String cdId = String.valueOf(cv.ContentDocumentId);
            tokens.add(cvId);
            tokens.add(cvId.left(15));
            tokens.add(cdId);
            tokens.add(cdId.left(15));
        }

        Set<Id> protectedDocIds = new Set<Id>();
        for (Document_Template__c other : [
            SELECT Id, Watermark_Data__c
            FROM Document_Template__c
            WHERE Id != :templateId
            WITH USER_MODE
            LIMIT 50000
        ]) {
            collectReferencedDocIds(other.Watermark_Data__c, tokensByDocId, protectedDocIds);
        }

        for (Document_Template_Section__c sec : [
            SELECT Section_Content__c, Section_Details__c, Header_Content__c, Layout_Details__c,
                   Document_Clause__c, Document_Clause__r.Body__c
            FROM Document_Template_Section__c
            WITH USER_MODE
            LIMIT 50000
        ]) {
            collectReferencedDocIds(sec.Section_Content__c, tokensByDocId, protectedDocIds);
            collectReferencedDocIds(sec.Section_Details__c, tokensByDocId, protectedDocIds);
            collectReferencedDocIds(sec.Header_Content__c, tokensByDocId, protectedDocIds);
            collectReferencedDocIds(sec.Layout_Details__c, tokensByDocId, protectedDocIds);
            if (sec.Document_Clause__c != null) {
                collectReferencedDocIds(sec.Document_Clause__r.Body__c, tokensByDocId, protectedDocIds);
            }
        }

        for (Translator__c tr : [
            SELECT Translated_Value__c
            FROM Translator__c
            WITH USER_MODE
            LIMIT 50000
        ]) {
            collectReferencedDocIds(tr.Translated_Value__c, tokensByDocId, protectedDocIds);
        }

        candidateDocIds.removeAll(protectedDocIds);
    }

    private static void collectReferencedDocIds(
        String haystack,
        Map<Id, Set<String>> tokensByDocId,
        Set<Id> protectedDocIds
    ) {
        if (String.isBlank(haystack)) {
            return;
        }
        for (Id docId : tokensByDocId.keySet()) {
            if (protectedDocIds.contains(docId)) {
                continue;
            }
            for (String token : tokensByDocId.get(docId)) {
                if (haystack.contains(token)) {
                    protectedDocIds.add(docId);
                    break;
                }
            }
        }
    }
    
   /**
     * @description   					Retrieves data of a document template by its ID
     * @param 			templateId 		String ID of the document template
     * @return           				Document_Template__c
     */
    @AuraEnabled
    public static Document_Template__c getDocumentTemplateData(String templateId) {
        try {
            Document_Template__c dtData = [SELECT Id, Name,Watermark_Data__c FROM Document_Template__c  
                                           WHERE Id = :templateId WITH USER_MODE LIMIT 1];
            return dtData;
        } catch(Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.getDocumentTemplateData()','Template Id- '+templateId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            return null;
        }
    }
    
    public static String sanitizeCss(String cssString) {
        if (cssString == null) {
            return '';   // a template with no styles for one of the header or footer columns
        }
        cssString = cssString.replaceAll('\\s+', ' ');
        cssString = cssString.replaceAll('[\\n\\r]+', '');
        return cssString.trim();
    }
    
    // Smallest left and right padding (px) of a header or footer cell. Without it the text touches the page edge and the PDF engine lays the cell out wrongly.
    public static final Integer MIN_SIDE_PADDING_PX = 10;

    // Raises padding-left / padding-right given in px to the minimum, and adds them when the cell has neither them nor a "padding:" shorthand
    // (the shorthand is left as the author wrote it). Other units (em, %) and larger values are not touched.
    public static String ensureMinimumSidePadding(String css) {
        if (css == null) {
            return null;
        }
        for (String side : new List<String>{ 'left', 'right' }) {
            Matcher found = Pattern.compile('(?i)(padding-' + side + '\\s*:\\s*)(-?\\d+(?:\\.\\d+)?)(px)').matcher(css);
            Boolean present = false;
            String rebuilt = '';
            Integer copiedUpTo = 0;
            while (found.find()) {
                present = true;
                if (Decimal.valueOf(found.group(2)) < MIN_SIDE_PADDING_PX) {
                    rebuilt += css.substring(copiedUpTo, found.start(2)) + MIN_SIDE_PADDING_PX;
                    copiedUpTo = found.end(2);
                }
            }
            if (present) {
                css = rebuilt + css.substring(copiedUpTo);
            } else if (!Pattern.compile('(?i)(^|[\\s;{])padding(-' + side + ')?\\s*:').matcher(css).find() && css.lastIndexOf('}') >= 0) {
                Integer close = css.lastIndexOf('}');
                css = css.substring(0, close) + ' padding-' + side + ': ' + MIN_SIDE_PADDING_PX + 'px; ' + css.substring(close);
            }
        }
        return css;
    }

    private static Boolean isHeaderOrFooterStyle(String key) {
        return key != null && (key.startsWith('header_') || key.startsWith('first_header_') || key.startsWith('footer_'));
    }

    // Saved page settings give every header and footer cell "width: 100%". The side padding then comes on top of the full column, so the cell is
    // wider than its column and right-aligned text slides off the page. Without it the cell takes the column width including its padding.
    private static String removeFullWidth(String css) {
        return css == null ? null : css.replaceAll('(?i)([;{]\\s*)width\\s*:\\s*100%\\s*;?', '$1');
    }

    // Left and right margins of a header (footer) belong to the band as a whole. Between two columns they are turned into padding: the text stays
    // where it is, and the line and background of the band are not broken by a gap.
    @TestVisible
    private static void joinBandColumns(Map<String, String> styles, String band, Integer count) {
        if (count == null || count < 2) {
            return;
        }
        List<String> columns = new List<String>{ 'left', 'center', 'right' };
        Integer used = Math.min(count, 3);
        for (String key : new List<String>(styles.keySet())) {
            String css = styles.get(key);
            for (Integer i = 0; css != null && i < used; i++) {
                if (!Pattern.compile('^div\\.' + band + '_' + columns[i] + '\\s*\\{').matcher(css).find()) {
                    continue;
                }
                if (i > 0) {
                    css = marginToPadding(css, 'left');
                }
                if (i < used - 1) {
                    css = marginToPadding(css, 'right');
                }
                styles.put(key, css);
                break;
            }
        }
    }

    private static String marginToPadding(String css, String side) {
        Matcher margin = Pattern.compile('(?i)[;{]\\s*margin-' + side + '\\s*:\\s*(\\d+(?:\\.\\d+)?)px').matcher(css);
        if (!margin.find() || Decimal.valueOf(margin.group(1)) == 0) {
            return css;
        }
        Decimal width = Decimal.valueOf(margin.group(1));
        String moved = css.substring(0, margin.start(1)) + '0' + css.substring(margin.end(1));
        Matcher padding = Pattern.compile('(?i)[;{]\\s*padding-' + side + '\\s*:\\s*(\\d+(?:\\.\\d+)?)px').matcher(moved);
        if (!padding.find()) {
            return css; // a "padding:" shorthand written by hand: leave the cell as it is
        }
        return moved.substring(0, padding.start(1)) + (Decimal.valueOf(padding.group(1)) + width).toPlainString() + moved.substring(padding.end(1));
    }

    public static Map<String, String> getSanitizedHeaderJSON(Map<String, String> headerProperties) {
        Map<String, String> sanitizedHeaderJSON = new Map<String, String>();
        for (String key : headerProperties.keySet()) {
            String css = sanitizeCss(headerProperties.get(key));
            sanitizedHeaderJSON.put(key, isHeaderOrFooterStyle(key) ? ensureMinimumSidePadding(removeFullWidth(css)) : css);
        }
        return sanitizedHeaderJSON;
    }

    /**
     * @description Returns the header display mode ('all', 'first', or 'notFirst') from a header section JSON string.
     *              Missing, null, malformed, or unrecognized values default to 'all'.
     * @param headerSectionJson JSON string stored in the Header section's Section_Content__c.
     * @return String 'all', 'first', or 'notFirst'
     */
    public static String headerMode(String headerSectionJson) {
        if (String.isBlank(headerSectionJson)) {
            return 'all';
        }
        try {
            Object parsed = JSON.deserializeUntyped(headerSectionJson);
            if (parsed instanceof Map<String, Object>) {
                return headerModeFromMap((Map<String, Object>) parsed);
            }
        } catch (Exception ex) {
            // Bad JSON falls back to the default mode.
        }
        return 'all';
    }

    private static String headerModeFromMap(Map<String, Object> headerMap) {
        if (headerMap == null) {
            return 'all';
        }
        Object raw = headerMap.get('displayOn');
        if (raw == 'first' || raw == 'notFirst') {
            return (String) raw;
        }
        return 'all';
    }

    // Applies 'first' or 'notFirst' header suppression using the existing Visualforce page bindings.
    private void applyHeaderMode(String mode, String marginTop, String normalHeight) {
        String topMargin = String.isBlank(marginTop) ? '0px' : marginTop;
        if (mode == 'first') {
            // Without a unique first-page header, @page :first inherits element(header_*) from @page;
            // point page 1 at first_header_* with the normal styles and height before clearing normal rules.
            if (headerfirstsectionsCount == null && headersectionsCount != null) {
                headerfirstsectionsCount = headersectionsCount;
                headerFirstRelative = 'position:relative; width:100%;overflow:hidden;height:' + normalHeight + ';';
                headerFirstAbsolute = 'position:absolute; width:100%;overflow:hidden;height:' + normalHeight + ';';
                marginFirstHeightValue = normalHeight;
                copyNormalHeaderStylesToFirstPage();
            }
            leftheadertext = '';
            centerheadertext = '';
            rightheadertext = '';
            headerRelative = 'position:relative; width:100%;overflow:hidden;height:0px;';
            headerAbsolute = 'position:absolute; width:100%;overflow:hidden;height:0px;';
            marginHeightValue = topMargin;
            clearHeaderRules('header_');
        } else if (mode == 'notFirst') {
            // Ensure @page :first overrides @top-* with empty first_header_* instead of inheriting normal header_*.
            if (headerfirstsectionsCount == null && headersectionsCount != null) {
                headerfirstsectionsCount = headersectionsCount;
            }
            leftfirstheadertext = '';
            centerfirstheadertext = '';
            rightfirstheadertext = '';
            headerFirstRelative = 'position:relative; width:100%;overflow:hidden;height:0px;';
            headerFirstAbsolute = 'position:absolute; width:100%;overflow:hidden;height:0px;';
            marginFirstHeightValue = topMargin;
            clearHeaderRules('first_header_');
        }
    }

    private void copyNormalHeaderStylesToFirstPage() {
        for (String suffix : new List<String>{ 'left', 'center', 'right', 'left_landscape', 'center_landscape', 'right_landscape' }) {
            String normalKey = 'header_' + suffix;
            String firstKey = 'first_header_' + suffix;
            String css = styleList.get(normalKey);
            if (css != null) {
                styleList.put(firstKey, css.replace('div.header_', 'div.first_header_').replace('running(header_', 'running(first_header_'));
            }
            String sanitizedCss = sanitizedHeaderJSON.get(normalKey);
            if (sanitizedCss != null) {
                sanitizedHeaderJSON.put(firstKey, sanitizedCss.replace('div.header_', 'div.first_header_').replace('running(header_', 'running(first_header_'));
            }
        }
    }

    private void clearHeaderRules(String prefix) {
        for (String side : new List<String>{ 'left', 'center', 'right' }) {
            String name = prefix + side;
            String minimal = 'div.' + name + ' { position: running(' + name + '); }';
            styleList.put(name, minimal);
            styleList.put(name + '_landscape', minimal);
            sanitizedHeaderJSON.put(name, minimal);
            sanitizedHeaderJSON.put(name + '_landscape', minimal);
        }
    }

    private static final Decimal PX_TO_MM = 25.4 / 96.0;
    private static final Pattern PADDING_LEFT_PX_PATTERN = Pattern.compile('(?i)(?:^|[\\s;{])padding-left\\s*:\\s*(-?\\d+(?:\\.\\d+)?)px');

    private static Decimal parseLeftPaddingPx(String css) {
        if (String.isBlank(css)) {
            return 0;
        }
        Matcher m = PADDING_LEFT_PX_PATTERN.matcher(css);
        Decimal px = null;
        while (m.find()) {
            px = Decimal.valueOf(m.group(1));
        }
        if (px == null) {
            return 0;
        }
        return px < MIN_SIDE_PADDING_PX ? MIN_SIDE_PADDING_PX : px;
    }

    // Appends header or footer pins as absolutely positioned elements inside the cell under each pin's xMm,
    // compensating for the cell's effective left padding (in mm) so printed x aligns with sheet-left xMm.
    private static void appendBandPins(List<String> cellTexts, Integer count, List<Object> pins, List<String> cellStyles) {
        Integer cellCount = count == null ? 0 : Math.min(count, 3);
        if (cellCount <= 0 || pins == null || pins.isEmpty()) {
            return;
        }
        Decimal cellWidthMm = 210.0 / cellCount;
        for (Object obj : pins) {
            if (!(obj instanceof Map<String, Object>)) { continue; }
            Map<String, Object> pin = (Map<String, Object>) obj;
            Decimal xMm = pin.get('xMm') == null ? 0 : Decimal.valueOf(String.valueOf(pin.get('xMm')));
            Decimal yMm = pin.get('yMm') == null ? 0 : Decimal.valueOf(String.valueOf(pin.get('yMm')));
            Integer widthMm = pin.get('widthMm') == null ? 50 : Decimal.valueOf(String.valueOf(pin.get('widthMm'))).intValue();
            Integer heightMm = (pin.get('heightMm') == null || String.isBlank(String.valueOf(pin.get('heightMm'))))
                ? null
                : Decimal.valueOf(String.valueOf(pin.get('heightMm'))).intValue();
            Integer cellIndex = Math.min(cellCount - 1, Math.max(0, (Integer) Math.floor(xMm / cellWidthMm)));
            Decimal padPx = (cellStyles != null && cellIndex < cellStyles.size())
                ? parseLeftPaddingPx(cellStyles[cellIndex])
                : 0;
            Decimal padMm = padPx * PX_TO_MM;
            Decimal rawLeftMm = xMm - (cellIndex * cellWidthMm) - padMm;
            Decimal clampedLeftMm = rawLeftMm < -padMm ? -padMm : rawLeftMm;
            Decimal leftMm = clampedLeftMm.setScale(2, RoundingMode.HALF_UP);

            String imageId = (String) pin.get('imageId');
            String text = (String) pin.get('text');
            String innerBody = '';
            if (String.isNotBlank(imageId)) {
                String heightStyle = heightMm == null ? 'auto' : heightMm + 'mm';
                innerBody += '<img src="/sfc/servlet.shepherd/version/download/' + imageId + '" style="width:' + widthMm + 'mm; height:' + heightStyle + ';">';
            }
            if (String.isNotBlank(text) || String.isBlank(imageId)) {
                if (String.isNotBlank(innerBody)) {
                    innerBody += '<br/>';
                }
                innerBody += String.valueOf(text == null ? '' : text).escapeHtml4().replace('\r', '').replace('\n', '<br/>');
            }
            String pinHtml = '<div style="position:absolute; left:' + formatMm(leftMm) + 'mm; top:' + formatMm(yMm) + 'mm; width:' + widthMm + 'mm;">'
                + innerBody + '</div>';
            String existing = cellTexts[cellIndex] == null ? '' : cellTexts[cellIndex];
            cellTexts[cellIndex] = existing + pinHtml;
        }
    }

    private static final Set<String> VALID_PAGE_SIZES = new Set<String>{
        'A3', 'A4', 'A5', 'B4', 'B5', 'Letter', 'Legal', 'Ledger'
    };

    /**
     * @description Resolves the effective PDF page size and orientation from explicit page parameters,
     *              falling back to the template's saved pageSetup JSON, and then to A4 Portrait.
     * @param paramSize Explicit page size parameter (blank means use template setting).
     * @param paramOrientation Explicit orientation parameter (blank means use template setting).
     * @param templatePropertiesJson Template PDF_Page_Properties__c JSON string.
     * @return Map with keys 'size' and 'orientation', validated against the supported presets.
     */
    public static Map<String, String> resolvePageSetup(String paramSize, String paramOrientation, String templatePropertiesJson) {
        String templateSize;
        String templateOrientation;
        if (String.isNotBlank(templatePropertiesJson)) {
            try {
                Object parsed = JSON.deserializeUntyped(templatePropertiesJson);
                if (parsed instanceof Map<String, Object>) {
                    Object rawSetup = ((Map<String, Object>) parsed).get('pageSetup');
                    if (rawSetup instanceof Map<String, Object>) {
                        Map<String, Object> setupMap = (Map<String, Object>) rawSetup;
                        if (setupMap.get('size') != null) {
                            templateSize = String.valueOf(setupMap.get('size'));
                        }
                        if (setupMap.get('orientation') != null) {
                            templateOrientation = String.valueOf(setupMap.get('orientation'));
                        }
                    }
                }
            } catch (Exception ex) {
                // Malformed JSON falls back to A4 Portrait.
            }
        }
        String rawSize = String.isNotBlank(paramSize) ? paramSize : templateSize;
        String resolvedSize = (rawSize != null && VALID_PAGE_SIZES.contains(rawSize)) ? rawSize : 'A4';
        String rawOrientation = String.isNotBlank(paramOrientation) ? paramOrientation : templateOrientation;
        String resolvedOrientation = rawOrientation == 'Landscape' ? 'Landscape' : 'Portrait';
        return new Map<String, String>{
            'size' => resolvedSize,
            'orientation' => resolvedOrientation
        };
    }

    /**
     * @description Builds the CSS @page `size` property value from a logical page size and orientation.
     *              The Visualforce PDF engine does not recognize the `B5` keyword (falling back to A4 portrait),
     *              so B5 is emitted as explicit CSS Paged Media millimeter lengths while all other sizes keep
     *              the standard `<size> <orientation>` string.
     * @param size Logical page size (e.g., 'A4', 'B5', 'Letter').
     * @param orientation Page orientation ('Portrait' or 'Landscape').
     * @return CSS `size` value suitable for `@page { size: ...; }`.
     */
    public static String pageSizeCss(String size, String orientation) {
        if (size == 'B5') {
            return orientation == 'Landscape' ? '250mm 176mm' : '176mm 250mm';
        }
        return size + ' ' + orientation;
    }

    private static String formatMm(Decimal val) {
        Decimal stripped = val.stripTrailingZeros();
        return stripped.scale() <= 0 ? String.valueOf(stripped.longValue()) : stripped.toPlainString();
    }

    private static final Integer PAGE_INSET_HORIZONTAL_PX = 76;
    private static final Integer MIN_AUTO_COL_PX = 36;
    private static final Integer MIN_SCALED_COL_PX = 20;
    private static final Integer WORD_BREAK_CHUNK = 12;

    private static final Map<String, List<Decimal>> TABLE_SHEET_MM = new Map<String, List<Decimal>>{
        'A3' => new List<Decimal>{ 297, 420 },
        'A4' => new List<Decimal>{ 210, 297 },
        'A5' => new List<Decimal>{ 148, 210 },
        'B4' => new List<Decimal>{ 250, 353 },
        'B5' => new List<Decimal>{ 176, 250 },
        'Letter' => new List<Decimal>{ 215.9, 279.4 },
        'Legal' => new List<Decimal>{ 215.9, 355.6 },
        'Ledger' => new List<Decimal>{ 279.4, 431.8 }
    };

    /**
     * @description Computes the printable body width in CSS pixels after subtracting page horizontal margins
     *              and the 76px body + content padding of renderAsPdfLWC.
     */
    @TestVisible
    private static Integer computePrintableWidthPx(String size, String orientation, Map<String, Object> margins) {
        List<Decimal> dims = TABLE_SHEET_MM.containsKey(size) ? TABLE_SHEET_MM.get(size) : TABLE_SHEET_MM.get('A4');
        Decimal widthMm = orientation == 'Landscape' ? dims[1] : dims[0];
        Decimal sheetWidthPx = ((widthMm * 96) / 25.4).setScale(0, RoundingMode.HALF_UP);
        Decimal leftPx = margins == null ? 0 : Math.max(0, parseHorizontalPx(margins.get('margin-left'), sheetWidthPx));
        Decimal rightPx = margins == null ? 0 : Math.max(0, parseHorizontalPx(margins.get('margin-right'), sheetWidthPx));
        return Math.max(100, (sheetWidthPx - leftPx - rightPx - PAGE_INSET_HORIZONTAL_PX).intValue());
    }

    private static Decimal parseHorizontalPx(Object raw, Decimal percentBasePx) {
        if (raw == null) {
            return 0;
        }
        String text = String.valueOf(raw).trim();
        if (String.isBlank(text)) {
            return 0;
        }
        Matcher parts = LENGTH_PATTERN.matcher(text);
        if (!parts.matches()) {
            return 0;
        }
        Decimal num = Decimal.valueOf(parts.group(1));
        String unit = parts.group(2) == null ? 'px' : parts.group(2).toLowerCase();
        if (unit == '%') {
            return (num / 100) * percentBasePx;
        }
        Decimal factor = PX_PER_UNIT.containsKey(unit) ? PX_PER_UNIT.get(unit) : 1;
        return num * factor;
    }

    /**
     * @description Inserts invisible break opportunities inside long unbroken non-whitespace runs in table cells
     *              so Flying Saucer wraps long unbroken tokens instead of overflowing columns.
     */
    @TestVisible
    private static String addTableLongWordBreaks(String html) {
        if (String.isBlank(html)) {
            return html;
        }
        String low = html.toLowerCase();
        if (!low.contains('<td') && !low.contains('<th')) {
            return html;
        }
        List<String> pieces = new List<String>();
        Integer pieceStart = 0;
        Integer len = html.length();
        Integer cellDepth = 0;
        Integer runLen = 0;
        Integer i = 0;
        while (i < len) {
            Integer code = html.charAt(i);
            if (code == 60) { // '<'
                Integer gt = html.indexOf('>', i);
                if (gt < 0) {
                    break;
                }
                String tagLow = low.substring(i, gt + 1);
                String tagName = extractTagName(tagLow);
                if (tagName == 'td' || tagName == 'th') {
                    cellDepth++;
                    runLen = 0;
                } else if (tagName == '/td' || tagName == '/th') {
                    cellDepth = Math.max(0, cellDepth - 1);
                    runLen = 0;
                } else if (tagName == 'br' || tagName == 'p' || tagName == '/p' || tagName == 'div' || tagName == '/div' || tagName == 'tr' || tagName == '/tr' || tagName == 'li' || tagName == '/li') {
                    runLen = 0;
                }
                i = gt + 1;
                continue;
            }
            if (cellDepth > 0) {
                if (code == 32 || code == 9 || code == 10 || code == 13) {
                    runLen = 0;
                    i++;
                    continue;
                }
                if (runLen > 0 && Math.mod(runLen, WORD_BREAK_CHUNK) == 0) {
                    pieces.add(html.substring(pieceStart, i));
                    pieces.add(CJK_BREAK);
                    pieceStart = i;
                }
                if (code == 38) { // '&' entity atomic count = 1
                    Integer semi = html.indexOf(';', i);
                    if (semi > i && semi - i <= 10) {
                        String entityBody = html.substring(i + 1, semi);
                        if (!entityBody.contains(' ') && !entityBody.contains('<')) {
                            runLen++;
                            i = semi + 1;
                            continue;
                        }
                    }
                }
                runLen++;
            }
            i++;
        }
        if (pieces.isEmpty()) {
            return html;
        }
        pieces.add(html.substring(pieceStart));
        return String.join(pieces, '');
    }

    private static String extractTagName(String tagLow) {
        Integer start = 1;
        while (start < tagLow.length() && tagLow.substring(start, start + 1).isWhitespace()) {
            start++;
        }
        if (start < tagLow.length() && tagLow.substring(start, start + 1) == '/') {
            start++;
        }
        Integer stop = start;
        while (stop < tagLow.length()) {
            String ch = tagLow.substring(stop, stop + 1);
            if (ch == '>' || ch == '/' || ch.isWhitespace()) {
                break;
            }
            stop++;
        }
        String raw = tagLow.substring(start, stop);
        return tagLow.startsWith('</') ? '/' + raw : raw;
    }

    /**
     * @description Shrinks tables wider than printableWidthPx by proportionally scaling column widths so no column is cut off in PDFs.
     */
    @TestVisible
    private static String fitTablesToPageWidth(String html, Integer printableWidthPx) {
        if (String.isBlank(html) || !html.toLowerCase().contains('<table')) {
            return html;
        }
        Integer maxPx = Math.max(100, printableWidthPx == null ? 718 : printableWidthPx);
        String low = html.toLowerCase();
        List<String> out = new List<String>();
        Integer pos = 0;
        Integer len = html.length();
        Boolean changed = false;
        while (pos < len) {
            Integer tableStart = findTagOpen(low, 'table', pos);
            if (tableStart < 0) {
                break;
            }
            Integer tableEnd = findMatchingCloseTag(low, tableStart, 'table');
            if (tableEnd < 0) {
                break;
            }
            out.add(html.substring(pos, tableStart));
            String segment = html.substring(tableStart, tableEnd);
            String fitted = fitSingleOuterTable(segment, maxPx);
            if (fitted != segment) {
                changed = true;
            }
            out.add(fitted);
            pos = tableEnd;
        }
        if (!changed) {
            return html;
        }
        out.add(html.substring(pos));
        return String.join(out, '');
    }

    private static String fitSingleOuterTable(String tableHtml, Integer maxPx) {
        String low = tableHtml.toLowerCase();
        Integer openGt = tableHtml.indexOf('>');
        if (openGt < 0 || !low.endsWith('</table>')) {
            return tableHtml;
        }
        String openTag = tableHtml.substring(0, openGt + 1);
        String innerHtml = tableHtml.substring(openGt + 1, tableHtml.length() - 8);
        String innerLow = innerHtml.toLowerCase();

        // Check nested tables inside cells so an embedded table cannot exceed 100% of its parent cell.
        String processedInner = constrainNestedTables(innerHtml, maxPx);
        Boolean innerChanged = processedInner != innerHtml;

        Integer rowSpanStart = -1;
        Integer rowSpanEnd = -1;
        List<Integer> firstRowRange = findFirstDataRowRange(processedInner, processedInner.toLowerCase());
        if (firstRowRange != null) {
            rowSpanStart = firstRowRange[0];
            rowSpanEnd = firstRowRange[1];
        }

        List<CellMeasure> measures = new List<CellMeasure>();
        Decimal explicitPxSum = 0;
        Decimal explicitPctSum = 0;
        Integer autoSlots = 0;
        String rowHtml = rowSpanStart >= 0 ? processedInner.substring(rowSpanStart, rowSpanEnd) : '';
        if (rowSpanStart >= 0) {
            measures = parseRowCells(rowHtml);
            for (CellMeasure cm : measures) {
                if (cm.isHidden) {
                    continue;
                }
                if (cm.kind == '%') {
                    explicitPctSum += cm.val;
                } else if (cm.kind == 'px') {
                    explicitPxSum += cm.val;
                } else {
                    autoSlots += cm.colspan;
                }
            }
        }

        Map<String, String> tableStyles = parseStyleProps(extractAttr(openTag, 'style'));
        String tableWidthAttr = extractAttr(openTag, 'width');
        String tableWidthRaw = tableStyles.containsKey('width') ? tableStyles.get('width') : tableWidthAttr;
        Decimal tableWidthPct = (tableWidthRaw != null && tableWidthRaw.trim().endsWith('%'))
            ? safeDecimal(tableWidthRaw.trim().removeEnd('%'))
            : null;
        Decimal tableWidthPx = (tableWidthRaw != null && !tableWidthRaw.trim().endsWith('%') && !tableWidthRaw.trim().equalsIgnoreCase('auto') && String.isNotBlank(tableWidthRaw))
            ? parseHorizontalPx(tableWidthRaw, maxPx)
            : null;

        Decimal pctAsPx = (explicitPctSum / 100) * maxPx;
        Decimal totalNeededPx = explicitPxSum + pctAsPx + (autoSlots * MIN_AUTO_COL_PX);

        Boolean needsScale = (tableWidthPx != null && tableWidthPx > maxPx)
            || (tableWidthPct != null && tableWidthPct > 100)
            || (explicitPctSum > 100 && explicitPxSum == 0)
            || ((explicitPxSum > 0 || explicitPctSum > 0) && totalNeededPx > maxPx);

        if (!needsScale) {
            return innerChanged ? openTag + processedInner + '</table>' : tableHtml;
        }

        String updatedRow = rowHtml;
        if (rowSpanStart >= 0 && !measures.isEmpty()) {
            List<CellMeasure> visibleExplicit = new List<CellMeasure>();
            for (CellMeasure cm : measures) {
                if (!cm.isHidden && (cm.kind == 'px' || cm.kind == '%')) {
                    visibleExplicit.add(cm);
                }
            }
            if (explicitPxSum == 0 && explicitPctSum > 100 && !visibleExplicit.isEmpty()) {
                Integer targetPct = autoSlots > 0 ? Math.max(10, 100 - (autoSlots * 5)) : 100;
                Decimal factor = Decimal.valueOf(targetPct) / explicitPctSum;
                List<Decimal> rawScaled = new List<Decimal>();
                for (CellMeasure cm : visibleExplicit) {
                    rawScaled.add(cm.val * factor);
                }
                List<Integer> ints = distributeIntWidths(rawScaled, targetPct, 1);
                for (Integer k = 0; k < visibleExplicit.size(); k++) {
                    visibleExplicit[k].newWidth = ints[k] + '%';
                }
            } else if (!visibleExplicit.isEmpty()) {
                Integer budgetPx = Math.max(40, maxPx - (autoSlots * MIN_AUTO_COL_PX));
                Decimal totalExplicitPx = explicitPxSum + pctAsPx;
                Decimal factor = Decimal.valueOf(budgetPx) / totalExplicitPx;
                List<Decimal> rawScaled = new List<Decimal>();
                for (CellMeasure cm : visibleExplicit) {
                    Decimal basePx = cm.kind == '%' ? (cm.val / 100) * maxPx : cm.val;
                    rawScaled.add(basePx * factor);
                }
                Integer minEach = Math.min(MIN_SCALED_COL_PX, Math.max(1, budgetPx / Math.max(1, visibleExplicit.size())));
                List<Integer> ints = distributeIntWidths(rawScaled, autoSlots == 0 ? maxPx : budgetPx, minEach);
                for (Integer k = 0; k < visibleExplicit.size(); k++) {
                    visibleExplicit[k].newWidth = ints[k] + 'px';
                }
            }

            List<String> rebuiltRow = new List<String>();
            Integer cursor = 0;
            for (CellMeasure cm : measures) {
                rebuiltRow.add(rowHtml.substring(cursor, cm.openStart));
                String updatedOpen = cm.openTag;
                if (cm.isHidden) {
                    updatedOpen = rewriteTagStyleAndRemoveWidth(updatedOpen, new Map<String, String>(), new Set<String>{ 'width' });
                } else if (cm.newWidth != null) {
                    updatedOpen = rewriteTagStyleAndRemoveWidth(updatedOpen, new Map<String, String>{ 'width' => cm.newWidth }, null);
                }
                rebuiltRow.add(updatedOpen);
                cursor = cm.openEnd;
            }
            rebuiltRow.add(rowHtml.substring(cursor));
            updatedRow = String.join(rebuiltRow, '');
        }

        String rebuiltInner = rowSpanStart >= 0
            ? processedInner.substring(0, rowSpanStart) + updatedRow + processedInner.substring(rowSpanEnd)
            : processedInner;

        Map<String, String> tableUpdates = new Map<String, String>{
            'width' => '100%',
            'max-width' => '100%',
            'table-layout' => 'fixed'
        };
        String updatedOpenTag = rewriteTagStyleAndRemoveWidth(openTag, tableUpdates, null);
        return updatedOpenTag + rebuiltInner + '</table>';
    }

    private static String constrainNestedTables(String html, Integer maxPx) {
        String low = html.toLowerCase();
        if (!low.contains('<table')) {
            return html;
        }
        List<String> out = new List<String>();
        Integer pos = 0;
        Boolean changed = false;
        while (pos < html.length()) {
            Integer tStart = findTagOpen(low, 'table', pos);
            if (tStart < 0) {
                break;
            }
            Integer gt = html.indexOf('>', tStart);
            if (gt < 0) {
                break;
            }
            String tag = html.substring(tStart, gt + 1);
            Map<String, String> st = parseStyleProps(extractAttr(tag, 'style'));
            String wRaw = st.containsKey('width') ? st.get('width') : extractAttr(tag, 'width');
            Decimal wPct = (wRaw != null && wRaw.trim().endsWith('%')) ? safeDecimal(wRaw.trim().removeEnd('%')) : null;
            Decimal wPx = (wRaw != null && !wRaw.trim().endsWith('%') && !wRaw.trim().equalsIgnoreCase('auto') && String.isNotBlank(wRaw))
                ? parseHorizontalPx(wRaw, maxPx)
                : null;
            if ((wPx != null && wPx > maxPx) || (wPct != null && wPct > 100)) {
                changed = true;
                out.add(html.substring(pos, tStart));
                out.add(rewriteTagStyleAndRemoveWidth(tag, new Map<String, String>{ 'width' => '100%', 'max-width' => '100%' }, null));
                pos = gt + 1;
            } else {
                out.add(html.substring(pos, gt + 1));
                pos = gt + 1;
            }
        }
        if (!changed) {
            return html;
        }
        out.add(html.substring(pos));
        return String.join(out, '');
    }

    private class CellMeasure {
        Integer openStart;
        Integer openEnd;
        String openTag;
        Boolean isHidden = false;
        Integer colspan = 1;
        String kind = 'auto';
        Decimal val = 0;
        String newWidth;
    }

    private static List<Integer> findFirstDataRowRange(String innerHtml, String low) {
        Integer theadStart = findTagOpen(low, 'thead', 0);
        Integer searchStart = 0;
        Integer searchEnd = innerHtml.length();
        if (theadStart >= 0 && !isInsideNestedTable(low, theadStart)) {
            Integer theadEnd = findMatchingCloseTag(low, theadStart, 'thead');
            if (theadEnd > theadStart) {
                searchStart = low.indexOf('>', theadStart) + 1;
                searchEnd = theadEnd - 8;
            }
        } else {
            Integer tbodyStart = findTagOpen(low, 'tbody', 0);
            if (tbodyStart >= 0 && !isInsideNestedTable(low, tbodyStart)) {
                Integer tbodyEnd = findMatchingCloseTag(low, tbodyStart, 'tbody');
                if (tbodyEnd > tbodyStart) {
                    searchStart = low.indexOf('>', tbodyStart) + 1;
                    searchEnd = tbodyEnd - 8;
                }
            }
        }
        Integer pos = searchStart;
        while (pos < searchEnd) {
            Integer trStart = findTagOpen(low, 'tr', pos);
            if (trStart < 0 || trStart >= searchEnd) {
                break;
            }
            if (isInsideNestedTable(low, trStart)) {
                Integer trSkip = findMatchingCloseTag(low, trStart, 'tr');
                pos = trSkip > trStart ? trSkip : trStart + 3;
                continue;
            }
            Integer trGt = innerHtml.indexOf('>', trStart);
            Integer trClose = findMatchingCloseTag(low, trStart, 'tr');
            if (trGt < 0 || trClose < 0 || trClose > searchEnd) {
                break;
            }
            String cls = extractAttr(innerHtml.substring(trStart, trGt + 1), 'class').toLowerCase();
            if (cls.contains('colswap') || cls.contains('colwidthupdaterow')) {
                pos = trClose;
                continue;
            }
            return new List<Integer>{ trGt + 1, trClose - 5 };
        }
        return null;
    }

    private static Boolean isInsideNestedTable(String low, Integer targetPos) {
        Integer depth = 0;
        Integer pos = 0;
        while (pos < targetPos) {
            Integer open = findTagOpen(low, 'table', pos);
            Integer closePos = findCloseTagStart(low, 'table', pos);
            if (open >= 0 && open < targetPos && (closePos < 0 || open < closePos)) {
                depth++;
                pos = open + 6;
            } else if (closePos >= 0 && closePos < targetPos) {
                depth = Math.max(0, depth - 1);
                pos = closePos + 8;
            } else {
                break;
            }
        }
        return depth > 0;
    }

    private static List<CellMeasure> parseRowCells(String rowHtml) {
        List<CellMeasure> listCells = new List<CellMeasure>();
        String low = rowHtml.toLowerCase();
        Integer pos = 0;
        while (pos < rowHtml.length()) {
            Integer thPos = findTagOpen(low, 'th', pos);
            Integer tdPos = findTagOpen(low, 'td', pos);
            Integer cellPos = (thPos >= 0 && tdPos >= 0) ? Math.min(thPos, tdPos) : Math.max(thPos, tdPos);
            if (cellPos < 0) {
                break;
            }
            String tagName = cellPos == thPos ? 'th' : 'td';
            Integer gt = rowHtml.indexOf('>', cellPos);
            Integer closeEnd = findMatchingCloseTag(low, cellPos, tagName);
            if (gt < 0) {
                break;
            }
            CellMeasure cm = new CellMeasure();
            cm.openStart = cellPos;
            cm.openEnd = gt + 1;
            cm.openTag = rowHtml.substring(cellPos, gt + 1);
            Map<String, String> st = parseStyleProps(extractAttr(cm.openTag, 'style'));
            String disp = st.get('display');
            cm.isHidden = disp != null && disp.trim().equalsIgnoreCase('none');
            String spanStr = extractAttr(cm.openTag, 'colspan');
            if (String.isNotBlank(spanStr)) {
                Decimal sp = safeDecimal(spanStr);
                if (sp != null && sp >= 1) {
                    cm.colspan = sp.intValue();
                }
            }
            String wRaw = st.containsKey('width') ? st.get('width') : extractAttr(cm.openTag, 'width');
            if (String.isNotBlank(wRaw)) {
                String wTrim = wRaw.trim();
                if (!wTrim.equalsIgnoreCase('auto')) {
                    if (wTrim.endsWith('%')) {
                        Decimal pct = safeDecimal(wTrim.removeEnd('%'));
                        if (pct != null && pct > 0) {
                            cm.kind = '%';
                            cm.val = pct;
                        }
                    } else {
                        Decimal px = parseHorizontalPx(wTrim, 100);
                        if (px > 0) {
                            cm.kind = 'px';
                            cm.val = px;
                        }
                    }
                }
            }
            listCells.add(cm);
            pos = closeEnd > gt ? closeEnd : gt + 1;
        }
        return listCells;
    }

    private static List<Integer> distributeIntWidths(List<Decimal> rawValues, Integer targetTotal, Integer minEach) {
        List<Integer> scaled = new List<Integer>();
        Integer current = 0;
        for (Decimal val : rawValues) {
            Integer v = Math.max(minEach, val.intValue());
            scaled.add(v);
            current += v;
        }
        List<Integer> order = new List<Integer>();
        for (Integer i = 0; i < scaled.size(); i++) {
            order.add(i);
        }
        // Simple insertion sort descending by raw value (at most ~10-20 columns).
        for (Integer i = 1; i < order.size(); i++) {
            Integer keyIdx = order[i];
            Decimal keyVal = rawValues[keyIdx];
            Integer j = i - 1;
            while (j >= 0 && rawValues[order[j]] < keyVal) {
                order[j + 1] = order[j];
                j--;
            }
            order[j + 1] = keyIdx;
        }
        Integer guard = 0;
        while (current > targetTotal && guard < 10000) {
            Boolean reduced = false;
            for (Integer idx : order) {
                if (current <= targetTotal) {
                    break;
                }
                if (scaled[idx] > 1) {
                    scaled[idx] = scaled[idx] - 1;
                    current--;
                    reduced = true;
                }
            }
            if (!reduced) {
                break;
            }
            guard++;
        }
        guard = 0;
        while (current < targetTotal && !order.isEmpty() && guard < 10000) {
            for (Integer idx : order) {
                if (current >= targetTotal) {
                    break;
                }
                scaled[idx] = scaled[idx] + 1;
                current++;
            }
            guard++;
        }
        return scaled;
    }

    private static Decimal safeDecimal(String raw) {
        try {
            return String.isBlank(raw) ? null : Decimal.valueOf(raw.trim());
        } catch (Exception e) {
            return null;
        }
    }

    private static Integer findTagOpen(String low, String tagName, Integer fromIdx) {
        String openPrefix = '<' + tagName;
        Integer pos = fromIdx;
        while (pos < low.length()) {
            Integer found = low.indexOf(openPrefix, pos);
            if (found < 0) {
                return -1;
            }
            Integer after = found + openPrefix.length();
            if (after >= low.length()) {
                return -1;
            }
            String nextCh = low.substring(after, after + 1);
            if (nextCh == '>' || nextCh == '/' || nextCh.isWhitespace()) {
                return found;
            }
            pos = after;
        }
        return -1;
    }

    private static Integer findCloseTagStart(String low, String tagName, Integer fromIdx) {
        String closePrefix = '</' + tagName;
        Integer pos = fromIdx;
        while (pos < low.length()) {
            Integer found = low.indexOf(closePrefix, pos);
            if (found < 0) {
                return -1;
            }
            Integer after = found + closePrefix.length();
            if (after >= low.length()) {
                return -1;
            }
            String nextCh = low.substring(after, after + 1);
            if (nextCh == '>' || nextCh.isWhitespace()) {
                return found;
            }
            pos = after;
        }
        return -1;
    }

    private static Integer findMatchingCloseTag(String low, Integer openStart, String tagName) {
        Integer openGt = low.indexOf('>', openStart);
        if (openGt < 0) {
            return -1;
        }
        if (openGt > 0 && low.substring(openGt - 1, openGt) == '/') {
            return openGt + 1;
        }
        Integer depth = 1;
        Integer scan = openGt + 1;
        while (depth > 0 && scan < low.length()) {
            Integer nextOpen = findTagOpen(low, tagName, scan);
            Integer nextClose = findCloseTagStart(low, tagName, scan);
            if (nextClose < 0) {
                return -1;
            }
            if (nextOpen >= 0 && nextOpen < nextClose) {
                depth++;
                Integer ngt = low.indexOf('>', nextOpen);
                scan = ngt >= 0 ? ngt + 1 : nextOpen + tagName.length() + 1;
            } else {
                depth--;
                Integer cgt = low.indexOf('>', nextClose);
                Integer closeEnd = cgt >= 0 ? cgt + 1 : nextClose + tagName.length() + 3;
                if (depth == 0) {
                    return closeEnd;
                }
                scan = closeEnd;
            }
        }
        return -1;
    }

    private static Map<String, String> parseStyleProps(String styleText) {
        Map<String, String> result = new Map<String, String>();
        if (String.isBlank(styleText)) {
            return result;
        }
        for (String decl : styleText.split(';')) {
            Integer colon = decl.indexOf(':');
            if (colon > 0) {
                String prop = decl.substring(0, colon).trim().toLowerCase();
                String val = decl.substring(colon + 1).trim();
                if (String.isNotBlank(prop) && String.isNotBlank(val)) {
                    result.put(prop, val);
                }
            }
        }
        return result;
    }

    private static String extractAttr(String tag, String attrName) {
        String low = tag.toLowerCase();
        String target = attrName.toLowerCase();
        Integer pos = 1;
        while (pos < tag.length()) {
            while (pos < tag.length() && (tag.substring(pos, pos + 1).isWhitespace() || tag.substring(pos, pos + 1) == '>' || tag.substring(pos, pos + 1) == '/')) {
                pos++;
            }
            if (pos >= tag.length()) {
                break;
            }
            Integer nameStart = pos;
            while (pos < tag.length()) {
                String ch = tag.substring(pos, pos + 1);
                if (ch == '=' || ch == '>' || ch == '/' || ch.isWhitespace()) {
                    break;
                }
                pos++;
            }
            String foundName = low.substring(nameStart, pos);
            while (pos < tag.length() && tag.substring(pos, pos + 1).isWhitespace()) {
                pos++;
            }
            String foundVal = '';
            if (pos < tag.length() && tag.substring(pos, pos + 1) == '=') {
                pos++;
                while (pos < tag.length() && tag.substring(pos, pos + 1).isWhitespace()) {
                    pos++;
                }
                if (pos < tag.length() && (tag.substring(pos, pos + 1) == '"' || tag.substring(pos, pos + 1) == '\'')) {
                    String quote = tag.substring(pos, pos + 1);
                    Integer closeQ = tag.indexOf(quote, pos + 1);
                    if (closeQ >= 0) {
                        foundVal = tag.substring(pos + 1, closeQ);
                        pos = closeQ + 1;
                    } else {
                        pos = tag.length();
                    }
                } else {
                    Integer valStart = pos;
                    while (pos < tag.length() && !tag.substring(pos, pos + 1).isWhitespace() && tag.substring(pos, pos + 1) != '>') {
                        pos++;
                    }
                    foundVal = tag.substring(valStart, pos);
                }
            }
            if (foundName == target) {
                return foundVal;
            }
        }
        return '';
    }

    private static String rewriteTagStyleAndRemoveWidth(String tag, Map<String, String> styleUpdates, Set<String> styleRemovals) {
        String styleText = extractAttr(tag, 'style');
        List<String> decls = new List<String>();
        Set<String> replaced = new Set<String>();
        if (String.isNotBlank(styleText)) {
            for (String rawDecl : styleText.split(';')) {
                Integer colon = rawDecl.indexOf(':');
                if (colon <= 0) {
                    continue;
                }
                String prop = rawDecl.substring(0, colon).trim().toLowerCase();
                if (styleRemovals != null && styleRemovals.contains(prop)) {
                    continue;
                }
                if (styleUpdates != null && styleUpdates.containsKey(prop)) {
                    if (!replaced.contains(prop)) {
                        decls.add(prop + ': ' + styleUpdates.get(prop));
                        replaced.add(prop);
                    }
                } else {
                    decls.add(rawDecl.trim());
                }
            }
        }
        if (styleUpdates != null) {
            for (String prop : styleUpdates.keySet()) {
                if (!replaced.contains(prop)) {
                    decls.add(prop + ': ' + styleUpdates.get(prop));
                }
            }
        }
        String newStyle = decls.isEmpty() ? '' : String.join(decls, '; ') + ';';
        // Rebuild tag without old style/width attributes, then append updated style if non-empty.
        Integer firstSpace = -1;
        for (Integer i = 1; i < tag.length() - 1; i++) {
            String ch = tag.substring(i, i + 1);
            if (ch.isWhitespace() || ch == '>') {
                firstSpace = i;
                break;
            }
        }
        if (firstSpace < 0) {
            return String.isBlank(newStyle) ? tag : tag.substring(0, tag.length() - 1) + ' style="' + newStyle + '">';
        }
        String tagNamePart = tag.substring(0, firstSpace);
        Boolean selfClosing = tag.endsWith('/>');
        Integer bodyEnd = selfClosing ? tag.length() - 2 : tag.length() - 1;
        String rest = tag.substring(firstSpace, bodyEnd);
        String strippedRest = stripAttributes(rest, new Set<String>{ 'style', 'width' });
        String styleAttr = String.isBlank(newStyle) ? '' : ' style="' + newStyle + '"';
        return tagNamePart + strippedRest + styleAttr + (selfClosing ? '/>' : '>');
    }

    private static String stripAttributes(String attrText, Set<String> toRemove) {
        String low = attrText.toLowerCase();
        String out = '';
        Integer pos = 0;
        Integer len = attrText.length();
        while (pos < len) {
            Integer wsStart = pos;
            while (pos < len && attrText.substring(pos, pos + 1).isWhitespace()) {
                pos++;
            }
            if (pos >= len) {
                break;
            }
            Integer nameStart = pos;
            while (pos < len) {
                String ch = attrText.substring(pos, pos + 1);
                if (ch == '=' || ch.isWhitespace()) {
                    break;
                }
                pos++;
            }
            String attrName = low.substring(nameStart, pos);
            Integer afterName = pos;
            while (afterName < len && attrText.substring(afterName, afterName + 1).isWhitespace()) {
                afterName++;
            }
            Integer attrEnd = pos;
            if (afterName < len && attrText.substring(afterName, afterName + 1) == '=') {
                Integer vPos = afterName + 1;
                while (vPos < len && attrText.substring(vPos, vPos + 1).isWhitespace()) {
                    vPos++;
                }
                if (vPos < len && (attrText.substring(vPos, vPos + 1) == '"' || attrText.substring(vPos, vPos + 1) == '\'')) {
                    String q = attrText.substring(vPos, vPos + 1);
                    Integer closeQ = attrText.indexOf(q, vPos + 1);
                    attrEnd = closeQ >= 0 ? closeQ + 1 : len;
                } else {
                    while (vPos < len && !attrText.substring(vPos, vPos + 1).isWhitespace()) {
                        vPos++;
                    }
                    attrEnd = vPos;
                }
            }
            if (!toRemove.contains(attrName)) {
                out += ' ' + attrText.substring(nameStart, attrEnd);
            }
            pos = attrEnd;
        }
        return out;
    }
}